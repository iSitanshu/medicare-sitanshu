const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const seedWorkspace = require('../db/seed-workspace');

const demoAccounts = [
  { id: 'PT-20847', email: 'patient@careloop.test', name: 'Sitansh Mehta', role: 'patient' },
  { id: 'd1', email: 'doctor@careloop.test', name: 'Dr. Mira Patel', role: 'doctor' },
  { id: 'd2', email: 'rohan@careloop.test', name: 'Dr. Rohan Mehta', role: 'doctor' },
  { id: 'd3', email: 'anika@careloop.test', name: 'Dr. Anika Bose', role: 'doctor' },
  { id: 'd4', email: 'nikhil@careloop.test', name: 'Dr. Nikhil Rao', role: 'doctor' },
  { id: 'PT-20914', email: 'aarav@careloop.test', name: 'Aarav Shah', role: 'patient' },
  { id: 'pharmacy-1', email: 'pharmacy@careloop.test', name: 'Greenfield Pharmacy', role: 'pharmacist' },
  { id: 'pharmacy-2', email: 'citycare@careloop.test', name: 'CityCare Pharmacy', role: 'pharmacist' },
  { id: 'admin-1', email: 'admin@careloop.test', name: 'Clinic administrator', role: 'admin' },
];
const demoPassword = 'CareLoop123!';
function hashPassword(password, salt) { return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`; }

class WorkspaceStore {
  constructor(pool) {
    this.pool = pool;
    this.memoryWorkspace = structuredClone(seedWorkspace);
    this.users = demoAccounts.map(user => ({ ...user, passwordHash: hashPassword(demoPassword, `careloop-demo-${user.role}`), active: true }));
  }

  async initialize() {
    if (!this.pool) return;
    const migration = fs.readFileSync(path.join(__dirname, '../db/migrations/001_initial.sql'), 'utf8');
    await this.pool.query(migration);
    for (const user of this.users) {
      await this.pool.query(`INSERT INTO users (id, email, password_hash, full_name, role) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING`, [user.id, user.email, user.passwordHash, user.name, user.role]);
    }
    const departments = ['Cardiology', 'Dermatology', 'General Medicine', 'Neurology', 'Orthopedics', 'Pediatrics'];
    for (const name of departments) {
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      await this.pool.query('INSERT INTO departments (id, name) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING', [id, name]);
    }
    for (const doctor of seedWorkspace.doctors) {
      const { rows } = await this.pool.query('SELECT id FROM departments WHERE name = $1', [doctor.department]);
      await this.pool.query(`INSERT INTO doctor_profiles (user_id, department_id, registration, experience_years, consultation_fee, verified, rejected)
        VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (user_id) DO NOTHING`, [doctor.id, rows[0].id, doctor.registration, doctor.experience, doctor.fee, doctor.verified, Boolean(doctor.rejected)]);
    }
    for (const shop of seedWorkspace.pharmacies) {
      const accountId = shop.id === 'p1' ? 'pharmacy-1' : 'pharmacy-2';
      await this.pool.query(`INSERT INTO pharmacy_profiles (user_id, owner_name, license, verified, rejected)
        VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id) DO NOTHING`, [accountId, shop.owner, shop.license, shop.verified, Boolean(shop.rejected)]);
    }
    await this.pool.query('INSERT INTO careloop_workspace (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING', [JSON.stringify(seedWorkspace)]);
    const { rows: saved } = await this.pool.query('SELECT data FROM careloop_workspace WHERE id = 1');
    const normalized = normalizeWorkspace(saved[0].data);
    await this.pool.query('UPDATE careloop_workspace SET data = $1::jsonb WHERE id = 1', [JSON.stringify(normalized)]);
    const client = await this.pool.connect();
    try { await client.query('BEGIN'); await syncWorkspaceTables(client, normalized); await client.query('COMMIT'); }
    catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }

  async findUserByEmail(email) {
    if (!this.pool) return this.withVerification(this.users.find(user => user.email === email));
    const { rows } = await this.pool.query(`SELECT u.id, u.email, u.password_hash AS \"passwordHash\", u.full_name AS name, u.role, u.active,
      CASE WHEN u.role = 'doctor' THEN COALESCE(d.verified, false) WHEN u.role = 'pharmacist' THEN COALESCE(p.verified, false) ELSE true END AS verified
      FROM users u LEFT JOIN doctor_profiles d ON d.user_id = u.id LEFT JOIN pharmacy_profiles p ON p.user_id = u.id WHERE u.email = $1`, [email]);
    return rows[0] || null;
  }

  async findUserById(id) {
    if (!this.pool) return this.withVerification(this.users.find(user => user.id === id));
    const { rows } = await this.pool.query(`SELECT u.id, u.email, u.full_name AS name, u.role, u.active,
      CASE WHEN u.role = 'doctor' THEN COALESCE(d.verified, false) WHEN u.role = 'pharmacist' THEN COALESCE(p.verified, false) ELSE true END AS verified
      FROM users u LEFT JOIN doctor_profiles d ON d.user_id = u.id LEFT JOIN pharmacy_profiles p ON p.user_id = u.id WHERE u.id = $1`, [id]);
    return rows[0] || null;
  }

  withVerification(user) {
    if (!user) return null;
    if (user.role === 'doctor') user.verified = Boolean(this.memoryWorkspace.doctors.find(doctor => doctor.id === user.id)?.verified);
    if (user.role === 'pharmacist') {
      const shopId = user.id === 'pharmacy-1' ? 'p1' : user.id === 'pharmacy-2' ? 'p2' : null;
      user.verified = Boolean(this.memoryWorkspace.pharmacies.find(shop => shop.id === shopId)?.verified);
    }
    return user;
  }

  async health() {
    if (this.pool) await this.pool.query('SELECT 1');
    return this.pool ? 'postgres' : 'memory';
  }

  async read(user) {
    const raw = this.pool
      ? (await this.pool.query('SELECT data FROM careloop_workspace WHERE id = 1')).rows[0]?.data ?? seedWorkspace
      : this.memoryWorkspace;
    return workspaceForUser(normalizeWorkspace(raw), user);
  }

  async write(workspace, user) {
    const client = this.pool ? await this.pool.connect() : null;
    try {
      if (client) {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(298346721)');
      }
      const currentRaw = client ? (await client.query('SELECT data FROM careloop_workspace WHERE id = 1 FOR UPDATE')).rows[0]?.data ?? seedWorkspace : this.memoryWorkspace;
      const current = normalizeWorkspace(currentRaw);
      const merged = { ...current };
      if (user.role === 'patient') merged.appointments = mergeRows(current.appointments, workspace.appointments, row => row.patientId === user.sub);
      if (user.role === 'doctor') {
        merged.appointments = mergeRows(current.appointments, workspace.appointments, row => row.doctorId === user.sub);
        merged.prescriptions = mergeRows(current.prescriptions, workspace.prescriptions, row => row.doctor === user.name);
        merged.labs = mergeRows(current.labs, workspace.labs, row => row.doctor === user.name);
        merged.availability = mergeRows(current.availability || [], workspace.availability, row => row.doctorId === user.sub);
      }
      if (user.role === 'pharmacist') {
        merged.medicines = workspace.medicines;
        merged.prescriptions = workspace.prescriptions;
      }
      if (user.role === 'admin') {
        for (const key of ['doctors', 'pharmacies', 'departments']) merged[key] = workspace[key];
      }
      const invalid = validateWorkspaceChange(current, merged, user);
      if (invalid) { if (client) await client.query('ROLLBACK'); return { error: invalid }; }
      if (!client) { this.memoryWorkspace = structuredClone(merged); return { storage: 'memory' }; }
      await client.query(`INSERT INTO careloop_workspace (id, data, updated_at) VALUES (1, $1::jsonb, now())
        ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [JSON.stringify(merged)]);
      await syncWorkspaceTables(client, merged);
      await client.query('COMMIT');
      return { storage: 'postgres' };
    } catch (error) {
      if (client) await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally { if (client) client.release(); }
  }
}


function normalizeWorkspace(value) { return { ...structuredClone(seedWorkspace), ...value, availability: Array.isArray(value?.availability) ? value.availability : structuredClone(seedWorkspace.availability) }; }

function mergeRows(currentRows, submittedRows, isOwned) {
  return [...currentRows.filter(row => !isOwned(row)), ...submittedRows];
}

async function syncWorkspaceTables(client, workspace) {
  for (const name of workspace.departments) {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    await client.query('INSERT INTO departments (id, name) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING', [id, name]);
  }
  for (const doctor of workspace.doctors) {
    const { rows } = await client.query('SELECT id FROM departments WHERE name = $1', [doctor.department]);
    if (!rows[0]) continue;
    await client.query(`INSERT INTO doctor_profiles (user_id, department_id, registration, experience_years, consultation_fee, verified, rejected)
      VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (user_id) DO UPDATE SET department_id = EXCLUDED.department_id, experience_years = EXCLUDED.experience_years, consultation_fee = EXCLUDED.consultation_fee, verified = EXCLUDED.verified, rejected = EXCLUDED.rejected`,
      [doctor.id, rows[0].id, doctor.registration, doctor.experience, doctor.fee, doctor.verified, Boolean(doctor.rejected)]);
  }
  for (const shop of workspace.pharmacies) {
    const userId = shop.id === 'p1' ? 'pharmacy-1' : shop.id === 'p2' ? 'pharmacy-2' : null;
    if (!userId) continue;
    await client.query(`INSERT INTO pharmacy_profiles (user_id, owner_name, license, verified, rejected)
      VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id) DO UPDATE SET owner_name = EXCLUDED.owner_name, verified = EXCLUDED.verified, rejected = EXCLUDED.rejected`,
      [userId, shop.owner, shop.license, shop.verified, Boolean(shop.rejected)]);
  }
  await client.query('DELETE FROM prescriptions');
  await client.query('DELETE FROM lab_requests');
  await client.query('DELETE FROM consultations');
  await client.query('DELETE FROM appointments');
  await client.query('DELETE FROM medicines');
  await client.query('DELETE FROM doctor_availability');
  const dayIndex = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };
  for (const availability of workspace.availability || []) {
    for (const day of availability.days) await client.query('INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, slot_minutes) VALUES ($1, $2, $3, $4, $5)', [availability.doctorId, dayIndex[day], availability.from, availability.until, availability.duration]);
  }
  for (const medicine of workspace.medicines) {
    await client.query('INSERT INTO medicines (id, name, category, stock, price, reorder_at) VALUES ($1, $2, $3, $4, $5, $6)', [medicine.id, medicine.name, medicine.category, medicine.stock, medicine.price, medicine.reorderAt]);
  }
  const { rows: users } = await client.query('SELECT id, full_name FROM users');
  const userByName = new Map(users.map(user => [user.full_name, user.id]));
  const appointmentByPatientDoctor = new Map();
  for (const visit of workspace.appointments) {
    if (!userByName.has(visit.patient) || !userByName.has(visit.doctorId === 'd1' ? 'Dr. Mira Patel' : workspace.doctors.find(doctor => doctor.id === visit.doctorId)?.name)) continue;
    const doctor = workspace.doctors.find(item => item.id === visit.doctorId);
    const patientId = visit.patientId || userByName.get(visit.patient);
    const doctorId = doctor?.id;
    if (!doctorId) continue;
    await client.query(`INSERT INTO appointments (id, patient_id, doctor_id, appointment_date, appointment_time, status, patient_notes)
      VALUES ($1, $2, $3, $4, $5, $6, $7)`, [visit.id, patientId, doctorId, visit.date, visit.time, visit.status, visit.notes || null]);
    appointmentByPatientDoctor.set(`${visit.patient}:${doctor?.name}`, visit.id);
    if (visit.status === 'Completed' && visit.notes) await client.query('INSERT INTO consultations (id, appointment_id, notes) VALUES ($1, $2, $3)', [`CON-${visit.id}`, visit.id, visit.notes]);
  }
  for (const prescription of workspace.prescriptions) {
    const patientId = userByName.get(prescription.patient);
    const doctorId = userByName.get(prescription.doctor);
    const medicine = workspace.medicines.find(item => item.name.toLowerCase() === prescription.medicine.toLowerCase());
    const appointmentId = appointmentByPatientDoctor.get(`${prescription.patient}:${prescription.doctor}`);
    if (!patientId || !doctorId || !medicine || !appointmentId) continue;
    await client.query(`INSERT INTO prescriptions (id, appointment_id, patient_id, doctor_id, medicine_id, instructions, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8::date)`, [prescription.id, appointmentId, patientId, doctorId, medicine.id, prescription.instructions, prescription.status, prescription.date]);
  }
  for (const lab of workspace.labs) {
    const patientId = userByName.get(lab.patient);
    const doctorId = userByName.get(lab.doctor);
    const appointmentId = appointmentByPatientDoctor.get(`${lab.patient}:${lab.doctor}`);
    if (!patientId || !doctorId || !appointmentId) continue;
    await client.query(`INSERT INTO lab_requests (id, appointment_id, patient_id, doctor_id, test_name, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7::date)`, [lab.id, appointmentId, patientId, doctorId, lab.test, lab.status, lab.date]);
  }
}

function workspaceForUser(workspace, user) {
  const view = Object.fromEntries(Object.entries(workspace).map(([key, value]) => [key, Array.isArray(value) ? [] : value]));
  view.doctors = workspace.doctors;
  view.departments = workspace.departments;
  if (user.role === 'patient') {
    view.appointments = workspace.appointments.filter(item => item.patientId === user.sub);
    view.prescriptions = workspace.prescriptions.filter(item => item.patientId === user.sub || (!item.patientId && item.patient === user.name));
    view.labs = workspace.labs.filter(item => item.patientId === user.sub || (!item.patientId && item.patient === user.name));
  } else if (user.role === 'doctor') {
    view.availability = workspace.availability.filter(item => item.doctorId === user.sub);
    view.appointments = workspace.appointments.filter(item => item.doctorId === user.sub);
    view.medicines = workspace.medicines;
    view.prescriptions = workspace.prescriptions.filter(item => item.doctor === user.name);
    view.labs = workspace.labs.filter(item => item.doctor === user.name);
  } else if (user.role === 'pharmacist') {
    view.medicines = workspace.medicines;
    view.prescriptions = workspace.prescriptions;
  } else if (user.role === 'admin') {
    return structuredClone(workspace);
  }
  return view;
}

function validateWorkspaceChange(before, after, user) {
  const allowed = {
    patient: ['appointments'],
    doctor: ['appointments', 'prescriptions', 'labs', 'availability'],
    pharmacist: ['medicines', 'prescriptions'],
    admin: ['doctors', 'pharmacies', 'departments'],
  }[user.role] || [];
  for (const key of Object.keys(after)) {
    if (!allowed.includes(key) && JSON.stringify(before[key]) !== JSON.stringify(after[key])) return `Role ${user.role} cannot modify ${key}`;
  }
  for (const key of allowed) {
    const current = before[key];
    const proposed = after[key];
    const ids = new Set(proposed.map(item => typeof item === 'object' ? item.id : item));
    if (current.some(item => !ids.has(typeof item === 'object' ? item.id : item))) return `Records cannot be deleted from ${key}`;
  }
  const doctorById = new Map(after.doctors.map(doctor => [doctor.id, doctor]));
  if (!Array.isArray(after.availability)) return 'Availability settings are missing';
  for (const availability of after.availability) {
    if (!doctorById.has(availability.doctorId) || !Array.isArray(availability.days) || !availability.days.every(day => ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].includes(day)) || !/^\d{2}:\d{2}$/.test(availability.from) || !/^\d{2}:\d{2}$/.test(availability.until) || availability.until <= availability.from || ![15,30,45,60].includes(Number(availability.duration))) return 'Availability settings are invalid';
  }
  const dateToday = new Date().toISOString().slice(0, 10);
  for (const appointment of after.appointments) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(appointment.date) || Number.isNaN(Date.parse(`${appointment.date}T00:00:00Z`)) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(appointment.time) || !doctorById.has(appointment.doctorId)) return 'Appointment details are invalid';
    if (!['Confirmed', 'Completed', 'Cancelled'].includes(appointment.status)) return 'Appointment status is invalid';
  }
  const occupied = new Set();
  for (const item of after.appointments.filter(appointment => appointment.status !== 'Cancelled')) {
    const key = `${item.doctorId}:${item.date}:${item.time}`;
    if (occupied.has(key)) return 'That doctor already has an appointment at this time';
    occupied.add(key);
  }
  if (after.medicines.some(item => !Number.isInteger(item.stock) || item.stock < 0 || !Number.isFinite(Number(item.price)) || Number(item.price) < 0)) return 'Medicine stock and price must be nonnegative';
  const medicineNames = after.medicines.map(item => String(item.name || '').trim().toLowerCase());
  if (new Set(medicineNames).size !== medicineNames.length || medicineNames.some(name => !name)) return 'Medicine names must be unique';
  const departmentNames = after.departments.map(name => String(name || '').trim().toLowerCase());
  if (new Set(departmentNames).size !== departmentNames.length || departmentNames.some(name => !name)) return 'Department names must be unique';

  if (user.role === 'patient') {
    const current = new Map(before.appointments.map(item => [item.id, item]));
    for (const item of after.appointments) {
      const old = current.get(item.id);
      if (old) {
        if (JSON.stringify(old) !== JSON.stringify(item)) return 'Existing appointments cannot be changed by this account';
        continue;
      }
      if (item.patientId !== user.sub || item.patient !== user.name) return 'Patients may only book appointments for themselves';
      const doctor = doctorById.get(item.doctorId);
      if (!doctor?.verified || item.date <= dateToday) return 'Choose a verified doctor and a future appointment date';
      const weekday = new Date(`${item.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
      const availability = after.availability.find(slot => slot.doctorId === item.doctorId);
      const toMinutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
      const minute = toMinutes(item.time);
      if (!availability || !availability.days.includes(weekday) || minute < toMinutes(availability.from) || minute + availability.duration > toMinutes(availability.until) || (minute - toMinutes(availability.from)) % availability.duration !== 0) return 'That time is outside the doctor’s available appointment slots';
    }
  }

  if (user.role === 'doctor') {
    const existingAvailability = before.availability.find(item => item.doctorId === user.sub);
    const proposedAvailability = after.availability.find(item => item.doctorId === user.sub);
    if (!proposedAvailability || after.availability.some(item => item.doctorId !== user.sub && !before.availability.some(old => old.doctorId === item.doctorId))) return 'Doctors may only manage their own availability';
    if (after.availability.length !== before.availability.length && existingAvailability) return 'Doctors cannot add availability for another clinician';
    const previous = new Map(before.appointments.map(item => [item.id, item]));
    for (const item of after.appointments) {
      const old = previous.get(item.id);
      if (!old) return 'Doctors cannot create appointments';
      if (JSON.stringify(old) === JSON.stringify(item)) continue;
      if (item.doctorId !== user.sub || old.doctorId !== user.sub || item.patient !== old.patient || item.patientId !== old.patientId || item.date !== old.date || item.time !== old.time || old.status !== 'Confirmed' || item.status !== 'Completed') return 'Doctors may only complete their own confirmed appointments';
    }
    for (const key of ['prescriptions', 'labs']) {
      const oldRecords = new Map(before[key].map(item => [item.id, item]));
      for (const item of after[key]) {
        const old = oldRecords.get(item.id);
        if (old) {
          if (JSON.stringify(old) !== JSON.stringify(item)) return 'Care records cannot be changed after they are saved';
          continue;
        }
        const visit = after.appointments.find(appointment => appointment.doctorId === user.sub && appointment.patient === item.patient && appointment.status === 'Completed');
        if (item.doctor !== user.name || !visit) return 'New care records must belong to one of your completed visits';
      }
    }
  }

  if (user.role === 'pharmacist') {
    const oldMedicines = new Map(before.medicines.map(item => [item.id, item]));
    for (const item of after.medicines) {
      const old = oldMedicines.get(item.id);
      if (old && Object.keys(old).some(key => key !== 'stock' && old[key] !== item[key])) return 'Existing medicine details can only be changed by an administrator';
    }
    const oldPrescriptions = new Map(before.prescriptions.map(item => [item.id, item]));
    for (const item of after.prescriptions) {
      const old = oldPrescriptions.get(item.id);
      if (!old) return 'Pharmacists cannot create prescriptions';
      if (JSON.stringify(old) !== JSON.stringify(item)) {
        if (old.status !== 'Ready' || item.status !== 'Dispensed' || Object.keys(old).some(key => key !== 'status' && old[key] !== item[key])) return 'Pharmacists may only dispense ready prescriptions';
        const medicine = before.medicines.find(entry => entry.name.toLowerCase() === old.medicine.toLowerCase());
        const updatedMedicine = after.medicines.find(entry => entry.id === medicine?.id);
        if (!medicine || !updatedMedicine || updatedMedicine.stock !== medicine.stock - 1) return 'Dispensing a prescription must reduce matching stock by one';
      }
    }
  }

  if (user.role === 'admin') {
    for (const key of ['doctors', 'pharmacies']) {
      const previous = new Map(before[key].map(item => [item.id, item]));
      for (const item of after[key]) {
        const old = previous.get(item.id);
        if (!old) continue;
        if (Object.keys(old).some(field => !['verified', 'rejected'].includes(field) && old[field] !== item[field])) return 'Provider profile details cannot be changed during review';
      }
    }
    if (before.departments.some(name => !after.departments.includes(name))) return 'Departments cannot be removed';
  }
  return null;
}

module.exports = { WorkspaceStore, validateWorkspaceChange };
