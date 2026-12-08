CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('patient', 'doctor', 'pharmacist', 'admin')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS departments (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS doctor_profiles (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  department_id text NOT NULL REFERENCES departments(id),
  registration text NOT NULL UNIQUE,
  experience_years integer NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  consultation_fee numeric(10,2) NOT NULL DEFAULT 0 CHECK (consultation_fee >= 0),
  verified boolean NOT NULL DEFAULT false,
  rejected boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS pharmacy_profiles (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  owner_name text NOT NULL,
  license text NOT NULL UNIQUE,
  verified boolean NOT NULL DEFAULT false,
  rejected boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS appointments (
  id text PRIMARY KEY,
  patient_id text NOT NULL REFERENCES users(id),
  doctor_id text NOT NULL REFERENCES users(id),
  appointment_date date NOT NULL,
  appointment_time time NOT NULL,
  status text NOT NULL CHECK (status IN ('Confirmed', 'Completed', 'Cancelled')) DEFAULT 'Confirmed',
  patient_notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS appointments_doctor_slot_unique ON appointments(doctor_id, appointment_date, appointment_time) WHERE status <> 'Cancelled';
CREATE TABLE IF NOT EXISTS consultations (
  id text PRIMARY KEY,
  appointment_id text NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  notes text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS medicines (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  category text NOT NULL DEFAULT 'General',
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  price numeric(10,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  reorder_at integer NOT NULL DEFAULT 8 CHECK (reorder_at >= 0)
);
CREATE TABLE IF NOT EXISTS prescriptions (
  id text PRIMARY KEY,
  appointment_id text NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  patient_id text NOT NULL REFERENCES users(id),
  doctor_id text NOT NULL REFERENCES users(id),
  medicine_id text NOT NULL REFERENCES medicines(id),
  instructions text NOT NULL,
  status text NOT NULL CHECK (status IN ('Ready', 'Dispensed')) DEFAULT 'Ready',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lab_requests (
  id text PRIMARY KEY,
  appointment_id text NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  patient_id text NOT NULL REFERENCES users(id),
  doctor_id text NOT NULL REFERENCES users(id),
  test_name text NOT NULL,
  status text NOT NULL CHECK (status IN ('Requested', 'Completed')) DEFAULT 'Requested',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS careloop_workspace (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS doctor_availability (
  id bigserial PRIMARY KEY,
  doctor_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL CHECK (end_time > start_time),
  slot_minutes integer NOT NULL CHECK (slot_minutes IN (15, 30, 45, 60)),
  UNIQUE (doctor_id, day_of_week)
);

CREATE UNIQUE INDEX IF NOT EXISTS medicines_name_casefold_unique ON medicines (lower(name));
