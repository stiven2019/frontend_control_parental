import { useEffect, useRef, useState } from 'react';
import { localDay } from '../utils/dates';
import { GROWTH_PERCENTILES } from '../data/growthPercentiles';

const MEASURES = {
  weight: { label: 'Peso', title: 'Curva de peso', unit: 'kg', field: 'weightKg', ticks: [1, 7, 13, 19, 25] },
  length: { label: 'Talla', title: 'Curva de talla', unit: 'cm', field: 'lengthCm', ticks: [40, 60, 80, 100, 120] },
};
const MONTH_TICKS = [[0, '0'], [12, '12 m'], [24, '2 a'], [36, '3 a'], [48, '4 a'], [60, '5 a']];
const MAX_MONTHS = 60;
const DAYS_PER_MONTH = 30.4375;

const CURVE = '#7443c9';

const path = (points) => points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');

function formatAge(months) {
  if (months < 1) {
    const days = Math.round(months * DAYS_PER_MONTH);
    return days === 0 ? 'al nacer' : `${days} ${days === 1 ? 'día' : 'días'}`;
  }
  const total = Math.floor(months);
  const years = Math.floor(total / 12);
  const rest = total % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? 'año' : 'años'}`);
  if (rest) parts.push(`${rest} ${rest === 1 ? 'mes' : 'meses'}`);
  return parts.join(' y ');
}

// Medidas del nacimiento y de cada control, con la edad calculada por fecha
function measurements(baby, key) {
  const { field } = MEASURES[key];
  const birth = baby?.birthDate ? localDay(baby.birthDate) : null;
  const atBirth = key === 'weight' ? Number(baby?.birthWeightG) / 1000 : Number(baby?.birthLengthCm);
  const points = [{ months: 0, value: atBirth }];
  (baby?.postnatalControls || []).forEach((control) => {
    const months = birth && control.date
      ? (localDay(control.date) - birth) / 86400000 / DAYS_PER_MONTH
      : Number(control.ageMonths);
    points.push({ months, value: Number(control[field]) });
  });
  return points
    .filter((p) => p.value > 0 && p.months >= 0 && p.months <= MAX_MONTHS)
    .sort((a, b) => a.months - b.months);
}

export default function GrowthChart({ baby }) {
  const [key, setKey] = useState('weight');
  // El dibujo usa el ancho real: así los números de los ejes se leen igual en móvil y en escritorio
  const boxRef = useRef(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);
  const height = Math.round(Math.min(420, Math.max(280, width * 0.6)));
  const BOX = { left: 34, right: width - 14, top: 14, bottom: height - 32 };
  const x = (month) => BOX.left + (month / MAX_MONTHS) * (BOX.right - BOX.left);
  const measure = MEASURES[key];
  const table = GROWTH_PERCENTILES[baby?.sex]?.[key];
  const points = measurements(baby, key);
  const name = baby?.provisionalName || 'Tu bebé';
  const format = (value) => `${value.toLocaleString('es-CO', { maximumFractionDigits: key === 'weight' ? 2 : 1 })} ${measure.unit}`;

  // El eje crece si alguna medida queda fuera del rango habitual
  const values = points.map((p) => p.value);
  const min = Math.min(measure.ticks[0], ...values.map(Math.floor));
  const max = Math.max(measure.ticks[measure.ticks.length - 1], ...values.map(Math.ceil));
  const inRange = min === measure.ticks[0] && max === measure.ticks[measure.ticks.length - 1];
  const ticks = inRange ? measure.ticks : [0, 1, 2, 3, 4].map((i) => Math.round(min + ((max - min) * i) / 4));
  const y = (value) => BOX.bottom - ((value - min) / (max - min)) * (BOX.bottom - BOX.top);

  const series = (column) => table.map((row, month) => [x(month), y(row[column])]);
  const line = points.map((p) => [x(p.months), y(p.value)]);
  const last = points[points.length - 1];

  return (
    <section className="card p-5 border border-outline-variant/30 shadow-cloud-sm" aria-labelledby="growth-title">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h3 id="growth-title" className="font-display font-bold text-lg text-on-surface">{measure.title}</h3>
          <p className="text-sm text-on-surface-variant">
            {last ? `Última medida: ${format(last.value)}, ${formatAge(last.months)}` : 'Aún no hay medidas registradas.'}
          </p>
        </div>
        <div className="flex gap-2" role="group" aria-label="Medida de la curva">
          {Object.entries(MEASURES).map(([id, m]) => (
            <button
              key={id}
              type="button"
              aria-pressed={key === id}
              onClick={() => setKey(id)}
              className={`inline-flex items-center min-h-10 px-4 rounded-full text-sm font-semibold ${key === id ? 'grad-primary shadow-cloud-sm' : 'bg-white/80 border border-outline-variant text-on-surface'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div ref={boxRef}>
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full h-auto" role="img"
        aria-label={`${measure.title} de ${name}, de 0 a 5 años. ${points.length} ${points.length === 1 ? 'medida' : 'medidas'}.`}>
        {MONTH_TICKS.map(([month, label]) => (
          <g key={month}>
            <line x1={x(month)} x2={x(month)} y1={BOX.top} y2={BOX.bottom} stroke="var(--color-outline-variant)" strokeWidth="1.5" opacity=".6" />
            <text x={x(month)} y={BOX.bottom + 24} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-on-surface-variant)">{label}</text>
          </g>
        ))}
        {ticks.map((tick) => (
          <text key={tick} x={BOX.left - 10} y={y(tick) + 4} textAnchor="end" fontSize="13" fontWeight="600" fill="var(--color-on-surface-variant)">{tick}</text>
        ))}
        {table && (
          <>
            <path d={`${path(series(0))} ${path(series(2).reverse()).replace('M', 'L')} Z`} fill={CURVE} opacity=".14" />
            <path d={path(series(1))} fill="none" stroke={CURVE} strokeWidth="2" strokeDasharray="6 6" opacity=".55" />
          </>
        )}
        {line.length > 1 && <path d={path(line)} fill="none" stroke={CURVE} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
        {points.map((p, i) => (
          <circle key={`${p.months}-${i}`} cx={x(p.months)} cy={y(p.value)} r={points.length > 8 ? 4.5 : 6} fill="#fff" stroke={CURVE} strokeWidth="3">
            <title>{`${format(p.value)}, ${formatAge(p.months)}`}</title>
          </circle>
        ))}
      </svg>
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 mt-1 text-sm text-on-surface-variant">
        {table && (
          <>
            <li className="flex items-center gap-2"><span className="w-4 h-3 rounded" style={{ background: CURVE, opacity: 0.2 }} aria-hidden="true" />Percentiles 3 a 97 (OMS)</li>
            <li className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed opacity-60" style={{ borderColor: CURVE }} aria-hidden="true" />Percentil 50</li>
          </>
        )}
        <li className="flex items-center gap-2"><span className="w-5 border-t-4 rounded" style={{ borderColor: CURVE }} aria-hidden="true" />{name}</li>
      </ul>

      {!table && (
        <p className="mt-3 text-sm text-on-surface-variant">
          Para ver los percentiles de la OMS, indica si es niño o niña en los datos de tu bebé.
        </p>
      )}

      {points.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold text-primary min-h-10 inline-flex items-center">Ver medidas</summary>
          <table className="w-full mt-1 text-left">
            <thead className="text-on-surface-variant"><tr><th className="py-1 font-semibold">Edad</th><th className="py-1 font-semibold">{measure.label}</th></tr></thead>
            <tbody>
              {points.map((p, i) => (
                <tr key={`${p.months}-${i}`} className="border-t border-outline-variant/40">
                  <td className="py-1.5 first-letter:uppercase">{formatAge(p.months)}</td>
                  <td className="py-1.5 font-semibold">{format(p.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      <p className="mt-3 text-xs text-on-surface-variant">
        Estar cerca o lejos del percentil 50 no es un diagnóstico. Tu pediatra interpreta la curva completa.
      </p>
    </section>
  );
}
