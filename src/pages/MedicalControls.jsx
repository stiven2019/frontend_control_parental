import { useEffect, useState } from 'react';
import { todayStr } from '../utils/dates';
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

const EMPTY_FORM = {
  date: todayStr(),
  time: '',
  doctorName: '',
  specialty: 'Obstetricia',
  place: '',
  reason: 'Control prenatal mensual',
  // Métricas de Mamá
  weightKg: '',
  bloodPressure: '',
  heartRate: '',
  uterineHeightCm: '',
  // Métricas del Bebé
  gestationalWeek: '',
  fetalHeartRate: '',
  fetalWeightG: '',
  fetalLengthCm: '',
  amnioticFluid: 'normal',
  fetalMovements: 'activo',
  fetalPresentation: 'cefalica',
  // Notas
  observations: '',
  recommendations: '',
  nextAppointment: '',
  controlType: 'mixto',
};

export default function MedicalControls() {
  const { refreshAlarms } = useAlarm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState('todos'); // 'todos' | 'mama' | 'bebe'

  const [items, setItems] = useState([]);
  const [dashboardData, setDashboardData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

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
        if (dashRes.value?.status?.week) {
          setForm((f) => ({ ...f, gestationalWeek: f.gestationalWeek || dashRes.value.status.week }));
        }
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

  const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const week = form.gestationalWeek || dashboardData?.status?.week || null;
      const cleanPayload = {
        ...form,
        weightKg: form.weightKg ? Number(form.weightKg) : null,
        heartRate: form.heartRate ? Number(form.heartRate) : null,
        uterineHeightCm: form.uterineHeightCm ? Number(form.uterineHeightCm) : null,
        gestationalWeek: week ? Number(week) : null,
        fetalHeartRate: form.fetalHeartRate ? Number(form.fetalHeartRate) : null,
        fetalWeightG: form.fetalWeightG ? Number(form.fetalWeightG) : null,
        fetalLengthCm: form.fetalLengthCm ? Number(form.fetalLengthCm) : null,
        nextAppointment: form.nextAppointment || null,
        time: form.time || null,
      };

      // Evaluar salud de Mamá
      const maternalAssessment = evaluateMaternalHealth(cleanPayload, { week });
      cleanPayload.maternalAssessment = maternalAssessment;

      // Evaluar salud y percentil del Bebé si se ingresaron datos fetales
      let fetalAssessment = null;
      if (cleanPayload.fetalHeartRate || cleanPayload.fetalWeightG) {
        fetalAssessment = evaluateFetalHealth(cleanPayload, {
          week: week || 28,
          probableDeliveryDate: dashboardData?.pregnancy?.probableDeliveryDate,
        });
        cleanPayload.fetalAssessment = fetalAssessment;
      }

      await api.createControl(cleanPayload);

      // Mostrar diagnóstico de salud materna de inmediato
      setActiveMaternalAssessment(maternalAssessment);
      if (fetalAssessment) {
        setActiveFetalAssessment(fetalAssessment);
      }
      setMaternalModalOpen(true);

      setForm({
        ...EMPTY_FORM,
        gestationalWeek: dashboardData?.status?.week || '',
      });
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err.message || 'Error al guardar el control médico.');
    } finally {
      setSaving(false);
    }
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

  const openMaternalAssessment = (control) => {
    const assessment = control.maternalAssessment || evaluateMaternalHealth(control, {
      week: control.gestationalWeek || dashboardData?.status?.week,
    });
    setActiveMaternalAssessment(assessment);
    setMaternalModalOpen(true);
  };

  const openFetalAssessment = (control) => {
    const assessment = control.fetalAssessment || evaluateFetalHealth(control, {
      week: control.gestationalWeek || dashboardData?.status?.week,
      probableDeliveryDate: dashboardData?.pregnancy?.probableDeliveryDate,
    });
    setActiveFetalAssessment(assessment);
    setFetalModalOpen(true);
  };

  if (loading) return <AppLayout><LoadingState label="Cargando controles médicos..." /></AppLayout>;

  // Filtrado de controles
  const filteredItems = items.filter((c) => {
    if (filter === 'mama') return c.bloodPressure || c.weightKg || c.uterineHeightCm;
    if (filter === 'bebe') return c.fetalHeartRate || c.fetalWeightG || c.controlType === 'bebe';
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
      <Fab open={showForm} onClick={() => setShowForm((v) => !v)} label="Agregar control" />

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

      {/* FORMULARIO INTEGRAL DE CONTROL */}
      {showForm && (
        <form onSubmit={handleSubmit} className="card mb-6 flex flex-col gap-4 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-outline-variant/50">
            <h3 className="font-display text-lg font-semibold text-on-surface flex items-center gap-2">
              <ModuleIcon name="steth" className="w-5 h-5 text-primary" /> Nuevo control prenatal
            </h3>
            <span className="text-xs font-semibold text-primary bg-primary-container/30 px-2.5 py-1 rounded-full">
              Evaluación de Mamá y Bebé
            </span>
          </div>

          {/* DATOS DE LA CONSULTA */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="ctl-fecha-del-control" className="field-label">Fecha del control</label>
              <input id="ctl-fecha-del-control" type="date" required className="input-field" value={form.date} onChange={setField('date')} />
            </div>
            <div>
              <label htmlFor="ctl-hora-opcional" className="field-label">Hora (opcional)</label>
              <input id="ctl-hora-opcional" type="time" className="input-field" value={form.time} onChange={setField('time')} />
            </div>
            <div>
              <label htmlFor="ctl-semana-de-gestacion" className="field-label">Semana de gestación</label>
              <input id="ctl-semana-de-gestacion"
                type="number"
                min="1"
                max="43"
                placeholder="Ej. 26"
                className="input-field"
                value={form.gestationalWeek}
                onChange={setField('gestationalWeek')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ctl-medico" className="field-label">Médico</label>
              <input id="ctl-medico" className="input-field" placeholder="Dr(a). Nombre" value={form.doctorName} onChange={setField('doctorName')} />
            </div>
            <div>
              <label htmlFor="ctl-lugar-ips" className="field-label">Lugar / IPS</label>
              <input id="ctl-lugar-ips" className="input-field" placeholder="Clínica o consultorio" value={form.place} onChange={setField('place')} />
            </div>
          </div>

          <div>
            <label htmlFor="ctl-motivo-de-consulta" className="field-label">Motivo de consulta</label>
            <input id="ctl-motivo-de-consulta" className="input-field" placeholder="Control prenatal mensual / Ecografía" value={form.reason} onChange={setField('reason')} />
          </div>

          {/* SECCIÓN 1: SALUD DE MAMÁ */}
          <div className="p-4 bg-white/60 rounded-[22px] border border-white space-y-3">
            <span className="text-sm font-semibold text-on-surface flex items-center gap-1.5">
              <ModuleIcon name="heart" className="w-4 h-4" /> Valores y Signos de la Mamá
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="field-label flex items-center justify-between">
                  <span>Presión arterial</span>
                  <span className="text-xs text-primary">Ej: 120/80</span>
                </label>
                <input
                  className="input-field font-semibold"
                  placeholder="120/80"
                  value={form.bloodPressure}
                  onChange={setField('bloodPressure')}
                />
              </div>

              <div>
                <label className="field-label flex items-center justify-between">
                  <span>FC Mamá (lpm)</span>
                  <span className="text-xs text-secondary">60 - 95</span>
                </label>
                <input
                  type="number"
                  min="40"
                  max="180"
                  placeholder="78"
                  className="input-field"
                  value={form.heartRate}
                  onChange={setField('heartRate')}
                />
              </div>

              <div>
                <label className="field-label flex items-center justify-between">
                  <span>Peso (kg)</span>
                  <span className="text-xs text-tertiary">Ponderal</span>
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="30"
                  max="200"
                  placeholder="62.5"
                  className="input-field"
                  value={form.weightKg}
                  onChange={setField('weightKg')}
                />
              </div>
            </div>

            <div>
              <label className="field-label flex items-center justify-between">
                <span>Altura uterina (cm)</span>
                <span className="text-xs text-on-surface-variant">Regla de McDonald</span>
              </label>
              <input
                type="number"
                step="0.1"
                min="10"
                max="50"
                placeholder="26.0"
                className="input-field"
                value={form.uterineHeightCm}
                onChange={setField('uterineHeightCm')}
              />
            </div>
          </div>

          {/* SECCIÓN 2: VALORES DEL BEBÉ EN GESTACIÓN */}
          <div className="p-4 bg-primary-container/40 rounded-[22px] border border-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-sm font-semibold text-on-primary-container flex items-center gap-1.5">
                <ModuleIcon name="heart" className="w-4 h-4" /> Valores del Bebé en Gestación (Ecografía y FCF)
              </span>
              <span className="text-xs text-primary font-semibold">Predicción Fetal</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="field-label flex items-center justify-between">
                  <span>FCF (Latidos del bebé)</span>
                  <span className="text-xs text-rose-600 font-semibold">120-160 lpm</span>
                </label>
                <input
                  type="number"
                  min="60"
                  max="220"
                  placeholder="Ej. 142"
                  className="input-field font-semibold text-rose-700"
                  value={form.fetalHeartRate}
                  onChange={setField('fetalHeartRate')}
                />
              </div>

              <div>
                <label className="field-label flex items-center justify-between">
                  <span>Peso fetal estimado (g)</span>
                  <span className="text-xs text-secondary">Ecografía</span>
                </label>
                <input
                  type="number"
                  min="10"
                  max="6000"
                  placeholder="Ej. 760"
                  className="input-field font-semibold text-secondary"
                  value={form.fetalWeightG}
                  onChange={setField('fetalWeightG')}
                />
              </div>

              <div>
                <label className="field-label flex items-center justify-between">
                  <span>Longitud fetal (cm)</span>
                  <span className="text-xs text-tertiary">Cabeza a talón</span>
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="5"
                  max="60"
                  placeholder="Ej. 35.5"
                  className="input-field"
                  value={form.fetalLengthCm}
                  onChange={setField('fetalLengthCm')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="ctl-liquido-amniotico-ila" className="field-label">Líquido Amniótico (ILA)</label>
                <select id="ctl-liquido-amniotico-ila" className="input-field" value={form.amnioticFluid} onChange={setField('amnioticFluid')}>
                  <option value="normal">Adecuado / Normal </option>
                  <option value="bajo">Disminuido (Oligohidramnios) </option>
                  <option value="aumentado">Aumentado (Polihidramnios) </option>
                </select>
              </div>

              <div>
                <label htmlFor="ctl-movimientos-fetales" className="field-label">Movimientos Fetales</label>
                <select id="ctl-movimientos-fetales" className="input-field" value={form.fetalMovements} onChange={setField('fetalMovements')}>
                  <option value="activo">Activo y vigoroso </option>
                  <option value="normal">Normal y constante</option>
                  <option value="disminuido">Disminuido </option>
                </select>
              </div>

              <div>
                <label htmlFor="ctl-presentacion-fetal" className="field-label">Presentación Fetal</label>
                <select id="ctl-presentacion-fetal" className="input-field" value={form.fetalPresentation} onChange={setField('fetalPresentation')}>
                  <option value="cefalica">Cefálica (Cabeza abajo) </option>
                  <option value="podalica">Podálica / De nalgas</option>
                  <option value="transversa">Transversa (Atravesado)</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="ctl-observaciones-y-hallazgos" className="field-label">Observaciones y hallazgos</label>
            <textarea id="ctl-observaciones-y-hallazgos" className="input-field" rows={2} placeholder="Comentarios del control..." value={form.observations} onChange={setField('observations')} />
          </div>

          <div>
            <label htmlFor="ctl-recomendaciones-del-medico" className="field-label">Recomendaciones del médico</label>
            <textarea id="ctl-recomendaciones-del-medico" className="input-field" rows={2} placeholder="Indicaciones médicas..." value={form.recommendations} onChange={setField('recommendations')} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ctl-proxima-cita-prenatal" className="field-label">Próxima cita prenatal</label>
              <input id="ctl-proxima-cita-prenatal" type="date" className="input-field" value={form.nextAppointment} onChange={setField('nextAppointment')} />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving}
                className="btn-primary w-full !py-3 font-semibold flex items-center justify-center gap-2 shadow-cloud"
              >
                <span>{saving ? 'Guardando y evaluando...' : 'Guardar control y ver salud '}</span>
              </button>
            </div>
          </div>
        </form>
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
          const hasMomData = c.bloodPressure || c.weightKg || c.uterineHeightCm || c.heartRate;
          const hasBabyData = c.fetalHeartRate || c.fetalWeightG || c.fetalAssessment;

          const maternalAssessment = c.maternalAssessment || (hasMomData ? evaluateMaternalHealth(c, {
            week: c.gestationalWeek || dashboardData?.status?.week,
          }) : null);

          const fetalAssessment = c.fetalAssessment || (hasBabyData ? evaluateFetalHealth(c, {
            week: c.gestationalWeek || dashboardData?.status?.week,
            probableDeliveryDate: dashboardData?.pregnancy?.probableDeliveryDate,
          }) : null);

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
                    {maternalAssessment && (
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
                <button
                  type="button"
                  onClick={() => remove(c.id)}
                  className="min-h-10 px-3 rounded-full text-on-surface-variant hover:text-error hover:bg-white/80 text-sm font-semibold transition-colors shrink-0"
                  title="Eliminar control"
                  aria-label="Eliminar control"
                >
                  Eliminar
                </button>
              </div>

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
                    Peso bebé: {c.fetalWeightG} g {fetalAssessment ? `(P${fetalAssessment.percentile})` : ''}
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
                  {hasMomData && (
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

                {fetalAssessment && (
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
