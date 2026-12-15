// Piezas base del rediseño v2 (Aurora). Usan los tokens del tema activo, así que funcionan con cualquier tema.
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import ModuleIcon from '../ModuleIcons';

const cx = (...c) => c.filter(Boolean).join(' ');

/* Tarjeta de vidrio: fondo blanco translúcido en Aurora, blanco sólido en los demás temas */
export function GlassCard({ as: Tag = 'div', className, children, ...rest }) {
  return <Tag className={cx('glass p-5 sm:p-6', className)} {...rest}>{children}</Tag>;
}

/* Botón redondo blanco (buscar, avisos, volver). Requiere `label` para lectores de pantalla. */
export function RoundButton({ label, icon, size = 'md', badge = false, className, children, ...rest }) {
  return (
    <button type="button" aria-label={label} className={cx('round-btn', size === 'sm' && 'round-btn-sm', className)} {...rest}>
      {icon ? <ModuleIcon name={icon} className="w-5 h-5" /> : children}
      {badge && <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-primary ring-2 ring-white" aria-hidden="true" />}
    </button>
  );
}

/* Icono "de arcilla": esfera con luz y sombra en el tono del grupo del módulo */
const TONES = { rosa: 'clay-rosa', aqua: 'clay-aqua', lila: 'clay-lila', durazno: 'clay-durazno' };
export function ClayIcon({ name, tone = 'rosa', size = 'md', className }) {
  return (
    <span className={cx('clay', TONES[tone] || TONES.rosa, size === 'sm' && 'clay-sm', size === 'lg' && 'clay-lg', className)} aria-hidden="true">
      <ModuleIcon name={name} className={size === 'sm' ? 'w-4 h-4' : 'w-6 h-6'} />
    </span>
  );
}

/* Píldora: etiqueta (span) o filtro con estado (button con `pressed`) */
export function Pill({ pressed, tone, className, children, onClick, ...rest }) {
  const tones = {
    rosa: 'bg-primary-container text-on-primary-container',
    aqua: 'bg-secondary-container text-on-secondary-container',
    lila: 'bg-tertiary-container text-on-tertiary-container',
  };
  const base = 'inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap';
  if (onClick || pressed !== undefined) {
    return (
      <button type="button" aria-pressed={!!pressed} onClick={onClick}
        className={cx(base, 'transition-colors', pressed ? 'grad-primary shadow-cloud-sm' : 'bg-white/80 text-on-surface border border-outline-variant', className)} {...rest}>
        {children}
      </button>
    );
  }
  return <span className={cx(base, tones[tone] || 'bg-white/85 text-on-surface', className)} {...rest}>{children}</span>;
}

/* Tira de la semana: el día elegido se marca con una gota del color primario y un punto indica días con eventos */
const DAY_NAMES = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function WeekStrip({ selected, onSelect, marked = [], className }) {
  const sel = selected instanceof Date ? selected : new Date();
  const start = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - sel.getDay());
  const days = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const marks = new Set(marked);
  const shift = (n) => onSelect && onSelect(new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() + n));
  const title = `${MONTHS[sel.getMonth()].charAt(0).toUpperCase()}${MONTHS[sel.getMonth()].slice(1)} ${sel.getFullYear()}`;
  return (
    <section className={cx('glass p-4 sm:p-5', className)} aria-label="Semana">
      <div className="flex items-center gap-3 mb-3">
        <ClayIcon name="calendar" size="sm" />
        <h2 className="flex-1 font-display text-lg font-semibold">{title}</h2>
        <RoundButton size="sm" label="Semana anterior" onClick={() => shift(-7)}><Chevron dir="left" /></RoundButton>
        <RoundButton size="sm" label="Semana siguiente" onClick={() => shift(7)}><Chevron dir="right" /></RoundButton>
      </div>
      <div className="grid grid-cols-7 gap-1" role="group" aria-label="Días">
        {days.map((d) => {
          const on = ymd(d) === ymd(sel);
          const label = `${DAY_NAMES[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}${marks.has(ymd(d)) ? ', con eventos' : ''}`;
          return (
            <button key={ymd(d)} type="button" aria-pressed={on} aria-label={label} onClick={() => onSelect && onSelect(d)}
              className={cx('grid justify-items-center gap-1.5 pt-2 pb-1.5 rounded-full font-display transition-colors', on && 'shadow-cloud-sm')}
              style={on ? { backgroundImage: 'var(--grad-glow)', backgroundColor: 'var(--color-primary)' } : undefined}>
              <small className={cx('text-xs', on ? 'text-white' : 'text-on-surface-variant')}>{DAY_NAMES[d.getDay()]}</small>
              <b className={cx('w-10 h-10 rounded-full grid place-items-center bg-white text-[15px] font-semibold shadow-cloud-sm', on && 'text-primary')}>{String(d.getDate()).padStart(2, '0')}</b>
              <i className={cx('w-1.5 h-1.5 rounded-full', marks.has(ymd(d)) ? (on ? 'bg-white' : 'bg-secondary') : 'bg-transparent')} aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Chevron({ dir }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
    </svg>
  );
}

/* Dial de semanas: arco desde la semana 1 hasta la actual; el contenido central va como children */
export function WeekDial({ current, total = 40, size = 300, unit = 'Semana', children, className }) {
  const gid = useId().replace(/:/g, '');
  const cur = Math.max(0, Math.min(total, current));
  const c = size / 2;
  const R = size / 2 - 34;
  const ang = (i) => ((-90 + (i / total) * 360) * Math.PI) / 180;
  const pt = (i, rad) => [c + rad * Math.cos(ang(i)), c + rad * Math.sin(ang(i))];
  const [x1, y1] = pt(0, R);
  const [x2, y2] = pt(Math.min(cur, total - 0.001), R);
  const large = cur / total > 0.5 ? 1 : 0;
  const ticks = [];
  for (let i = 1; i <= total; i += 1) {
    if (total === 40 && i % 5 !== 0 && i !== 1 && i !== cur) continue;
    const [tx, ty] = pt(i - 0.5, R + 22);
    ticks.push(
      <text key={i} x={tx.toFixed(1)} y={(ty + 4).toFixed(1)} textAnchor="middle" fontSize="12" className="font-display"
        fill={i === cur ? 'var(--color-primary)' : 'var(--color-on-surface-variant)'} fontWeight={i === cur ? 700 : 500}>{i}</text>,
    );
  }
  const [hx, hy] = pt(cur, R);
  const inner = R - 38;
  return (
    <div className={cx('relative mx-auto', className)} style={{ width: '100%', maxWidth: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-auto" role="img" aria-label={`${unit} ${cur} de ${total}`}>
        <defs>
          <linearGradient id={`arc${gid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-inverse-primary)" />
            <stop offset="1" stopColor="var(--color-primary)" />
          </linearGradient>
        </defs>
        <circle cx={c} cy={c} r={R} fill="none" stroke="rgba(255,255,255,.8)" strokeWidth="34" />
        {cur > 0 && <path d={`M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`} fill="none" stroke={`url(#arc${gid})`} strokeWidth="34" strokeLinecap="round" />}
        <circle cx={c} cy={c} r={inner} fill="var(--color-primary-container)" opacity=".55" />
        {cur > 0 && <><circle cx={hx.toFixed(1)} cy={hy.toFixed(1)} r="19" fill="#fff" stroke="var(--color-inverse-primary)" strokeWidth="3" /><circle cx={hx.toFixed(1)} cy={hy.toFixed(1)} r="7" fill="var(--color-primary)" /></>}
        {ticks}
      </svg>
      <div className="absolute inset-0 grid place-items-center pointer-events-none">
        <div className="grid justify-items-center text-center pointer-events-auto" style={{ width: `${(inner * 2 * 100) / size}%` }}>{children}</div>
      </div>
    </div>
  );
}

/* Hoja inferior (móvil) / diálogo centrado (escritorio), con cierre por Escape y foco atrapado */
export function Sheet({ open, onClose, title, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    const el = ref.current;
    const focusables = () => [...el.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')];
    (focusables()[0] || el).focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
      if (e.key !== 'Tab') return;
      const f = focusables();
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; if (prev && prev.focus) prev.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[rgba(31,26,46,.35)]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} tabIndex={-1}
        className="w-full md:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-[30px] md:rounded-[30px] p-5 pb-8 shadow-float outline-none"
        style={{ background: 'var(--glass-strong)' }}>
        <div className="mx-auto mb-3 w-11 h-1.5 rounded-full bg-outline-variant md:hidden" aria-hidden="true" />
        {title && <h2 id={titleId} className="font-display text-xl font-semibold mb-3">{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  );
}
