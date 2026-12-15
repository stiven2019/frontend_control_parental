import { useEffect, useState } from 'react';
import { formatDay } from '../utils/dates';
import { babyDate, hasBabyReading, hasMomReading, momDate, weekOn } from '../utils/controls';
import ControlForm from '../components/ControlForm';
import { useSearchParams, Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import { LoadingState, EmptyState } from '../components/States';
import { api } from '../api/client';
import { useAlarm } from '../context/AlarmContext';
import { evaluateMaternalHealth, evaluateFetalHealth } from '../utils/healthEvaluations';
import MaternalHealthModal from '../components/MaternalHealthModal';
import FetalHealthModal from '../components/FetalHealthModal';
import ModuleIcon from '../components/ModuleIcons';
import { PageHeader, Fab } from '../components/PageParts';

export default function MedicalControls() {
  const { refreshAlarms } = useAlarm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState('todos'); // 'todos' | 'mama' | 'bebe'

  const [items, setItems] = useState([]);
  const [dashboardData, setDashboardData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null); // { control, open }
  const [notice, setNotice] = useState('');

  // Modales de Evaluación
  const [maternalModalOpen, setMaternalModalOpen] = useState(false);
  const [activeMaternalAssessment, setActiveMaternalAssessment] = useState(null);

  const [fetalModalOpen, setFetalModalOpen] = useState(false);
  const [activeFetalAssessment, setActiveFetalAssessment] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [controlsRes, dashRes] = await Promise.allSettled([
        api.listControls(),
        api.getDashboard(),
      ]);

      if (dashRes.status === 'fulfilled') {
        setDashboardData(dashRes.value);
      }

      if (controlsRes.status === 'fulfilled') {
        setItems(controlsRes.value?.items || []);
        refreshAlarms();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeForm = () => { setShowForm(false); setEditing(null); };
  // open: lectura que se quiere agregar ({ mom } o { baby })
  const startEdit = (control, open = {}) => { setNotice(''); setEditing({ control, open }); setShowForm(true); };

  const handleSaved = async ({ edited, maternal, fetal }) => {
    closeForm();
    setNotice(edited ? 'Cambios guardados.' : 'Control guardado.');
    if (maternal?.indicators?.length) { setActiveMaternalAssessment(maternal); setMaternalModalOpen(true); }
    else if (fetal) { setActiveFetalAssessment(fetal); setFetalModalOpen(true); }
    await load();
  };

  const remove = async (id) => {
    if (!window.confirm('¿Deseas eliminar este control?')) return;
    try {
      await api.deleteControl(id);
      await load();
    } catch (err) {
      alert(err.message || 'Error al eliminar');
    }
  };

  const lmp = dashboardData?.pregnancy?.lastMenstrualPeriod;
  const maternalOf = (c) => (hasMomReading(c)
    ? c.maternalAssessment || evaluateMaternalHealth({ ...c, gestationalWeek: weekOn(c, momDate(c), lmp) }, { week: dashboardData?.status?.week })
    : null);
  const fetalOf = (c) => (hasBabyReading(c)
    ? c.fetalAssessment || evaluateFetalHealth({ ...c, gestationalWeek: weekOn(c, babyDate(c), lmp) }, {
      week: dashboardData?.status?.week,
      probableDeliveryDate: dashboardData?.pregnancy?.probableDeliveryDate,
    })
    : null);

  const openMaternalAssessment = (control) => {
    setActiveMaternalAssessment(maternalOf(control));
    setMaternalModalOpen(true);
  };

  const openFetalAssessment = (control) => {
    setActiveFetalAssessment(fetalOf(control));
    setFetalModalOpen(true);
  };

  if (loading) return <AppLayout><LoadingState label="Cargando controles médicos..." /></AppLayout>;

  // Filtrado de controles
  const filteredItems = items.filter((c) => {
    if (filter === 'mama') return hasMomReading(c);
    if (filter === 'bebe') return hasBabyReading(c);
    return true; // 'todos'
  });

  const todayStart = new Date(new Date().toDateString()).getTime();
  const nextAppt = items
    .filter((c) => c.nextAppointment && new Date(`${String(c.nextAppointment).split('T')[0]}T00:00:00`).getTime() >= todayStart)
    .sort((x, y) => String(x.nextAppointment).localeCompare(String(y.nextAppointment)))[0];

  return (
    <AppLayout>
      <PageHeader
        title="Control médico"
        subtitle="Tus citas y el historial de mamá y bebé."
      />
      <Fab open={showForm} onClick={() => { setNotice(''); if (showForm) closeForm(); else setShowForm(true); }} label="Agregar control" />

      {nextAppt && (() => {
        const rawNext = String(nextAppt.nextAppointment).split('T')[0];
        const nextDate = new Date(`${rawNext}T00:00:00`);
        const daysLeft = Math.max(0, Math.round((nextDate.getTime() - new Date(new Date().toDateString()).getTime()) / 86400000));
        return (
          <section className="glass p-5 sm:p-6 mb-5 text-on-surface" aria-label="Próxima cita">
            <p className="font-body text-sm font-semibold text-on-surface-variant">Próxima cita</p>
            <p className="font-display text-2xl font-semibold leading-tight mt-1.5 text-on-surface first-letter:">
              {nextDate.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            {(nextAppt.doctorName || nextAppt.place) && (
              <p className="font-body text-sm font-semibold mt-1.5">
                {[nextAppt.doctorName ? `Dr(a). ${nextAppt.doctorName}` : null, nextAppt.place].filter(Boolean).join(' · ')}
              </p>
            )}
            <div className="flex gap-2 mt-3.5 flex-wrap">
              {nextAppt.gestationalWeek && nextAppt.date && (() => {
                const weeksAhead = Math.max(0, Math.round((nextDate.getTime() - new Date(`${String(nextAppt.date).split('T')[0]}T00:00:00`).getTime()) / (7 * 86400000)));
                return (
                  <span className="px-3.5 py-2 rounded-full bg-primary-container text-on-primary-container text-xs font-semibold">
                    Semana {Number(nextAppt.gestationalWeek) + weeksAhead}
                  </span>
                );
              })()}
              <span className="px-3.5 py-2 rounded-full bg-primary-container text-on-primary-container text-xs font-semibold">
                {daysLeft === 0 ? 'Es hoy' : daysLeft === 1 ? 'Falta 1 día' : `Faltan ${daysLeft} días`}
              </span>
            </div>
          </section>
        );
      })()}

      {error && <p className="text-error text-sm font-body mb-4" role="alert">{error}</p>}

      {notice && <p role="status" className="mb-4 p-3.5 rounded-[22px] bg-secondary-container text-on-secondary-container text-sm font-semibold">{notice}</p>}

      {showForm && (
        <ControlForm
          key={editing ? `${editing.control.id}-${Object.keys(editing.open).join()}` : 'nuevo'}
          control={editing?.control || null}
          open={editing ? editing.open : { mom: true, baby: true }}
          pregnancy={dashboardData?.pregnancy}
          week={dashboardData?.status?.week}
          onSaved={handleSaved}
          onCancel={closeForm}
        />
      )}

      {/* FILTROS EN CHIPS */}
      {items.length > 0 && (
        <div className="fv-strip flex items-center gap-2 mb-4 overflow-x-auto py-1 -mx-1 px-1" role="group" aria-label="Filtrar controles">
          {[
            { id: 'todos', label: `Todos (${items.length})` },
            { id: 'mama', label: 'Salud de mamá' },
            { id: 'bebe', label: 'Datos del bebé' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`inline-flex items-center min-h-10 px-4 rounded-full text-sm font-semibold font-body whitespace-nowrap transition-colors ${
                filter === f.id ? 'grad-primary shadow-cloud-sm' : 'bg-white/80 border border-white text-on-surface'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <h2 className="section-title mb-3">Historial de controles</h2>
      )}

      {/* ESTADO VACÍO */}
      {items.length === 0 && !showForm && (
        <EmptyState
          icon=""
          title="Aún no tienes controles registrados"
          description="Registra tu control prenatal para llevar el historial médico de mamá y ver cómo viene creciendo tu bebé."
          action={
            <button className="btn-primary max-w-[220px]" onClick={() => setShowForm(true)}>
              + Agregar control
            </button>
          }
        />
      )}

      {/* LISTA UNIFICADA DE CONTROLES */}
      <div className="flex flex-col gap-3">
        {filteredItems.map((c) => {
          const hasMomData = hasMomReading(c);
          const hasBabyData = hasBabyReading(c);
          const maternalAssessment = maternalOf(c);
          const fetalAssessment = fetalOf(c);

          // Formateo seguro de fecha
          let dateStr = c.date;
          try {
            const rawDate = typeof c.date === 'string' && c.date.includes('T') ? c.date.split('T')[0] : c.date;
            dateStr = new Date(`${rawDate}T00:00:00`).toLocaleDateString('es-CO', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            });
          } catch (_) {
            dateStr = c.date;
          }

          return (
            <div key={c.id} className="glass p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3 mb-1">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-semibold text-base text-on-surface">
                      Control prenatal {c.gestationalWeek ? `· Sem ${c.gestationalWeek}` : ''}
                    </span>
                    {maternalAssessment?.indicators?.length > 0 && (
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${maternalAssessment.badgeColor}`}>
                        {maternalAssessment.level === 'optimo' ? 'Mamá óptima' : maternalAssessment.level === 'atencion' ? 'Mamá: monitoreo' : 'Mamá: alerta'}
                      </span>
                    )}
                    {fetalAssessment && (
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${fetalAssessment.statusBadge}`}>
                        {fetalAssessment.level === 'optimo' ? 'Bebé saludable' : 'Bebé: seguimiento'}
                      </span>
                    )}
                  </div>
                  <p className="font-body text-xs text-on-surface-variant mt-0.5">
                    {dateStr}
                    {c.doctorName ? ` · Dr(a). ${c.doctorName}` : ''}
                    {c.place ? ` · ${c.place}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end shrink-0 text-sm font-semibold">
                  <button type="button" onClick={() => startEdit(c)} aria-label={`Editar control del ${dateStr}`} className="min-h-10 px-3 rounded-full text-primary hover:bg-white/80">Editar</button>
                  <button type="button" onClick={() => remove(c.id)} aria-label={`Eliminar control del ${dateStr}`} className="min-h-10 px-3 rounded-full text-on-surface-variant hover:text-error hover:bg-white/80">Eliminar</button>
                </div>
              </div>

              {(hasMomData || hasBabyData) && (
                <p className="text-sm text-on-surface-variant flex flex-wrap gap-x-4">
                  {hasMomData && <span>Mamá: {formatDay(momDate(c))}</span>}
                  {hasBabyData && <span>Bebé: {formatDay(babyDate(c))}</span>}
                </p>
              )}

              {/* CHIPS DE MÉTRICAS */}
              <div className="flex flex-wrap gap-2 my-3">
                {/* Métricas de Mamá */}
                {c.bloodPressure && (
                  <span className="pill-chip bg-tertiary-container text-on-tertiary-container font-bold">
                    PA {c.bloodPressure}
                  </span>
                )}
                {c.heartRate && (
                  <span className="pill-chip bg-tertiary-container text-on-tertiary-container font-semibold">
                    FC {c.heartRate} lpm
                  </span>
                )}
                {c.weightKg && (
                  <span className="pill-chip bg-tertiary-container text-on-tertiary-container font-semibold">
                    Peso {c.weightKg} kg
                  </span>
                )}
                {c.uterineHeightCm && (
                  <span className="pill-chip bg-tertiary-container text-on-tertiary-container font-semibold">
                    AU {c.uterineHeightCm} cm
                  </span>
                )}

                {/* Métricas del Bebé */}
                {c.fetalHeartRate && (
                  <span className="pill-chip bg-primary-container text-on-primary-container font-bold">
                    FCF bebé: {c.fetalHeartRate} lpm
                  </span>
                )}
                {c.fetalWeightG && (
                  <span className="pill-chip bg-secondary-container text-on-secondary-container font-bold">
                    Peso bebé: {c.fetalWeightG} g {fetalAssessment?.percentile ? `(P${fetalAssessment.percentile})` : ''}
                  </span>
                )}
                {c.fetalLengthCm && (
                  <span className="pill-chip bg-surface-container text-on-surface-variant">
                    Talla {c.fetalLengthCm} cm
                  </span>
                )}
              </div>

              {c.observations && (
                <p className="text-sm text-on-surface-variant bg-white/60 p-3 rounded-[18px] border border-white mb-3 leading-relaxed">
                  {c.observations}
                </p>
              )}

              {/* BOTONES PRESENTABLES Y CONTENIDOS DENTRO DEL CARD */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-outline-variant/50 mt-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {!hasMomData && <button type="button" onClick={() => startEdit(c, { mom: true })} className="min-h-10 px-4 rounded-full text-sm font-semibold border border-primary text-primary hover:bg-white/80">Agregar lectura de mamá</button>}
                  {!hasBabyData && <button type="button" onClick={() => startEdit(c, { baby: true })} className="min-h-10 px-4 rounded-full text-sm font-semibold border border-primary text-primary hover:bg-white/80">Agregar lectura del bebé</button>}
                  {hasMomData && maternalAssessment.indicators?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openMaternalAssessment(c)}
                      className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full text-sm font-semibold bg-primary-container text-on-primary-container hover:opacity-90 transition-opacity"
                    >
                      <ModuleIcon name="heart" className="w-4 h-4" />
                      <span>Salud de mamá</span>
                    </button>
                  )}
                  {hasBabyData && (
                    <button
                      type="button"
                      onClick={() => openFetalAssessment(c)}
                      className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full text-sm font-semibold bg-secondary-container text-on-secondary-container hover:opacity-90 transition-opacity"
                    >
                      <ModuleIcon name="baby" className="w-4 h-4" />
                      <span>Pronóstico fetal</span>
                    </button>
                  )}
                </div>

                {fetalAssessment?.birthWeightPredictionG > 0 && (
                  <span className="text-xs font-medium text-on-surface-variant bg-surface-container/50 px-3 py-1 rounded-full border border-surface-container/60">
                    A término: <strong className="text-primary font-bold">~{(fetalAssessment.birthWeightPredictionG / 1000).toFixed(2)} kg</strong>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* MODALES DE RESULTADOS */}
      <MaternalHealthModal
        isOpen={maternalModalOpen}
        onClose={() => setMaternalModalOpen(false)}
        assessment={activeMaternalAssessment}
      />

      <FetalHealthModal
        isOpen={fetalModalOpen}
        onClose={() => setFetalModalOpen(false)}
        assessment={activeFetalAssessment}
      />
    </AppLayout>
  );
}
