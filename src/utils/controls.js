// Un control guarda dos lecturas (mamá y bebé) que pueden tomarse en días distintos.
// Sin fecha propia, la lectura es del mismo día del control (así quedan los controles anteriores).
import { localDay } from './dates';

export const MOM_FIELDS = ['bloodPressure', 'heartRate', 'weightKg', 'uterineHeightCm'];
const BABY_NUMBERS = ['fetalHeartRate', 'fetalWeightG', 'fetalLengthCm', 'biparietalDiameterMm', 'femurLengthMm', 'abdominalCircumferenceMm'];
const BABY_STATES = ['amnioticFluid', 'fetalMovements', 'fetalPresentation'];
export const BABY_FIELDS = [...BABY_NUMBERS, ...BABY_STATES];

const filled = (v) => v !== null && v !== undefined && v !== '';
const dayOf = (value) => String(value || '').slice(0, 10);

export const hasMomReading = (c) => Boolean(c?.maternalDate) || MOM_FIELDS.some((f) => filled(c?.[f]));
// Los controles antiguos guardaban "normal" aunque nadie lo hubiera medido: esos valores solos no cuentan como lectura
export const hasBabyReading = (c) => Boolean(c?.fetalDate) || c?.controlType === 'bebe' || BABY_NUMBERS.some((f) => filled(c?.[f]));

export const momDate = (c) => dayOf(c.maternalDate || c.date);
export const babyDate = (c) => dayOf(c.fetalDate || c.date);

const daysBetween = (a, b) => Math.round((localDay(b) - localDay(a)) / 86400000);

/** Semanas (con decimales) en un día, a partir de la semana anotada en el control o, si no hay, de la última menstruación. */
export function weeksOn(control, day, lmp) {
  const noted = Number(control?.gestationalWeek) || 0;
  const controlDay = dayOf(control?.date);
  const shift = controlDay ? daysBetween(controlDay, day) : 0;
  if (noted && !shift) return noted;
  if (lmp) {
    const atControl = controlDay ? daysBetween(dayOf(lmp), controlDay) / 7 : null;
    // La menstruación da los días exactos; si el médico corrigió la semana, manda la anotada
    if (!noted || Math.floor(atControl) === noted) return daysBetween(dayOf(lmp), day) / 7;
  }
  return noted ? noted + shift / 7 : null;
}

export function weekOn(control, day, lmp) {
  const weeks = weeksOn(control, day, lmp);
  return weeks === null ? null : Math.min(43, Math.max(1, Math.floor(weeks)));
}
