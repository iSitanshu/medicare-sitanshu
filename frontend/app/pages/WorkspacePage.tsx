import { useEffect, useState, type FormEvent } from "react";
import type { AuthUser } from "../lib/auth";
import { loadWorkspace, newId, prettyDate, readRemoteWorkspace, saveWorkspace, writeRemoteWorkspace, type Appointment, type DoctorAvailability, type Role, type WorkspaceData } from "../lib/workspace";

type Section = "Overview" | "Find a doctor" | "Appointments" | "Health records" | "Availability" | "Inventory" | "Prescription queue" | "Clinic overview" | "Provider review" | "Departments";
const navByRole: Record<Role, Section[]> = {
  patient: ["Overview", "Find a doctor", "Appointments", "Health records"],
  doctor: ["Overview", "Appointments", "Availability"],
  pharmacist: ["Overview", "Prescription queue", "Inventory"],
  admin: ["Clinic overview", "Provider review", "Departments"],
};
const roleLabels: Record<Role, string> = { patient: "Patient", doctor: "Doctor", pharmacist: "Pharmacy", admin: "Admin" };
const icons: Record<string, string> = { Overview: "⌂", "Clinic overview": "⌂", "Find a doctor": "⌕", Appointments: "▦", "Health records": "▤", Availability: "◷", Inventory: "▧", "Prescription queue": "▣", "Provider review": "◇", Departments: "☷" };

import { Badge, Button, Card, Empty, SectionHeading, AppointmentRow, AppointmentList, Stat } from "../components/ui";
import { ConsultModal, InventoryMini, InventoryTable, PrescriptionQueue } from "../components/workflows";


export default function WorkspacePage({ user, token, onLogout }: { user: AuthUser; token: string; onLogout: () => void }) {
  const [data, setData] = useState<WorkspaceData>(() => loadWorkspace(user.id));
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const role = user.role;
  const [section, setSection] = useState<Section>("Overview");
  const [notice, setNotice] = useState("");
  const [consultId, setConsultId] = useState<string | null>(null);
  const [department, setDepartment] = useState("All departments");
  const [bookDate, setBookDate] = useState("2026-12-11");
  const [bookTime, setBookTime] = useState("12:00");
  const [stockForm, setStockForm] = useState(false);
  const [medicineName, setMedicineName] = useState("");
  const [medicineQty, setMedicineQty] = useState("10");
  const [medicinePrice, setMedicinePrice] = useState("50");
  const [newDepartment, setNewDepartment] = useState("");

  useEffect(() => {
    let active = true;
    readRemoteWorkspace(token).then(remote => {
      if (!active) return;
      if (remote) setData(remote);
      setWorkspaceReady(true);
    });
    return () => { active = false; };
  }, [token]);
  useEffect(() => {
    if (!workspaceReady) return;
    saveWorkspace(data, user.id);
    void writeRemoteWorkspace(data, token).then(result => {
      if (!result) return;
      setNotice(result.error);
      if (result.status === 401) onLogout();
      else if (!result.offline) void readRemoteWorkspace(token).then(remote => { if (remote) setData(remote); });
    });
  }, [data, workspaceReady, token, onLogout, user.id]);
  useEffect(() => { if (notice) { const timer = window.setTimeout(() => setNotice(""), 3500); return () => window.clearTimeout(timer); } }, [notice]);
  const ownDoctor = data.doctors.find(d => d.id === user.id) || data.doctors[0];
  const doctorAppointments = data.appointments.filter(a => a.doctorId === user.id).sort((a,b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const patientAppointments = data.appointments.filter(a => a.patient === user.name).sort((a,b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const nextVisit = patientAppointments.find(a => a.status === "Confirmed" && a.date >= new Date().toISOString().slice(0,10));
  const activeName = user.name;
  const title = section === "Overview" ? (role === "patient" ? "Your care, all together" : role === "doctor" ? "Your clinic today" : "Your pharmacy today") : section;
  const availableDoctors = data.doctors.filter(d => d.verified && (department === "All departments" || d.department === department));
  const ownAvailability = data.availability.find(item => item.doctorId === user.id) || { doctorId: user.id, days: [], from: "09:00", until: "17:00", duration: 30 };

  function update(updater: (current: WorkspaceData) => WorkspaceData) { setData(current => updater(current)); }
  function bookAppointment(event: FormEvent, doctorId: string) {
    event.preventDefault();
    const doctor = data.doctors.find(d => d.id === doctorId);
    if (!doctor?.verified) { setNotice("This doctor is not available for booking yet."); return; }
    const occupied = data.appointments.some(a => a.doctorId === doctor.id && a.date === bookDate && a.time === bookTime && a.status !== "Cancelled");
    if (occupied) { setNotice("That time has already been booked. Choose another slot."); return; }
    const appointment: Appointment = { id: newId("APT"), patient: user.name, patientId: user.id, doctorId: doctor.id, date: bookDate, time: bookTime, status: "Confirmed" };
    update(d => ({ ...d, appointments: [...d.appointments, appointment] }));
    setNotice(`Appointment confirmed with ${doctor.name}.`); setSection("Appointments");
  }
  function saveConsultation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const appointment = data.appointments.find(a => a.id === consultId); if (!appointment) return;
    const notes = String(form.get("notes") || "Consultation completed."); const medicine = String(form.get("medicine") || ""); const test = String(form.get("test") || "");
    update(d => ({ ...d,
      appointments: d.appointments.map(a => a.id === appointment.id ? { ...a, status: "Completed", notes } : a),
      prescriptions: medicine ? [{ id: newId("RX"), patient: appointment.patient, patientId: appointment.patientId, doctor: ownDoctor.name, medicine, instructions: String(form.get("instructions") || "As directed by your doctor"), status: "Ready", date: new Date().toISOString().slice(0,10) }, ...d.prescriptions] : d.prescriptions,
      labs: test ? [{ id: newId("LAB"), patient: appointment.patient, patientId: appointment.patientId, doctor: ownDoctor.name, test, status: "Requested", date: new Date().toISOString().slice(0,10) }, ...d.labs] : d.labs,
    }));
    setConsultId(null); setNotice("Consultation saved. The patient's records are updated.");
  }
  function dispense(id: string) {
    const prescription = data.prescriptions.find(p => p.id === id); if (!prescription) return;
    const med = data.medicines.find(m => m.name.toLowerCase() === prescription.medicine.toLowerCase());
    if (!med || med.stock < 1) { setNotice(`${prescription.medicine} is out of stock.`); return; }
    update(d => ({ ...d, medicines: d.medicines.map(m => m.id === med.id ? { ...m, stock: m.stock - 1 } : m), prescriptions: d.prescriptions.map(p => p.id === id ? { ...p, status: "Dispensed" } : p) }));
    setNotice(`${prescription.medicine} dispensed and inventory updated.`);
  }
  function verifyDoctor(id: string, approved: boolean) { update(d => ({ ...d, doctors: d.doctors.map(doc => doc.id === id ? { ...doc, verified: approved, rejected: !approved } : doc) })); setNotice(approved ? "Doctor approved and listed for bookings." : "Doctor application rejected."); }
  function verifyPharmacy(id: string, approved: boolean) { update(d => ({ ...d, pharmacies: d.pharmacies.map(shop => shop.id === id ? { ...shop, verified: approved, rejected: !approved } : shop) })); setNotice(approved ? "Pharmacy approved." : "Pharmacy application rejected."); }
  function addMedicine(event: FormEvent) { event.preventDefault(); if (!medicineName.trim()) return; update(d => ({ ...d, medicines: [...d.medicines, { id: newId("MED"), name: medicineName.trim(), category: "General", stock: Math.max(0, Number(medicineQty) || 0), price: Math.max(0, Number(medicinePrice) || 0), reorderAt: 8 }] })); setMedicineName(""); setStockForm(false); setNotice("Medicine added to inventory."); }
  function saveAvailability(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next: DoctorAvailability = { doctorId: user.id, days: form.getAll("days").map(String), from: String(form.get("from") || "09:00"), until: String(form.get("until") || "17:00"), duration: Number(form.get("duration") || 30) };
    if (next.until <= next.from || ![15, 30, 45, 60].includes(next.duration)) { setNotice("Choose valid clinic hours and appointment duration."); return; }
    update(current => ({ ...current, availability: [...current.availability.filter(item => item.doctorId !== user.id), next] }));
    setNotice("Your appointment availability has been saved.");
  }
  function addDepartment(event: FormEvent) { event.preventDefault(); const name = newDepartment.trim(); if (!name || data.departments.includes(name)) return; update(d => ({ ...d, departments: [...d.departments, name] })); setNewDepartment(""); setNotice("Department added."); }

  const completedVisits = data.appointments.filter(a => a.patient === user.name && a.status === "Completed").length;
  const labsForPatient = data.labs.filter(l => l.patient === user.name);
  const patientRx = data.prescriptions.filter(p => p.patient === user.name);
  const pendingDoctors = data.doctors.filter(d => !d.verified && !d.rejected);
  const pendingShops = data.pharmacies.filter(p => !p.verified && !p.rejected);

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">♡</div><div><strong>CareLoop</strong><span>Greenfield Health Centre</span></div></div>
      <div className="profile-tile"><div className="avatar">{activeName.split(" ").map(s => s[0]).join("").slice(0,2)}</div><div><strong>{activeName}</strong><span>{roleLabels[role]} workspace</span></div></div>
      <div className="nav-label">WORKSPACE</div>
      <nav>{navByRole[role].map(item => <button key={item} className={`nav-item ${section === item ? "active" : ""}`} onClick={() => setSection(item)}><span className="nav-icon">{icons[item]}</span>{item}</button>)}</nav>
      <div className="sidebar-foot"><strong>Connected care</strong><p>Appointments, records and pharmacy workflows in one place.</p><span className="connection"><i/> Connected workspace</span></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div><span className="eyebrow">GREENFIELD HEALTH CENTRE</span><div className="top-title">{roleLabels[role]} workspace <span className="top-dot">·</span> {section}</div></div><div className="top-actions"><label className="role-switch"><span>Workspace</span><select value={role} disabled aria-label="Signed-in workspace">{(Object.keys(roleLabels) as Role[]).map(key => <option value={key} key={key}>{roleLabels[key]} view</option>)}</select></label><div className="user-chip" aria-label="Signed-in user"><span className="avatar small-avatar">{activeName.split(" ").map(s=>s[0]).join("").slice(0,2)}</span><span className="user-chip-name">{activeName}</span><button className="logout-button" onClick={onLogout}>Sign out</button></div></div></header>
      <div className="content-wrap">
        {notice && <div className="notice"><span>✓</span>{notice}<button onClick={() => setNotice("")}>×</button></div>}
        <div className="page-heading"><div><div className="eyebrow">{role === "patient" ? "PATIENT PORTAL" : role === "doctor" ? "CLINIC WORKSPACE" : role === "pharmacist" ? "PHARMACY WORKSPACE" : "ADMINISTRATION"}</div><h1>{title}</h1><p>{role === "patient" ? "Your care plan and clinic visits, all together." : role === "doctor" ? "Appointments, patient notes and care decisions." : role === "pharmacist" ? "Keep prescriptions moving and stock up to date." : "A clear view of providers and clinic activity."}</p></div>{role === "patient" && <Button kind="primary" onClick={() => setSection("Find a doctor")}>＋ Book appointment</Button>}</div>

        {role === "patient" && (section === "Overview" ? <>
          <div className="stats-grid"><Stat label="Next visit" value={nextVisit ? prettyDate(nextVisit.date) : "—"} detail={nextVisit ? `${nextVisit.time} · ${data.doctors.find(d=>d.id===nextVisit.doctorId)?.department}` : "No upcoming appointments"} icon="▦"/><Stat label="Past consultations" value={completedVisits} detail="Saved in your health records" icon="♧"/><Stat label="Prescriptions" value={patientRx.length} detail="Care notes from your visits" icon="⌁"/><Stat label="Lab requests" value={labsForPatient.length} detail="Reports and requests" icon="⚕"/></div>
          <div className="two-column patient-layout"><div><SectionHeading kicker="YOUR SCHEDULE" title="Upcoming appointment" action={<button className="text-action" onClick={() => setSection("Appointments")}>All appointments <span>→</span></button>}/>{nextVisit ? <AppointmentRow appointment={nextVisit} doctor={data.doctors.find(d=>d.id===nextVisit.doctorId)?.name || "Doctor"}/> : <Card><Empty text="No upcoming visits yet. Find a doctor to book your first appointment."/><Button kind="primary" onClick={() => setSection("Find a doctor")}>Find a doctor</Button></Card>}<SectionHeading kicker="CARE JOURNEY" title="Your recent care"/><Card className="journey-card"><div><span className="soft-icon">♧</span><b>Consultation</b><span className="muted">{completedVisits ? `${completedVisits} visit${completedVisits>1?"s":""} on record` : "Visit with your doctor"}</span></div><div><span className="soft-icon">⚕</span><b>Lab requests</b><span className="muted">{labsForPatient.length ? labsForPatient[0].test : "No tests requested"}</span></div><div><span className="soft-icon">⌁</span><b>Prescription</b><span className="muted">{patientRx.length ? patientRx[0].medicine : "No prescriptions yet"}</span></div></Card></div><Card className="profile-card"><div className="card-kicker">PATIENT PROFILE</div><div className="profile-head"><h2>Sitansh Mehta</h2><div className="avatar">SM</div></div><div className="profile-grid"><div><span className="muted">Patient ID</span><b>CL-20847</b></div><div><span className="muted">Age</span><b>34 years</b></div><div><span className="muted">Blood group</span><b>O positive</b></div><div><span className="muted">Allergies</span><b>Not listed</b></div></div><Button onClick={() => setSection("Health records")}>Open health records　→</Button><div className="callout"><div className="soft-icon">＋</div><h3>Need a consultation?</h3><p>Browse departments and choose a clinician and a time that works for you.</p><Button kind="primary" onClick={() => setSection("Find a doctor")}>Find a doctor　→</Button></div></Card></div>
        </> : section === "Find a doctor" ? <>
          <div className="filter-row"><label className="field compact"><span>Department</span><select value={department} onChange={e => setDepartment(e.target.value)}><option>All departments</option>{data.departments.map(d=><option key={d}>{d}</option>)}</select></label><span className="muted">{availableDoctors.length} verified clinicians</span></div>
          <div className="doctor-grid">{availableDoctors.map(doc=><Card key={doc.id} className="doctor-card"><div className="doctor-top"><div className="avatar doctor-avatar">{doc.initials}</div><Badge tone="green">Verified</Badge></div><h3>{doc.name}</h3><p className="muted">{doc.department} · {doc.experience} years experience</p><div className="doctor-meta"><span>Consultation fee</span><b>₹{doc.fee}</b></div><form onSubmit={e => bookAppointment(e, doc.id)} className="booking-form"><label className="field"><span>Appointment date</span><input type="date" min={new Date().toISOString().slice(0,10)} value={bookDate} onChange={e=>setBookDate(e.target.value)} required/></label><label className="field"><span>Available time</span><select value={bookTime} onChange={e=>setBookTime(e.target.value)}>{["12:00","13:00","14:00","15:00","16:00"].map(t=><option key={t} value={t}>{t}</option>)}</select></label><Button kind="primary" type="submit" >Book this doctor</Button></form></Card>)}</div>
        </> : section === "Appointments" ? <><SectionHeading kicker="YOUR SCHEDULE" title="Appointments"/><Card>{patientAppointments.length ? <div className="list-stack">{patientAppointments.map(a=><AppointmentRow key={a.id} appointment={a} doctor={data.doctors.find(d=>d.id===a.doctorId)?.name || "Doctor"}/>)}</div> : <Empty text="Your booked appointments will appear here."/>}</Card></> : <><SectionHeading kicker="YOUR CARE JOURNEY" title="Health records"/><div className="two-column record-columns"><Card><h3>Consultations</h3>{patientAppointments.filter(a=>a.status==="Completed").length ? patientAppointments.filter(a=>a.status==="Completed").map(a=><div className="record-row" key={a.id}><div><b>{data.doctors.find(d=>d.id===a.doctorId)?.department}</b><span>{prettyDate(a.date)} · {a.notes}</span></div><Badge tone="green">Completed</Badge></div>) : <Empty text="Completed visits and consultation notes will appear here."/>}</Card><Card><h3>Prescriptions & lab requests</h3>{patientRx.map(rx=><div className="record-row" key={rx.id}><div><b>{rx.medicine}</b><span>{rx.instructions} · {prettyDate(rx.date)}</span></div><Badge tone={rx.status==="Ready"?"amber":"green"}>{rx.status}</Badge></div>)}{labsForPatient.map(lab=><div className="record-row" key={lab.id}><div><b>{lab.test}</b><span>Requested by {lab.doctor} · {prettyDate(lab.date)}</span></div><Badge tone={lab.status==="Requested"?"blue":"green"}>{lab.status}</Badge></div>)}{!patientRx.length&&!labsForPatient.length&&<Empty text="Prescriptions and lab results from your visits will appear here."/>}</Card></div></>) }

        {role === "doctor" && (section === "Overview" ? <><div className="stats-grid"><Stat label="Today's appointments" value={doctorAppointments.filter(a=>a.date===new Date().toISOString().slice(0,10)&&a.status==="Confirmed").length} detail="Scheduled for today" icon="▦"/><Stat label="Upcoming visits" value={doctorAppointments.filter(a=>a.status==="Confirmed").length} detail="Ready for your review" icon="◷"/><Stat label="Completed visits" value={doctorAppointments.filter(a=>a.status==="Completed").length} detail="Consultations on record" icon="✓"/><Stat label="Pending prescriptions" value={data.prescriptions.filter(p=>p.status==="Ready").length} detail="Waiting at the pharmacy" icon="⌁"/></div><SectionHeading kicker="TODAY AT A GLANCE" title="Your appointments" action={<button className="text-action" onClick={()=>setSection("Appointments")}>View schedule →</button>}/><Card><AppointmentList appointments={doctorAppointments.filter(a=>a.status!=="Cancelled")} doctors={data.doctors} onOpen={setConsultId}/></Card></> : section === "Availability" ? <><SectionHeading kicker="SCHEDULE" title="Your availability"/><Card className="availability-card"><form onSubmit={saveAvailability}><div className="availability-copy"><div className="soft-icon">◷</div><div><h3>Weekly clinic hours</h3><p className="muted">Patients can book appointments during these hours.</p></div></div><div className="availability-controls">{["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map(day=><label className="day-toggle" key={day}><input type="checkbox" name="days" value={day} defaultChecked={ownAvailability.days.includes(day)}/><span>{day}</span></label>)}</div><div className="time-fields"><label className="field"><span>From</span><input type="time" name="from" defaultValue={ownAvailability.from} required/></label><label className="field"><span>Until</span><input type="time" name="until" defaultValue={ownAvailability.until} required/></label><label className="field"><span>Appointment duration</span><select name="duration" defaultValue={String(ownAvailability.duration)}><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option></select></label></div><Button kind="primary" type="submit">Save availability</Button></form></Card></> : <><SectionHeading kicker="CLINIC SCHEDULE" title="Appointments"/><Card><AppointmentList appointments={doctorAppointments} doctors={data.doctors} onOpen={setConsultId}/></Card></>) }

        {role === "pharmacist" && (section === "Overview" ? <><div className="stats-grid"><Stat label="Medicines listed" value={data.medicines.length} detail="Active inventory items" icon="▧"/><Stat label="Units on hand" value={data.medicines.reduce((n,m)=>n+m.stock,0)} detail="Across all medicines" icon="▤"/><Stat label="Low stock" value={data.medicines.filter(m=>m.stock<=m.reorderAt).length} detail="At or below reorder level" icon="!"/><Stat label="Open prescriptions" value={data.prescriptions.filter(p=>p.status==="Ready").length} detail="Ready to dispense" icon="▣"/></div><SectionHeading kicker="FULFILLMENT" title="Prescription queue" action={<button className="text-action" onClick={()=>setSection("Prescription queue")}>Open queue →</button>}/><Card><PrescriptionQueue prescriptions={data.prescriptions} onDispense={dispense}/></Card></> : section === "Inventory" ? <><SectionHeading kicker="STOCK ON HAND" title="Medicine inventory" action={<Button kind="primary" onClick={()=>setStockForm(v=>!v)}>＋ Add medicine</Button>}/>{stockForm&&<Card className="form-card"><form className="inline-form" onSubmit={addMedicine}><label className="field"><span>Medicine name</span><input value={medicineName} onChange={e=>setMedicineName(e.target.value)} placeholder="e.g. Cetirizine" required/></label><label className="field"><span>Quantity</span><input type="number" min="0" value={medicineQty} onChange={e=>setMedicineQty(e.target.value)}/></label><label className="field"><span>Unit price (₹)</span><input type="number" min="0" value={medicinePrice} onChange={e=>setMedicinePrice(e.target.value)}/></label><Button kind="primary" type="submit">Save medicine</Button></form></Card>}<InventoryTable data={data} update={update}/></> : section === "Prescription queue" ? <><SectionHeading kicker="PATIENT ORDERS" title="Prescription queue"/><Card><PrescriptionQueue prescriptions={data.prescriptions} onDispense={dispense}/></Card></> : <></>) }

        {role === "admin" && (section === "Clinic overview" ? <><div className="stats-grid"><Stat label="Patients on schedule" value={new Set(data.appointments.map(a=>a.patientId)).size} detail="Patients with clinic appointments" icon="♙"/><Stat label="Verified doctors" value={data.doctors.filter(d=>d.verified).length} detail={`${pendingDoctors.length} applications to review`} icon="♧"/><Stat label="Pharmacies" value={data.pharmacies.length} detail={`${pendingShops.length} awaiting approval`} icon="▧"/><Stat label="Appointments" value={data.appointments.length} detail="All time" icon="▦"/></div><SectionHeading kicker="CLINIC ACTIVITY" title="Overview"/><div className="two-column"><Card><h3>Upcoming appointments</h3>{data.appointments.filter(a=>a.status==="Confirmed").slice(0,4).map(a=><AppointmentRow key={a.id} appointment={a} doctor={data.doctors.find(d=>d.id===a.doctorId)?.name||"Doctor"}/>)}</Card><Card><h3>Inventory overview</h3><InventoryMini medicines={data.medicines}/></Card></div></> : section === "Provider review" ? <><SectionHeading kicker="PROVIDER ACCESS" title="Verification requests"/><div className="stats-grid two-stats"><Stat label="Doctors waiting for review" value={pendingDoctors.length} detail="New provider applications" icon="◇"/><Stat label="Pharmacies waiting for review" value={pendingShops.length} detail="New pharmacy applications" icon="▧"/></div><Card><h3>Doctor applications</h3>{pendingDoctors.length ? pendingDoctors.map(doc=><div className="review-row" key={doc.id}><div className="avatar doctor-avatar">{doc.initials}</div><div className="review-info"><b>{doc.name}</b><span>{doc.department} · {doc.experience} years experience</span><span>Registration {doc.registration}</span></div><Badge tone="amber">Pending review</Badge><Button kind="primary" onClick={()=>verifyDoctor(doc.id,true)}>Approve</Button><Button onClick={()=>verifyDoctor(doc.id,false)}>Reject</Button></div>) : <Empty text="No doctor applications are waiting for review."/>}<div className="divider"/><h3>Pharmacy applications</h3>{pendingShops.length ? pendingShops.map(shop=><div className="review-row" key={shop.id}><div className="avatar doctor-avatar">{shop.name.split(" ").slice(0,2).map(s=>s[0]).join("")}</div><div className="review-info"><b>{shop.name}</b><span>Owner: {shop.owner} · {shop.email}</span><span>License {shop.license}</span></div><Badge tone="amber">Pending review</Badge><Button kind="primary" onClick={()=>verifyPharmacy(shop.id,true)}>Approve</Button><Button onClick={()=>verifyPharmacy(shop.id,false)}>Reject</Button></div>) : <Empty text="No pharmacy applications are waiting for review."/>}</Card></> : <><SectionHeading kicker="CLINIC SETUP" title="Departments"/><Card><form onSubmit={addDepartment} className="inline-form department-form"><label className="field"><span>Add a department</span><input value={newDepartment} onChange={e=>setNewDepartment(e.target.value)} placeholder="Department name" required/></label><Button kind="primary" type="submit">Add department</Button></form><div className="department-list">{data.departments.map(dep=><div className="department-item" key={dep}><span className="soft-icon">✚</span><b>{dep}</b><span className="muted">{data.doctors.filter(d=>d.department===dep&&d.verified).length} verified clinicians</span></div>)}</div></Card></>) }
      </div>
      <footer className="footer">CareLoop · Connected care for Greenfield Health Centre <span>API-backed workspace · Browser storage available offline</span></footer>
    </main>
    {consultId && <ConsultModal appointment={data.appointments.find(a=>a.id===consultId)!} doctorName={data.doctors.find(d=>d.id===data.appointments.find(a=>a.id===consultId)?.doctorId)?.name||ownDoctor.name} data={data} onClose={()=>setConsultId(null)} onSubmit={saveConsultation}/>}
  </div>;
}

