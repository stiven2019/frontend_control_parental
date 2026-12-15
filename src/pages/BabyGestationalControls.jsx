import { useEffect, useState } from 'react';
import { babyDate, hasBabyReading, hasMomReading, weekOn } from '../utils/controls';
import ControlForm from '../components/ControlForm';
import { Link, useNavigate } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import { LoadingState, EmptyState } from '../components/States';
import { api } from '../api/client';
import { evaluateFetalHealth } from '../utils/healthEvaluations';
import FetalHealthModal from '../components/FetalHealthModal';

export default function BabyGestationalControls() {
  const navigate = useNavigate();
  const [controls, setControls] = useState([]);
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null); // { control, open }
  const [notice, setNotice] = useState('');

  // Modal de diagnóstico fetal
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const loadData = async () => {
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
        const all = controlsRes.value?.items || [];
        // Filtrar controles que son del bebé o tienen métricas fetales
        const babyControls = all.filter(hasBabyReading);
        setControls(babyControls);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeForm = () => { setShowForm(false); setEditing(null); };
  const startEdit = (control, open = {}) => { setNotice(''); setEditing({ control, open }); setShowForm(true); };

  const handleSaved = async ({ edited, maternal, fetal }) => {
    closeForm();
    setNotice(edited ? 'Cambios guardados.' : 'Control guardado.');
    if (fetal) { setActiveAssessment(fetal); setModalOpen(true); }
    else if (maternal) setNotice('Lectura de mamá guardada. Puedes ver su evaluación en Salud de Mamá.');
    await loadData();
  };

  const removeControl = async (id) => {
    if (!window.confirm('¿Deseas eliminar este registro fetal?')) return;
    try {
      await api.deleteControl(id);
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al eliminar');
    }
  };

  const assessmentOf = (ctrl) => ctrl.fetalAssessment || evaluateFetalHealth(
    { ...ctrl, gestationalWeek: weekOn(ctrl, babyDate(ctrl), dashboardData?.pregnancy?.lastMenstrualPeriod) },
    { week: dashboardData?.status?.week, probableDeliveryDate: dashboardData?.pregnancy?.probableDeliveryDate },
  );

  const openExistingAssessment = (ctrl) => {
    setActiveAssessment(assessmentOf(ctrl));
    setModalOpen(true);
  };

  if (loading) {
    return (
      <AppLayout>
        <LoadingState label="Cargando controles gestacionales del bebé..." />
      </AppLayout>
    );
  }

  const latestControl = [...controls].sort((a, b) => babyDate(b).localeCompare(babyDate(a)))[0] || null;
  const latestAssessment = latestControl ? assessmentOf(latestControl) : null;

  return (
    <AppLayout>
      {/* Header y Navegación de pestañas */}
      <header className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">👶</span>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-on-surface">
              Control Gestacional del Bebé
            </h1>
          </div>
          <p className="font-body text-xs sm:text-sm text-on-surface-variant mt-1">
            Métricas biométricas, ecografías, FCF, percentiles Hadlock y predicción de salud fetal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/controles"
            className="btn-secondary !w-auto !py-2 !px-3.5 text-xs font-semibold flex items-center gap-1.5 shadow-cloud-sm border border-secondary/30 text-secondary bg-secondary-container/20 hover:bg-secondary-container/40 rounded-full"
            title="Ir a Controles de Mamá"
          >
            <span>👩‍🍼</span>
            <span>Controles de Mamá</span>
          </Link>
          <Link
            to="/mi-bebe"
            className="btn-secondary !w-auto !py-2 !px-3.5 text-xs font-semibold flex items-center gap-1.5 shadow-cloud-sm rounded-full"
            title="Ir a Mi Bebé en Gestación"
          >
            <span>🤰</span>
            <span>Gestación</span>
          </Link>
          <button
            onClick={() => { setNotice(''); if (showForm) closeForm(); else setShowForm(true); }}
            className="btn-primary !w-auto !py-2 !px-4 text-xs font-semibold flex items-center gap-1.5 shadow-cloud-sm rounded-full"
          >
            <span>{showForm ? '✕ Cancelar' : '+ Control Bebé'}</span>
          </button>
        </div>
      </header>

      {/* Selector de Pestañas entre Controles de Mamá y del Bebé */}
      <div className="flex gap-2 p-1.5 bg-surface-container/40 rounded-2xl mb-6 max-w-md border border-outline-variant/30">
        <Link
          to="/controles"
          className="flex-1 py-2 text-center text-xs font-semibold rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-white/60 transition-all flex items-center justify-center gap-1.5"
        >
          <span>👩‍🍼</span>
          <span>Salud de Mamá</span>
        </Link>
        <button
          className="flex-1 py-2 text-center text-xs font-bold rounded-xl bg-primary text-white shadow-cloud-sm flex items-center justify-center gap-1.5"
        >
          <span>👶</span>
          <span>Salud del Bebé</span>
        </button>
      </div>

      {/* TARJETA RESUMEN DEL ESTADO ACTUAL Y PREDICCIÓN FETAL */}
      {latestAssessment && (
        <section className="card mb-6 bg-gradient-to-br from-white via-surface-container/10 to-primary-container/20 border border-primary/20 shadow-cloud">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-container">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🌟</span>
              <div>
                <span className="text-[10px] uppercase font-bold text-primary tracking-wider">
                  Último Dictamen de Salud Fetal
                </span>
                <h2 className="font-display font-bold text-base sm:text-lg text-on-surface">
                  {latestAssessment.predictionTitle}
                </h2>
              </div>
            </div>
            <button
              onClick={() => openExistingAssessment(latestControl)}
              className="btn-primary !w-auto !py-1.5 !px-3.5 text-xs font-semibold shrink-0 self-start sm:self-auto rounded-full"
            >
              Ver Informe Completo 📊
            </button>
          </div>

          <p className="font-body text-xs sm:text-sm text-on-surface-variant mt-3 leading-relaxed">
            {latestAssessment.predictionSummary}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-3 border-t border-surface-container/60">
            <div className="p-2.5 rounded-xl bg-white border border-outline-variant/20 text-center shadow-cloud-sm">
              <span className="text-lg">💓</span>
              <p className="text-[10px] text-on-surface-variant font-medium mt-0.5">FCF (Latidos)</p>
              <p className="font-display font-bold text-sm sm:text-base text-rose-600">
                {latestControl?.fetalHeartRate ? `${latestControl.fetalHeartRate} lpm` : 'No reg.'}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white border border-outline-variant/20 text-center shadow-cloud-sm">
              <span className="text-lg">⚖️</span>
              <p className="text-[10px] text-on-surface-variant font-medium mt-0.5">Peso Estimado</p>
              <p className="font-display font-bold text-sm sm:text-base text-secondary">
                {latestControl?.fetalWeightG ? `${latestControl.fetalWeightG} g` : 'No reg.'}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white border border-outline-variant/20 text-center shadow-cloud-sm">
              <span className="text-lg">📊</span>
              <p className="text-[10px] text-on-surface-variant font-medium mt-0.5">Percentil Hadlock</p>
              <p className="font-display font-bold text-sm sm:text-base text-primary">
                {latestAssessment.percentile ? `P${latestAssessment.percentile}` : 'Sin dato'}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white border border-outline-variant/20 text-center shadow-cloud-sm">
              <span className="text-lg">👶</span>
              <p className="text-[10px] text-on-surface-variant font-medium mt-0.5">Predicción al Nacer</p>
              <p className="font-display font-bold text-sm sm:text-base text-tertiary">
                {latestAssessment.birthWeightPredictionG ? `~${(latestAssessment.birthWeightPredictionG / 1000).toFixed(2)} kg` : 'Sin dato'}
              </p>
            </div>
          </div>
        </section>
      )}

      {notice && <p role="status" className="mb-4 p-3.5 rounded-[22px] bg-secondary-container text-on-secondary-container text-sm font-semibold">{notice}</p>}

      {showForm && (
        <ControlForm
          key={editing ? `${editing.control.id}-${Object.keys(editing.open).join()}` : 'nuevo'}
          control={editing?.control || null}
          open={editing ? editing.open : { baby: true }}
          pregnancy={dashboardData?.pregnancy}
          week={dashboardData?.status?.week}
          defaultReason="Ecografía y control del bebé"
          onSaved={handleSaved}
          onCancel={closeForm}
        />
      )}

      {error && <p className="text-error text-sm font-body mb-4">{error}</p>}

      {/* ESTADO VACÍO SI NO HAY CONTROLES */}
      {controls.length === 0 && !showForm && (
        <EmptyState
          icon="👶"
          title="Aún no tienes controles registrados del bebé"
          description="Registra la FCF, peso fetal ecográfico y medidas de tu bebé para que nuestro sistema prediga su percentil, peso al nacer y estado de salud."
          action={
            <button className="btn-primary max-w-[260px]" onClick={() => setShowForm(true)}>
              + Registrar primer control fetal
            </button>
          }
        />
      )}

      {/* LISTA HISTÓRICA DE CONTROLES DEL BEBÉ */}
      {controls.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-display font-semibold text-base text-on-surface flex items-center gap-1.5">
              <span>📋</span> Historial de Controles y Ecografías Fetal ({controls.length})
            </h3>
          </div>

          {controls.map((c) => {
            const assessment = assessmentOf(c);
            const formattedDate = new Date(`${babyDate(c)}T00:00:00`).toLocaleDateString('es-CO', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            });

            return (
              <div key={c.id} className="card !p-5 hover:shadow-cloud transition-all border border-outline-variant/30">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-base text-on-surface">
                        Control del Bebé · Semana {weekOn(c, babyDate(c), dashboardData?.pregnancy?.lastMenstrualPeriod) || 'sin dato'}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${assessment.statusBadge}`}>
                        {assessment.level === 'optimo' ? 'Óptimo 🌟' : 'Seguimiento ⚠️'}
                      </span>
                    </div>
                    <p className="font-body text-xs text-on-surface-variant mt-0.5">
                      {formattedDate} {c.doctorName ? `· Dr(a). ${c.doctorName}` : ''} {c.place ? `· ${c.place}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-end shrink-0 text-sm font-semibold">
                    <button type="button" onClick={() => startEdit(c)} aria-label={`Editar control del ${formattedDate}`} className="min-h-10 px-3 rounded-full text-primary hover:bg-white/80">Editar</button>
                    <button type="button" onClick={() => removeControl(c.id)} aria-label={`Eliminar control del ${formattedDate}`} className="min-h-10 px-3 rounded-full text-on-surface-variant hover:text-error hover:bg-white/80">Eliminar</button>
                  </div>
                </div>

                {/* Métricas destacadas */}
                <div className="flex flex-wrap gap-2 my-3">
                  {c.fetalHeartRate && (
                    <span className="pill-chip bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                      💓 FCF: {c.fetalHeartRate} lpm
                    </span>
                  )}
                  {c.fetalWeightG && (
                    <span className="pill-chip bg-secondary-container/30 border border-secondary/30 text-secondary font-bold">
                      ⚖️ Peso: {c.fetalWeightG} g
                    </span>
                  )}
                  {c.fetalLengthCm && (
                    <span className="pill-chip bg-surface-container text-on-surface-variant font-medium">
                      📏 Longitud: {c.fetalLengthCm} cm
                    </span>
                  )}
                  {assessment.percentile > 0 && (
                    <span className="pill-chip bg-primary-container/30 text-primary font-bold">
                      📊 P{assessment.percentile} (Hadlock)
                    </span>
                  )}
                  <span className="pill-chip bg-surface-container text-on-surface-variant">
                    Líquido: {{ normal: 'Normal', bajo: 'Disminuido', aumentado: 'Aumentado' }[c.amnioticFluid] || 'Sin dato'}
                  </span>
                </div>

                {c.observations && (
                  <p className="text-xs text-on-surface-variant bg-surface-container/30 p-2.5 rounded-xl border border-surface-container mb-3 leading-relaxed">
                    <strong>Hallazgos:</strong> {c.observations}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-surface-container text-xs">
                  <span className="text-on-surface-variant bg-surface-container/50 px-3 py-1 rounded-full border border-surface-container/60">
                    Predicción a término: <strong className="text-primary font-bold">{assessment.birthWeightPredictionG ? `~${(assessment.birthWeightPredictionG / 1000).toFixed(2)} kg` : 'sin dato de peso'}</strong>
                  </span>
                  {!hasMomReading(c) && (
                    <button type="button" onClick={() => startEdit(c, { mom: true })} className="min-h-10 px-4 rounded-full text-sm font-semibold border border-primary text-primary hover:bg-white/80">Agregar lectura de mamá</button>
                  )}
                  <button
                    onClick={() => openExistingAssessment(c)}
                    className="btn-secondary !w-auto !py-1.5 !px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 border border-primary/30 text-primary bg-primary-container/20 hover:bg-primary-container/40 rounded-full shadow-cloud-sm transition-all active:scale-95"
                  >
                    <span>👶</span>
                    <span>Dictamen y Predicción ✨</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Dictamen y Pronóstico Fetal */}
      <FetalHealthModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        assessment={activeAssessment}
      />
    </AppLayout>
  );
}
