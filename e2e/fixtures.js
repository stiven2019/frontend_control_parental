// Datos ficticios de un embarazo en la semana 35 (solo para pruebas; no salen de este equipo).
const dev = (w) => ({ size: w > 30 ? 'un melón' : 'una mazorca', lengthCm: 20 + w * 0.7, weightG: 100 * w, note: `Nota de prueba de la semana ${w}.` });
const trimester = (w) => (w <= 13 ? 'Primer trimestre' : w <= 27 ? 'Segundo trimestre' : 'Tercer trimestre');

export const DASHBOARD = {
  status: { week: 35, dayOfWeek: 3, progressPercent: 88, trimesterLabel: 'Tercer trimestre', daysRemaining: 32 },
  weeklyDevelopment: { size: 'un melón', lengthCm: 46.2, weightG: 2380, note: 'Gana peso rápidamente y los huesos se fortalecen.' },
  pregnancy: { probableDeliveryDate: '2027-01-13', lastMenstrualPeriod: '2026-04-08' },
  baby: { provisionalName: 'Luna', sex: 'nina', isBorn: false },
  nextControl: { nextAppointment: '2026-12-18', doctorName: 'Dra. Prueba' },
  upcomingReminders: [{ id: 1, title: 'Tomar ácido fólico', notes: 'Con el desayuno', date: '2026-12-14' }],
};

export const TIMELINE = {
  currentWeek: 35,
  weeks: Array.from({ length: 40 }, (_, k) => ({
    week: k + 1, isCurrent: k + 1 === 35, trimesterLabel: trimester(k + 1), development: dev(k + 1),
  })),
};

export const BABY_CARE = {
  disclaimer: 'Contenido educativo de prueba.',
  content: [34, 35, 36].map((w) => ({
    id: w, week: w, trimester: 'Tercer Trimestre', title: `Semana ${w} de prueba`, category: 'Desarrollo fetal',
    description: 'Descripción de prueba.', body: 'Texto de la guía de prueba.', warnings: ['Consulta si notas menos movimientos.'],
  })),
};

export const ALL = {
  '/embarazo/dashboard': DASHBOARD,
  '/embarazo/timeline': TIMELINE,
  '/contenido/cuidados-bebe': BABY_CARE,
  '/controles': { items: [] },
  '/fotos': { items: [] },
};

// Lote 3: datos de prueba para salud, recuerdos y perfil (inventados, sin datos reales)
export const LOTE3 = {
  '/embarazo/dashboard': DASHBOARD,
  '/controles': {
    items: [
      { id: 11, date: '2026-12-01', gestationalWeek: 34, controlType: 'prenatal', doctorName: 'Dra. Prueba', place: 'Centro de salud de prueba', weightKg: 68.5, bloodPressure: '110/70', fetalHeartRate: 142, uterineHeightCm: 32, observations: 'Todo en orden (dato de prueba).', nextAppointment: '2026-12-18' },
    ],
  },
  '/medicamentos': { items: [{ id: 21, name: 'Ácido fólico', dose: '1 tableta', time: '08:00', prescribedBy: 'Dra. Prueba' }] },
  '/documentos': {
    items: [{ id: 31, name: 'Ecografía de prueba', category: 'ecografia', date: '2026-11-20', description: 'Documento inventado', fileUrl: '/no-existe/eco.pdf' }],
  },
  '/fotos': { items: [{ id: 41, category: 'ecografia', weekNumber: 30, description: 'Foto de prueba', createdAt: '2026-11-01T10:00:00', imageUrl: '/no-existe/foto.jpg' }] },
  '/diario': { items: [{ id: 51, date: '2026-12-10', weekNumber: 35, title: 'Un día tranquilo', text: 'Texto de prueba del diario.' }] },
  '/calendario/eventos': { events: [{ id: 'e1', type: 'control', icon: 'steth', title: 'Control prenatal de prueba', date: '2026-12-18', time: '09:30:00', status: 'pendiente' }] },
  '/recordatorios': { items: [] },
};
