// Fechas "solo dia" (AAAA-MM-DD): se interpretan como dia calendario LOCAL para que no
// retrocedan un dia en zonas horarias negativas como Colombia (UTC-5).
export function localDay(value) {
  if (value instanceof Date) return value;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!m) return new Date(value);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function formatDay(value, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return localDay(value).toLocaleDateString('es-CO', options);
}

// Fecha de HOY en hora local del dispositivo (AAAA-MM-DD). new Date().toISOString() usa UTC y
// en Colombia adelanta el dia despues de las 7:00 p. m.
export function todayStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// ---- Instantes (timestamps del servidor, guardados en UTC): se muestran en hora de Colombia ----
// Las fechas "solo dia" (AAAA-MM-DD) NO se convierten de zona: usa localDay/formatDay/todayStr.
export const APP_TZ = 'America/Bogota';

// Formatea un instante (ISO/Date) en hora de Colombia, sin importar la zona del dispositivo.
export function formatInAppTz(value, options = { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('es-CO', { ...options, timeZone: APP_TZ });
}

// Fecha y hora actuales de Colombia para un <input type="datetime-local"> (AAAA-MM-DDTHH:mm).
// new Date().toISOString().slice(0, 16) da la hora UTC (5 h adelantada en Colombia).
export function nowInAppTzForInput(date = new Date()) {
  const parts = {};
  new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(date).forEach(({ type, value }) => { parts[type] = value; });
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

// Hora local actual (HH:MM, 24 h)
export function nowTimeStr(date = new Date()) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
