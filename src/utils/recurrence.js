// Repetición de recordatorios y tomas de medicamentos. Fechas 'AAAA-MM-DD' y horas 'HH:MM' locales.
// El backend tiene la misma lógica en src/utils/recurrence.js: si cambias una, cambia la otra.
import { localDay, todayStr } from './dates';

const REPEAT_RULES = ['diaria', 'semanal', 'mensual'];
export const INTERVAL_HOURS = [4, 6, 8, 12];

export const isRepeating = (reminder) => REPEAT_RULES.includes(reminder.repeatRule);
const dayStr = (value) => String(value || '').slice(0, 10);
const addDays = (day, n) => {
  const d = localDay(day);
  return todayStr(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};

// En la repetición mensual, el día 31 pasa al último día de los meses cortos.
export function occursOn(reminder, day) {
  const start = dayStr(reminder.date);
  if (!start || day < start) return false;
  if (day === start) return true;
  if (reminder.repeatRule === 'diaria') return true;
  const from = localDay(start);
  const to = localDay(day);
  if (reminder.repeatRule === 'semanal') return from.getDay() === to.getDay();
  if (reminder.repeatRule === 'mensual') {
    const lastOfMonth = new Date(to.getFullYear(), to.getMonth() + 1, 0).getDate();
    return to.getDate() === Math.min(from.getDate(), lastOfMonth);
  }
  return false;
}

// Fecha que toca atender: la última repetición sin atender o, si ya se atendió, la siguiente
export function currentOccurrence(reminder, today = todayStr()) {
  const start = dayStr(reminder.date);
  if (!isRepeating(reminder) || start >= today) {
    if (!isRepeating(reminder) || dayStr(reminder.lastDoneDate) < start) return { date: start, attended: false };
  }
  let last = today < start ? start : today;
  while (!occursOn(reminder, last)) last = addDays(last, -1);
  if (dayStr(reminder.lastDoneDate) < last) return { date: last, attended: false };
  let next = addDays(last, 1);
  while (!occursOn(reminder, next)) next = addDays(next, 1);
  return { date: next, attended: true };
}

// Horas de toma de un medicamento en un día concreto
export function doseTimesOn(medication, day = todayStr()) {
  if (!medication.time) return [];
  const start = dayStr(medication.startDate);
  const end = dayStr(medication.endDate);
  if ((start && day < start) || (end && day > end)) return [];
  const [h, m] = medication.time.split(':').map(Number);
  const first = h * 60 + m;
  const format = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  const hours = Number(medication.intervalHours);
  if (!INTERVAL_HOURS.includes(hours)) return [format(first)];
  return Array.from({ length: 24 / hours }, (_, i) => (first + i * hours * 60) % 1440)
    // El primer día no hay tomas antes de la hora de inicio
    .filter((t) => day !== start || t >= first)
    .sort((a, b) => a - b)
    .map(format);
}
