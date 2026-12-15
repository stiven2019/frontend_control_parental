import { useEffect, useMemo, useState } from 'react';
import { localDay } from '../utils/dates';
import AppLayout from '../components/AppLayout';
import { LoadingState, ErrorState, EmptyState } from '../components/States';
import { api } from '../api/client';
import { ClayIcon } from '../components/ui';

const STATUS_LABELS = {
  vencido: 'Evento pasado · sin respuesta',
  descartado: 'Evento pasado · alarma quitada',
  completado: 'Completado',
  pasado: 'Evento pasado',
};

function EventCard({ ev, showDate }) {
  const past = ev.status && ev.status !== 'pendiente';
  return (
    <div className={`card !p-4 flex items-center gap-4 ${past ? 'opacity-60' : ''}`}>
      <ClayIcon name={ev.icon || 'bell'} tone={past ? 'lila' : 'rosa'} />
      <div className="flex-1 min-w-0">
        <p className={`font-body text-sm font-semibold ${ev.status === 'completado' ? 'line-through' : ''}`}>{ev.title}</p>
        {ev.subtitle && <p className="font-body text-xs text-on-surface-variant">{ev.subtitle}</p>}
        <p className="font-body text-xs text-on-surface-variant mt-0.5">
          {CATEGORY_LABELS[ev.type] || 'Evento'}{ev.time ? ` · ${String(ev.time).slice(0, 5)}` : ''}
          {past && STATUS_LABELS[ev.status] ? ` · ${STATUS_LABELS[ev.status]}` : ''}
        </p>
      </div>
      {showDate && (
        <span className="shrink-0 px-3 py-1.5 rounded-full bg-primary-container text-on-primary-container font-body text-xs font-semibold">
          {localDay(ev.date).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}
        </span>
      )}
    </div>
  );
}

const CATEGORY_LABELS = {
  vacuna_bebe: 'Vacuna del bebé',
  control_pediatrico: 'Control pediátrico',
  cuidado_bebe: 'Cuidado del bebé',
  vitamina_bebe: 'Vitamina del bebé',
  control_medico: 'Control prenatal / pediátrico',
  medicamento: 'Medicamento',
  vitamina: 'Vitamina',
  ecografia: 'Ecografía',
  examen: 'Examen',
  cita: 'Cita médica',
  preparacion_parto: 'Preparación para el parto',
  evento_importante: 'Evento importante',
  otro: 'Recordatorio',
};


function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export default function CalendarPage() {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const { events } = await api.getCalendarEvents();
      setEvents(events);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const eventsByDay = useMemo(() => {
    const map = {};
    (events || []).forEach((ev) => {
      const key = ev.date;
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    });
    return map;
  }, [events]);

  const upcoming = (events || []).filter((e) => e.status === 'pendiente').slice(0, 8);
  const past = (events || []).filter((e) => e.status && e.status !== 'pendiente').sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 8);

  if (loading) return <AppLayout><LoadingState label="Cargando tu calendario..." /></AppLayout>;
  if (error) return <AppLayout><ErrorState message={error} onRetry={load} /></AppLayout>;

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // lunes=0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startOffset; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

  const monthLabel = cursor.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  const selectedEvents = selectedDay ? eventsByDay[selectedDay] || [] : [];

  return (
    <AppLayout>
      <header className="mb-6 flex items-center justify-between">
        <h1 className="page-title">Mi calendario</h1>
      </header>

      <section className="card mb-6">
        <div className="flex items-center justify-between mb-4">
          <button type="button" onClick={() => setCursor(new Date(year, month - 1, 1))} className="round-btn round-btn-sm" aria-label="Mes anterior"><Chevron dir="left" /></button>
          <h2 className="font-display text-lg font-semibold capitalize" aria-live="polite">{monthLabel}</h2>
          <button type="button" onClick={() => setCursor(new Date(year, month + 1, 1))} className="round-btn round-btn-sm" aria-label="Mes siguiente"><Chevron dir="right" /></button>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-2">
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
            <div key={d} className="text-center text-xs font-semibold text-on-surface-variant" aria-hidden="true">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <div key={i} />;
            const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const dayEvents = eventsByDay[key] || [];
            const isSelected = selectedDay === key;
            return (
              <button
                key={i}
                type="button"
                onClick={() => setSelectedDay(isSelected ? null : key)}
                aria-pressed={isSelected}
                aria-label={`${d} de ${monthLabel}${dayEvents.length ? `, ${dayEvents.length} evento${dayEvents.length === 1 ? '' : 's'}` : ''}`}
                className={`aspect-square min-h-10 rounded-full flex flex-col items-center justify-center text-sm font-display font-semibold relative transition-colors ${
                  isSelected ? 'grad-primary shadow-cloud-sm' : 'hover:bg-white/80'
                }`}
              >
                {d}
                {dayEvents.length > 0 && (
                  <span className={`absolute bottom-1 w-1.5 h-1.5 rounded-full ${
                    isSelected ? 'bg-white' : dayEvents.some((e) => e.status === 'pendiente') ? 'bg-primary' : 'bg-outline'
                  }`} />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {selectedDay ? (
        <section>
          <h3 className="font-display text-lg font-semibold mb-3">
            Eventos del {new Date(`${selectedDay}T00:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}
          </h3>
          {selectedEvents.length === 0 ? (
            <EmptyState icon="calendar" title="Sin eventos este día" description="No tienes eventos programados." />
          ) : (
            <div className="flex flex-col gap-3">
              {selectedEvents.map((ev) => (
                <EventCard key={ev.id} ev={ev} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section>
          <h3 className="font-display text-lg font-semibold mb-3">Próximos eventos</h3>
          <div className="flex flex-col gap-3">
            {upcoming.length === 0 && <p className="font-body text-sm text-on-surface-variant">No tienes eventos próximos.</p>}
            {upcoming.map((ev) => (
              <EventCard key={ev.id} ev={ev} showDate />
            ))}
          </div>
          {past.length > 0 && (
            <>
              <h3 className="font-display text-lg font-semibold mt-6 mb-3 text-on-surface-variant">Eventos pasados</h3>
              <div className="flex flex-col gap-3">
                {past.map((ev) => (
                  <EventCard key={ev.id} ev={ev} showDate />
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </AppLayout>
  );
}

function Chevron({ dir }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
    </svg>
  );
}
