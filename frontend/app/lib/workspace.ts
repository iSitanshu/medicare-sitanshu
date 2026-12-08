export type Role = "patient" | "doctor" | "pharmacist" | "admin";
export type AppointmentStatus = "Confirmed" | "Completed" | "Cancelled";
export type Appointment = { id: string; patient: string; patientId: string; doctorId: string; date: string; time: string; status: AppointmentStatus; notes?: string };
export type Doctor = { id: string; name: string; department: string; experience: number; fee: number; verified: boolean; rejected?: boolean; initials: string; registration: string };
export type Pharmacy = { id: string; name: string; owner: string; email: string; license: string; verified: boolean; rejected?: boolean };
export type Medicine = { id: string; name: string; category: string; stock: number; price: number; reorderAt: number };
export type Prescription = { id: string; patient: string; patientId?: string; doctor: string; medicine: string; instructions: string; status: "Ready" | "Dispensed"; date: string };
export type LabRequest = { id: string; patient: string; patientId?: string; doctor: string; test: string; status: "Requested" | "Completed"; date: string };
export type DoctorAvailability = { doctorId: string; days: string[]; from: string; until: string; duration: number };
export type WorkspaceData = { appointments: Appointment[]; doctors: Doctor[]; pharmacies: Pharmacy[]; medicines: Medicine[]; prescriptions: Prescription[]; labs: LabRequest[]; departments: string[]; availability: DoctorAvailability[] };

const initial: WorkspaceData = {
  appointments: [
    { id: "APT-1042", patient: "Sitansh Mehta", patientId: "PT-20847", doctorId: "d1", date: "2026-12-10", time: "12:00", status: "Confirmed" },
    { id: "APT-1043", patient: "Aarav Shah", patientId: "PT-20914", doctorId: "d1", date: "2026-12-10", time: "13:00", status: "Confirmed" },
    { id: "APT-1031", patient: "Sitansh Mehta", patientId: "PT-20847", doctorId: "d2", date: "2026-11-28", time: "15:00", status: "Completed", notes: "Routine follow-up. Symptoms improving." },
  ],
  doctors: [
    { id: "d1", name: "Dr. Mira Patel", department: "Cardiology", experience: 12, fee: 850, verified: true, initials: "MP", registration: "MED-1824" },
    { id: "d2", name: "Dr. Rohan Mehta", department: "General Medicine", experience: 9, fee: 650, verified: true, initials: "RM", registration: "MED-1641" },
    { id: "d3", name: "Dr. Anika Bose", department: "Dermatology", experience: 8, fee: 700, verified: true, initials: "AB", registration: "MED-2077" },
    { id: "d4", name: "Dr. Nikhil Rao", department: "Neurology", experience: 11, fee: 900, verified: false, initials: "NR", registration: "MED-2048" },
  ],
  pharmacies: [
    { id: "p1", name: "Greenfield Pharmacy", owner: "Kavita Shah", email: "hello@greenfield.test", license: "PH-88931", verified: true },
    { id: "p2", name: "CityCare Pharmacy", owner: "Ritesh Kumar", email: "citycare@example.test", license: "PH-90418", verified: false },
  ],
  medicines: [
    { id: "m1", name: "Vitamin D3", category: "Supplements", stock: 16, price: 120, reorderAt: 8 },
    { id: "m2", name: "Oral rehydration salts", category: "Wellness", stock: 7, price: 35, reorderAt: 10 },
    { id: "m3", name: "Paracetamol", category: "Pain relief", stock: 23, price: 48, reorderAt: 8 },
    { id: "m4", name: "Antacid tablets", category: "Digestive care", stock: 13, price: 65, reorderAt: 6 },
  ],
  prescriptions: [
    { id: "RX-301", patient: "Aarav Shah", doctor: "Dr. Mira Patel", medicine: "Vitamin D3", instructions: "One tablet after breakfast · 30 days", status: "Ready", date: "2026-12-07" },
  ],
  labs: [
    { id: "LAB-108", patient: "Aarav Shah", doctor: "Dr. Mira Patel", test: "Complete blood count", status: "Requested", date: "2026-12-07" },
  ],
  departments: ["Cardiology", "Dermatology", "General Medicine", "Neurology", "Orthopedics", "Pediatrics"],
  availability: [
    { doctorId: "d1", days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], from: "12:00", until: "17:00", duration: 30 },
    { doctorId: "d2", days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], from: "09:00", until: "17:00", duration: 30 },
    { doctorId: "d3", days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], from: "09:00", until: "17:00", duration: 30 },
    { doctorId: "d4", days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], from: "09:00", until: "17:00", duration: 30 },
  ],
};

const STORAGE_KEY = "careloop-workspace-v2";
const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
export function loadWorkspace(accountId = "guest"): WorkspaceData {
  if (typeof window === "undefined") return initial;
  try {
    const saved = window.localStorage.getItem(`${STORAGE_KEY}:${accountId}`);
    return saved ? { ...initial, ...JSON.parse(saved) as Partial<WorkspaceData> } : initial;
  } catch { return initial; }
}
export function saveWorkspace(data: WorkspaceData, accountId = "guest") {
  if (typeof window !== "undefined") window.localStorage.setItem(`${STORAGE_KEY}:${accountId}`, JSON.stringify(data));
}
export function newId(prefix: string) { return `${prefix}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`; }
export function prettyDate(value: string) { return new Date(`${value}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }

export async function readRemoteWorkspace(token: string): Promise<WorkspaceData | null> {
  try {
    const response = await fetch(`${API_BASE}/api/workspace`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return data && typeof data === "object" && "appointments" in data ? data as WorkspaceData : null;
  } catch { return null; }
}

export async function writeRemoteWorkspace(data: WorkspaceData, token: string): Promise<{ error: string; offline: boolean; status?: number } | null> {
  try {
    const response = await fetch(`${API_BASE}/api/workspace`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(data) });
    if (response.ok) return null;
    const result = await response.json();
    return { error: result.error || "The server rejected this update.", offline: false, status: response.status };
  } catch { return { error: "The API is offline. Your changes are saved in this browser.", offline: true }; }
}
