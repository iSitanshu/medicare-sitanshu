module.exports = {
  appointments: [
    { id: 'APT-1042', patient: 'Sitansh Mehta', patientId: 'PT-20847', doctorId: 'd1', date: '2026-12-10', time: '12:00', status: 'Confirmed' },
    { id: 'APT-1043', patient: 'Aarav Shah', patientId: 'PT-20914', doctorId: 'd1', date: '2026-12-10', time: '13:00', status: 'Confirmed' },
    { id: 'APT-1031', patient: 'Sitansh Mehta', patientId: 'PT-20847', doctorId: 'd2', date: '2026-11-28', time: '15:00', status: 'Completed', notes: 'Routine follow-up. Symptoms improving.' },
  ],
  doctors: [
    { id: 'd1', name: 'Dr. Mira Patel', department: 'Cardiology', experience: 12, fee: 850, verified: true, initials: 'MP', registration: 'MED-1824' },
    { id: 'd2', name: 'Dr. Rohan Mehta', department: 'General Medicine', experience: 9, fee: 650, verified: true, initials: 'RM', registration: 'MED-1641' },
    { id: 'd3', name: 'Dr. Anika Bose', department: 'Dermatology', experience: 8, fee: 700, verified: true, initials: 'AB', registration: 'MED-2077' },
    { id: 'd4', name: 'Dr. Nikhil Rao', department: 'Neurology', experience: 11, fee: 900, verified: false, initials: 'NR', registration: 'MED-2048' },
  ],
  pharmacies: [
    { id: 'p1', name: 'Greenfield Pharmacy', owner: 'Kavita Shah', email: 'hello@greenfield.test', license: 'PH-88931', verified: true },
    { id: 'p2', name: 'CityCare Pharmacy', owner: 'Ritesh Kumar', email: 'citycare@example.test', license: 'PH-90418', verified: false },
  ],
  medicines: [
    { id: 'm1', name: 'Vitamin D3', category: 'Supplements', stock: 16, price: 120, reorderAt: 8 },
    { id: 'm2', name: 'Oral rehydration salts', category: 'Wellness', stock: 7, price: 35, reorderAt: 10 },
    { id: 'm3', name: 'Paracetamol', category: 'Pain relief', stock: 23, price: 48, reorderAt: 8 },
    { id: 'm4', name: 'Antacid tablets', category: 'Digestive care', stock: 13, price: 65, reorderAt: 6 },
  ],
  prescriptions: [
    { id: 'RX-301', patient: 'Aarav Shah', doctor: 'Dr. Mira Patel', medicine: 'Vitamin D3', instructions: 'One tablet after breakfast · 30 days', status: 'Ready', date: '2026-12-07' },
  ],
  labs: [
    { id: 'LAB-108', patient: 'Aarav Shah', doctor: 'Dr. Mira Patel', test: 'Complete blood count', status: 'Requested', date: '2026-12-07' },
  ],
  departments: ['Cardiology', 'Dermatology', 'General Medicine', 'Neurology', 'Orthopedics', 'Pediatrics'],
  availability: [{ doctorId: 'd1', days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], from: '12:00', until: '17:00', duration: 30 }],
};
