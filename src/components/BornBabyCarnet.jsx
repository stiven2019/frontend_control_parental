import { useEffect, useState } from 'react';
import ModuleIcon from './ModuleIcons';
import { todayStr, localDay } from '../utils/dates';
import {
  DEFAULT_VACCINES,
  DEVELOPMENT_MILESTONES,
  NEWBORN_CARE_GUIDES,
  calculateGrowthMetrics,
} from '../data/postnatalData';
import { api, getFileUrl, getDirectMinioUrl } from '../api/client';
import { useAlarm } from '../context/AlarmContext';
import GrowthChart from './GrowthChart';

export default function BornBabyCarnet({ baby, onUpdateBaby }) {
  const { refreshAlarms } = useAlarm();
  const [activeTab, setActiveTab] = useState('metrics'); // 'metrics' | 'vaccines' | 'milestones' | 'care' | 'birth'
  const [showControlModal, setShowControlModal] = useState(false);
  const [showBirthModal, setShowBirthModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedCareCategory, setSelectedCareCategory] = useState('Todos');

  // Recordatorios cargados desde la API
  const [reminders, setReminders] = useState([]);
  const [savingReminder, setSavingReminder] = useState(false);
  const [reminderModal, setReminderModal] = useState({
    open: false,
    title: '',
    category: 'vacuna_bebe',
    date: todayStr(),
    time: '08:30',
    repeatRule: 'ninguna',
    notify: true,
    notes: '',
  });

  // Formulario de control pediátrico
  const [controlForm, setControlForm] = useState({
    date: todayStr(),
    ageMonths: 1,
    weightKg: '',
    lengthCm: '',
    headCircCm: '',
    doctorName: '',
    place: '',
    notes: '',
    scheduleNext: false,
    nextDate: '',
    nextTime: '09:00',
  });

  // Formulario de datos de nacimiento
  const [birthForm, setBirthForm] = useState({
    birthDate: baby?.birthDate || todayStr(),
    birthTime: baby?.birthTime || '12:00',
    birthWeightG: baby?.birthWeightG || 3200,
    birthLengthCm: baby?.birthLengthCm || 50.0,
    birthHeadCircCm: baby?.birthHeadCircCm || 34.5,
    deliveryType: baby?.deliveryType || 'vaginal',
    bloodType: baby?.bloodType || 'O+',
    birthPlace: baby?.birthPlace || '',
  });

  // Cargar recordatorios existentes para asociarlos a vacunas y cuidados
  const loadReminders = async () => {
    try {
      const res = await api.listReminders();
      setReminders(res?.items || []);
    } catch (_) {}
  };

  useEffect(() => {
    loadReminders();
  }, []);

  // Vacunas y controles guardados o por defecto
  const vaccines = (baby?.vaccines && baby.vaccines.length > 0)
    ? baby.vaccines
    : DEFAULT_VACCINES;

  const milestones = (baby?.developmentalMilestones && baby.developmentalMilestones.length > 0)
    ? baby.developmentalMilestones
    : DEVELOPMENT_MILESTONES;

  const postnatalControls = baby?.postnatalControls || [];

  // Calcular edad actual en meses y días de manera segura
  const rawBirthDate = baby?.birthDate;
  // birthDate es 'AAAA-MM-DD': se interpreta como dia local (evita mostrar el dia anterior en Colombia)
  let birthDateObj = rawBirthDate ? localDay(rawBirthDate) : new Date();
  if (isNaN(birthDateObj.getTime())) {
    birthDateObj = new Date();
  }
  const todayObj = new Date();
  const diffTime = Math.max(0, todayObj.getTime() - birthDateObj.getTime());
  const totalDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) || 0;
  const ageMonthsExact = Number((totalDays / 30.44).toFixed(1)) || 0;
  const ageMonthsInt = Math.floor(totalDays / 30.44) || 0;
  const remainingDays = Math.floor(totalDays % 30.44) || 0;

  // Último control registrado o datos de nacimiento
  const latestControl = postnatalControls.length > 0
    ? [...postnatalControls].sort((a, b) => new Date(b.date) - new Date(a.date))[0]
    : null;

  const currentWeightKg = Number(latestControl?.weightKg) || (baby?.birthWeightG ? Number(baby.birthWeightG) / 1000 : 3.3);
  const currentLengthCm = Number(latestControl?.lengthCm) || Number(baby?.birthLengthCm) || 50.0;
  const currentHeadCircCm = Number(latestControl?.headCircCm) || Number(baby?.birthHeadCircCm) || 34.5;

  // Diagnóstico OMS
  const diagnosis = calculateGrowthMetrics({
    ageMonths: Math.min(24, Math.max(0, Math.round(ageMonthsExact))),
    weightKg: Number(currentWeightKg) || 3.3,
    lengthCm: Number(currentLengthCm) || 50.0,
    headCircCm: Number(currentHeadCircCm) || 34.5,
    sex: baby?.sex || 'desconocido',
  });

  // Estimar fecha recomendada para cada grupo de edad de vacuna
  const getEstimatedVaccineDate = (ageGroup) => {
    try {
      const base = new Date(birthDateObj.getTime());
      if (isNaN(base.getTime())) return todayStr();
      let daysToAdd = 0;
      if (ageGroup === 'Recién nacido') daysToAdd = 1;
      else if (ageGroup === '2 meses') daysToAdd = 60;
      else if (ageGroup === '4 meses') daysToAdd = 120;
      else if (ageGroup === '6 meses') daysToAdd = 180;
      else if (ageGroup === '7 meses') daysToAdd = 210;
      else if (ageGroup === '12 meses') daysToAdd = 365;
      else if (ageGroup === '18 meses') daysToAdd = 545;
      base.setDate(base.getDate() + daysToAdd);
      return todayStr(base);
    } catch {
      return todayStr();
    }
  };

  // Abrir modal de recordatorio para una vacuna
  const openVaccineReminderModal = (vac, e) => {
    if (e) e.stopPropagation();
    const suggestedDate = getEstimatedVaccineDate(vac.ageGroup);
    setReminderModal({
      open: true,
      title: `Vacuna: ${vac.name} (${vac.ageGroup})`,
      category: 'vacuna_bebe',
      date: suggestedDate,
      time: '08:30',
      repeatRule: 'ninguna',
      notify: true,
      notes: `Vacuna del PAI contra: ${vac.disease}. Dosis: ${vac.dose}.`,
    });
  };

  // Abrir modal de recordatorio para un cuidado del recién nacido
  const openCareReminderModal = (guide) => {
    const qr = guide.quickReminder;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setReminderModal({
      open: true,
      title: qr.title,
      category: qr.category,
      date: todayStr(),
      time: qr.suggestedTime || '09:00',
      repeatRule: qr.category === 'vitamina' ? 'diaria' : 'ninguna',
      notify: true,
      notes: qr.defaultNotes || guide.summary,
    });
  };

  // Abrir modal de recordatorio para el próximo control pediátrico
  const openNextControlReminderModal = () => {
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    setReminderModal({
      open: true,
      title: 'Próximo Control Pediátrico del Bebé',
      category: 'control_pediatrico',
      date: todayStr(nextMonth),
      time: '09:00',
      repeatRule: 'ninguna',
      notify: true,
      notes: 'Control periódico de crecimiento y desarrollo con el pediatra.',
    });
  };

  // Guardar recordatorio
  const handleSaveReminder = async (e) => {
    e.preventDefault();
    setSavingReminder(true);
    try {
      await api.createReminder({
        title: reminderModal.title,
        category: reminderModal.category,
        date: reminderModal.date,
        time: reminderModal.time || null,
        repeatRule: reminderModal.repeatRule,
        notify: reminderModal.notify,
        notes: reminderModal.notes,
      });
      refreshAlarms();
      await loadReminders();
      setReminderModal((m) => ({ ...m, open: false }));
      alert('¡Recordatorio y alarma programados exitosamente!');
    } catch (err) {
      alert(err.message || 'No se pudo programar el recordatorio.');
    } finally {
      setSavingReminder(false);
    }
  };

  // Buscar si una vacuna o cuidado ya tiene recordatorio activo
  const findActiveReminder = (searchTerm) => {
    if (!reminders || reminders.length === 0) return null;
    return reminders.find(
      (r) =>
        !r.completed &&
        r.title &&
        r.title.toLowerCase().includes(searchTerm.toLowerCase())
    );
  };

  // Guardar nuevo control pediátrico
  const handleAddControl = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const newControl = {
        id: 'postnatal_' + Date.now(),
        date: controlForm.date,
        ageMonths: Number(controlForm.ageMonths),
        weightKg: Number(controlForm.weightKg),
        lengthCm: Number(controlForm.lengthCm),
        headCircCm: Number(controlForm.headCircCm),
        doctorName: controlForm.doctorName,
        place: controlForm.place,
        notes: controlForm.notes,
      };
      const updated = [newControl, ...postnatalControls];
      await onUpdateBaby({ postnatalControls: updated });

      // Si solicitó programar el próximo control con alarma
      if (controlForm.scheduleNext && controlForm.nextDate) {
        try {
          await api.createReminder({
            title: `Control Pediátrico: Dr(a). ${controlForm.doctorName || 'Pediatra'}`,
            category: 'control_pediatrico',
            date: controlForm.nextDate,
            time: controlForm.nextTime || '09:00',
            repeatRule: 'ninguna',
            notify: true,
            notes: `Control médico de seguimiento. Último peso registrado: ${controlForm.weightKg} kg.`,
          });
          refreshAlarms();
          await loadReminders();
        } catch (_) {}
      }

      setShowControlModal(false);
      setControlForm({
        date: todayStr(),
        ageMonths: Math.round(ageMonthsExact),
        weightKg: '',
        lengthCm: '',
        headCircCm: '',
        doctorName: '',
        place: '',
        notes: '',
        scheduleNext: false,
        nextDate: '',
        nextTime: '09:00',
      });
    } finally {
      setSaving(false);
    }
  };

  // Guardar datos de nacimiento
  const handleSaveBirth = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateBaby({
        ...birthForm,
        isBorn: true,
        birthWeightG: Number(birthForm.birthWeightG),
        birthLengthCm: Number(birthForm.birthLengthCm),
        birthHeadCircCm: Number(birthForm.birthHeadCircCm),
      });
      setShowBirthModal(false);
    } finally {
      setSaving(false);
    }
  };

  // Alternar estado de vacuna
  const toggleVaccine = async (vacId) => {
    const updated = vaccines.map((v) => {
      if (v.id === vacId) {
        const nextState = !v.applied;
        return {
          ...v,
          applied: nextState,
          dateApplied: nextState ? todayStr() : null,
        };
      }
      return v;
    });
    await onUpdateBaby({ vaccines: updated });
  };

  // Alternar estado de hito de desarrollo
  const toggleMilestone = async (mId) => {
    const updated = milestones.map((m) => {
      if (m.id === mId) {
        return { ...m, completed: !m.completed };
      }
      return m;
    });
    await onUpdateBaby({ developmentalMilestones: updated });
  };

  // Contadores de progreso
  const vaccinesAppliedCount = vaccines.filter((v) => v.applied).length;
  const milestonesCompletedCount = milestones.filter((m) => m.completed).length;

  // Filtrado de guías de cuidados
  const careCategories = ['Todos', ...Array.from(new Set(NEWBORN_CARE_GUIDES.map((g) => g.category)))];
  const filteredCareGuides = selectedCareCategory === 'Todos'
    ? NEWBORN_CARE_GUIDES
    : NEWBORN_CARE_GUIDES.filter((g) => g.category === selectedCareCategory);

  return (
    <div className="space-y-6">
      {/* TARJETA SUPERIOR DEL CARNET INFANTIL */}
      <section className="card bg-gradient-to-br from-white via-surface to-secondary-container/20 border-2 border-secondary/20 shadow-cloud p-5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <div className="w-20 h-20 rounded-2xl bg-secondary-container text-secondary flex items-center justify-center text-4xl shadow-cloud-sm shrink-0 overflow-hidden border-2 border-white">
              {baby?.photoUrl ? (
                <img
                  src={getFileUrl(baby.photoUrl)}
                  alt=""
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    const target = e.currentTarget;
                    const direct = getDirectMinioUrl(baby.photoUrl);
                    if (!target.dataset.triedOriginal && direct && target.src !== direct) {
                      target.dataset.triedOriginal = 'true';
                      target.src = direct;
                    } else {
                      target.style.display = 'none';
                    }
                  }}
                />
              ) : (
                <ModuleIcon name="baby" className="w-1/2 h-1/2" />
              )}
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-secondary text-white mb-1">
                <ModuleIcon name="check" className="w-3.5 h-3.5" strokeWidth={2.4} /> Carnet de Salud Infantil y Crecimiento
              </div>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">
                {baby?.provisionalName || 'Mi Bebé'}
              </h2>
              <p className="font-body text-xs text-on-surface-variant mt-0.5">
                Nacido el {birthDateObj.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })} ·{' '}
                <strong className="text-secondary font-semibold">
                  {ageMonthsInt > 0 ? `${ageMonthsInt} meses y ${remainingDays} días` : `${totalDays} días de vida`}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setShowBirthModal(true)}
              className="btn-secondary !py-2.5 !px-4 text-xs font-semibold flex items-center justify-center gap-1.5 shadow-cloud-sm flex-1 sm:flex-initial"
            >
              <span>Ficha de Parto</span>
            </button>
            <button
              type="button"
              onClick={() => setShowControlModal(true)}
              className="btn-primary !py-2.5 !px-4 text-xs font-semibold flex items-center justify-center gap-1.5 shadow-cloud-sm bg-secondary hover:bg-secondary/90 flex-1 sm:flex-initial"
            >
              <ModuleIcon name="plus" className="w-4 h-4" />
              <span>Nuevo Control Pediátrico</span>
            </button>
          </div>
        </div>

        {/* MÉTRICAS RÁPIDAS DEL CARNET */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-secondary/15">
          <div className="bg-white/85 p-3 rounded-xl border border-secondary/10 text-center shadow-cloud-sm">
            <span className="text-xs font-semibold text-on-surface-variant block">
              Peso Actual
            </span>
            <span className="font-display font-bold text-xl sm:text-2xl text-secondary">
              {Number(currentWeightKg).toFixed(2)} kg
            </span>
            <span className={`text-xs font-bold block mt-0.5 ${
              diagnosis.weightStatus.tone === 'success' ? 'text-secondary' : 'text-error'
            }`}>
              {diagnosis.weightStatus.status}
            </span>
          </div>

          <div className="bg-white/85 p-3 rounded-xl border border-secondary/10 text-center shadow-cloud-sm">
            <span className="text-xs font-semibold text-on-surface-variant block">
              Talla Actual
            </span>
            <span className="font-display font-bold text-xl sm:text-2xl text-primary">
              {Number(currentLengthCm).toFixed(1)} cm
            </span>
            <span className="text-xs font-bold text-primary block mt-0.5">
              {diagnosis.lengthStatus.status}
            </span>
          </div>

          <div className="bg-white/85 p-3 rounded-xl border border-secondary/10 text-center shadow-cloud-sm">
            <span className="text-xs font-semibold text-on-surface-variant block">
              Perímetro Cefálico
            </span>
            <span className="font-display font-bold text-xl sm:text-2xl text-tertiary">
              {Number(currentHeadCircCm).toFixed(1)} cm
            </span>
            <span className="text-xs font-bold text-tertiary block mt-0.5">
              {diagnosis.headStatus.status}
            </span>
          </div>

          <div className="bg-white/85 p-3 rounded-xl border border-secondary/10 text-center shadow-cloud-sm">
            <span className="text-xs font-semibold text-on-surface-variant block">
              Vacunas al Día
            </span>
            <span className="font-display font-bold text-xl sm:text-2xl text-on-surface">
              {vaccinesAppliedCount} / {vaccines.length}
            </span>
            <span className="text-xs font-bold text-secondary block mt-0.5">
              {Math.round((vaccinesAppliedCount / vaccines.length) * 100)}% Completado
            </span>
          </div>
        </div>
      </section>

      {/* SELECTOR DE PESTAÑAS DEL CARNET */}
      <div className="fv-strip flex gap-2 overflow-x-auto py-1 -mx-1 px-1" role="group" aria-label="Secciones del carnet">
        <button
          type="button"
          onClick={() => setActiveTab('metrics')}
          aria-pressed={activeTab === 'metrics'}
          className={`inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors shrink-0 ${
            activeTab === 'metrics'
              ? 'grad-primary shadow-cloud-sm'
              : 'bg-white/80 border border-white text-on-surface hover:bg-white'
          }`}
        >
          <ModuleIcon name="pulse" className="w-4 h-4" />
          <span>Curvas y Controles ({postnatalControls.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('vaccines')}
          aria-pressed={activeTab === 'vaccines'}
          className={`inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors shrink-0 ${
            activeTab === 'vaccines'
              ? 'grad-primary shadow-cloud-sm'
              : 'bg-white/80 border border-white text-on-surface hover:bg-white'
          }`}
        >
          <ModuleIcon name="steth" className="w-4 h-4" />
          <span>Vacunación PAI ({vaccinesAppliedCount}/{vaccines.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('care')}
          aria-pressed={activeTab === 'care'}
          className={`inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors shrink-0 ${
            activeTab === 'care'
              ? 'grad-primary shadow-cloud-sm'
              : 'bg-white/80 border border-white text-on-surface hover:bg-white'
          }`}
        >
          <ModuleIcon name="stroller" className="w-4 h-4" />
          <span>Cuidados del Bebé Nacido</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('milestones')}
          aria-pressed={activeTab === 'milestones'}
          className={`inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors shrink-0 ${
            activeTab === 'milestones'
              ? 'grad-primary shadow-cloud-sm'
              : 'bg-white/80 border border-white text-on-surface hover:bg-white'
          }`}
        >
          <ModuleIcon name="sprout" className="w-4 h-4" />
          <span>Hitos del Desarrollo ({milestonesCompletedCount}/{milestones.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('birth')}
          aria-pressed={activeTab === 'birth'}
          className={`inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors shrink-0 ${
            activeTab === 'birth'
              ? 'grad-primary shadow-cloud-sm'
              : 'bg-white/80 border border-white text-on-surface hover:bg-white'
          }`}
        >
          <ModuleIcon name="carnet" className="w-4 h-4" />
          <span>Ficha de Nacimiento</span>
        </button>
      </div>

      {/* CONTENIDO 1: CURVAS DE CRECIMIENTO Y CONTROLES PEDIÁTRICOS */}
      {activeTab === 'metrics' && (
        <div className="space-y-6">
          <GrowthChart baby={baby} />

          {/* Diagnóstico Antropométrico OMS */}
          <div className="card p-5 border border-outline-variant/30 shadow-cloud-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display font-bold text-lg text-on-surface flex items-center gap-2">
                  Diagnóstico Antropométrico según la OMS
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Valores comparados con los estándares internacionales de crecimiento infantil para {baby?.sex === 'nina' ? 'niñas' : 'niños'}.
                </p>
              </div>
              <button
                type="button"
                onClick={openNextControlReminderModal}
                className="btn-secondary !py-2 !px-3.5 text-xs font-semibold flex items-center gap-1.5 border border-secondary/30 text-secondary bg-secondary-container/20 hover:bg-secondary-container/40 self-start sm:self-auto"
              >
                <span>Recordar Próximo Control</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-surface-container/30 border border-outline-variant/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs text-on-surface">Peso para la Edad</span>
                  <span className={`pill-chip text-xs font-bold ${
                    diagnosis.weightStatus.tone === 'success' ? 'bg-secondary text-white' : 'bg-error text-white'
                  }`}>
                    {diagnosis.weightStatus.status}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {diagnosis.weightStatus.text}.
                </p>
                <div className="mt-3 pt-2 border-t border-outline-variant/20 text-xs text-on-surface-variant flex justify-between">
                  <span>Rango OMS esperado:</span>
                  <strong>{diagnosis.references.weight.min} - {diagnosis.references.weight.max} kg</strong>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container/30 border border-outline-variant/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs text-on-surface">Talla para la Edad</span>
                  <span className="pill-chip text-xs font-bold bg-primary text-white">
                    {diagnosis.lengthStatus.status}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {diagnosis.lengthStatus.text}.
                </p>
                <div className="mt-3 pt-2 border-t border-outline-variant/20 text-xs text-on-surface-variant flex justify-between">
                  <span>Rango OMS esperado:</span>
                  <strong>{diagnosis.references.length.min} - {diagnosis.references.length.max} cm</strong>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container/30 border border-outline-variant/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs text-on-surface">Perímetro Cefálico</span>
                  <span className="pill-chip text-xs font-bold bg-tertiary text-white">
                    {diagnosis.headStatus.status}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {diagnosis.headStatus.text}.
                </p>
                <div className="mt-3 pt-2 border-t border-outline-variant/20 text-xs text-on-surface-variant flex justify-between">
                  <span>Rango OMS esperado:</span>
                  <strong>{diagnosis.references.headCirc.min} - {diagnosis.references.headCirc.max} cm</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Historial de Controles Pediátricos */}
          <div className="card p-5 border border-outline-variant/30 shadow-cloud-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display font-bold text-base text-on-surface flex items-center gap-2">
                  Bitácora de Controles Pediátricos Postnatales
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Registros médicos presenciales después del nacimiento.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowControlModal(true)}
                className="btn-primary !py-2 !px-4 text-xs font-semibold flex items-center gap-1.5 bg-secondary hover:bg-secondary/90 self-start sm:self-auto"
              >
                <span>+</span> Registrar Nuevo Control
              </button>
            </div>

            {postnatalControls.length === 0 ? (
              <div className="text-center py-8 bg-surface-container/20 rounded-2xl border border-dashed border-outline-variant/40">
                <span className="clay clay-aqua clay-lg mx-auto mb-3" aria-hidden="true"><ModuleIcon name="steth" className="w-6 h-6" /></span>
                <p className="font-display font-bold text-sm text-on-surface">
                  Aún no has registrado controles pediátricos
                </p>
                <p className="text-xs text-on-surface-variant mt-1 max-w-sm mx-auto">
                  Registra la primera visita del recién nacido para dar seguimiento a su peso, talla y perímetro cefálico.
                </p>
                <button
                  type="button"
                  onClick={() => setShowControlModal(true)}
                  className="btn-primary !py-2 !px-4 text-xs font-semibold bg-secondary hover:bg-secondary/90 mt-4 inline-flex items-center gap-1.5 shadow-cloud-sm"
                >
                  <span>+</span> Registrar Primer Control
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {postnatalControls.map((ctrl, idx) => (
                  <div
                    key={ctrl.id || idx}
                    className="p-4 rounded-xl border border-surface-container bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm hover:border-secondary/30 transition-all"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-sm text-on-surface">
                          Control de los {ctrl.ageMonths} meses
                        </span>
                        <span className="text-xs text-on-surface-variant font-medium">
                          ({ctrl.date})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-on-surface-variant mt-1.5">
                        <span>Peso <strong>{ctrl.weightKg} kg</strong></span>
                        <span>Talla <strong>{ctrl.lengthCm} cm</strong></span>
                        <span>PC <strong>{ctrl.headCircCm} cm</strong></span>
                        {ctrl.doctorName && <span>Dr(a). {ctrl.doctorName}</span>}
                      </div>
                      {ctrl.notes && (
                        <p className="mt-2 text-xs text-on-surface bg-surface-container/30 p-2 rounded-lg">
                          {ctrl.notes}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONTENIDO 2: CARNET DE VACUNACIÓN PAI */}
      {activeTab === 'vaccines' && (
        <div className="card p-5 border border-outline-variant/30 shadow-cloud-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-container">
            <div>
              <h3 className="font-display font-bold text-base text-on-surface flex items-center gap-2">
                Esquema Oficial de Vacunación Infantil (PAI Colombia)
              </h3>
              <p className="text-xs text-on-surface-variant">
                Control de todas las vacunas obligatorias y gratuitas. Puedes programar alarmas para cada dosis.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-xs font-bold text-secondary block">
                  {vaccinesAppliedCount} de {vaccines.length} aplicadas
                </span>
                <span className="text-xs text-on-surface-variant">
                  {Math.round((vaccinesAppliedCount / vaccines.length) * 100)}% al día
                </span>
              </div>
              <div className="w-24 bg-surface-container rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-secondary h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${(vaccinesAppliedCount / vaccines.length) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {vaccines.map((v) => {
              const activeReminder = findActiveReminder(v.name);
              return (
                <div
                  key={v.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                    v.applied
                      ? 'bg-secondary-container/20 border-secondary/40 shadow-sm'
                      : 'bg-white border-surface-container hover:border-secondary/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={v.applied}
                        onChange={() => toggleVaccine(v.id)}
                        className="mt-1 w-4 h-4 accent-secondary rounded cursor-pointer shrink-0"
                        title="Marcar como aplicada"
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-sm text-on-surface">{v.name}</span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant">
                            {v.ageGroup}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant mt-0.5 leading-snug">
                          Protege contra: {v.disease}
                        </p>
                        <p className="text-xs text-on-surface-variant mt-0.5">
                          Dosis: {v.dose}
                        </p>
                        {v.applied && v.dateApplied && (
                          <p className="text-xs font-bold text-secondary mt-1 flex items-center gap-1">
                            <ModuleIcon name="check" className="w-3.5 h-3.5" strokeWidth={2.4} /> Aplicada el {v.dateApplied}
                          </p>
                        )}
                      </div>
                    </div>

                    <span className={`pill-chip !py-0.5 !px-2.5 text-xs shrink-0 font-bold ${
                      v.applied
                        ? 'bg-secondary text-white'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}>
                      {v.applied ? 'Aplicada' : 'Pendiente'}
                    </span>
                  </div>

                  {/* Acciones de recordatorio / alarma para la vacuna */}
                  <div className="pt-2 border-t border-surface-container/60 flex items-center justify-between gap-2">
                    {activeReminder ? (
                      <span className="text-xs text-secondary font-semibold flex items-center gap-1">
                        <span>Alarma: {activeReminder.date} ({activeReminder.time?.slice(0, 5) || '08:30'})</span>
                      </span>
                    ) : (
                      <span className="text-xs text-on-surface-variant">
                        Sugerida: {getEstimatedVaccineDate(v.ageGroup)}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={(e) => openVaccineReminderModal(v, e)}
                      className={`text-xs font-semibold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 ${
                        activeReminder
                          ? 'bg-secondary/10 text-secondary hover:bg-secondary/20'
                          : 'bg-surface-container text-on-surface-variant hover:bg-secondary hover:text-white'
                      }`}
                    >
                      <span>{activeReminder ? 'Modificar Alarma' : 'Poner Alarma'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CONTENIDO 3: CUIDADOS DEL BEBÉ NACIDO */}
      {activeTab === 'care' && (
        <div className="space-y-6">
          <div className="card p-5 border border-outline-variant/30 shadow-cloud-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display font-bold text-lg text-on-surface flex items-center gap-2">
                  Guía de Cuidados del Bebé Nacido (0 a 12 meses)
                </h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Protocolos clínicos esenciales para el cordón umbilical, lactancia, sueño seguro, higiene y signos de alerta.
                </p>
              </div>

              {/* Botón rápido de alarma médica */}
              <button
                type="button"
                onClick={openNextControlReminderModal}
                className="btn-primary !py-2 !px-3.5 text-xs font-semibold flex items-center gap-1.5 bg-secondary hover:bg-secondary/90 self-start sm:self-auto shadow-cloud-sm"
              >
                <span>Programar Alarma Médica</span>
              </button>
            </div>

            {/* Selector de Categorías de Cuidado */}
            <div className="flex gap-2 overflow-x-auto pb-2 mb-4 no-scrollbar">
              {careCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCareCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                    selectedCareCategory === cat
                      ? 'bg-secondary text-white shadow-cloud-sm font-bold'
                      : 'bg-surface-container text-on-surface-variant hover:bg-surface-high'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Listado de Guías Clínicas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCareGuides.map((guide) => {
                const activeCareReminder = findActiveReminder(guide.quickReminder.title);
                return (
                  <article
                    key={guide.id}
                    className="p-5 rounded-2xl bg-white border border-surface-container hover:border-secondary/30 shadow-sm transition-all flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="pill-chip bg-secondary-container/40 text-secondary text-xs font-bold">
                          {guide.category}
                        </span>
                        {activeCareReminder && (
                          <span className="text-xs font-bold text-secondary bg-secondary-container/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                            Recordatorio Activo
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 mb-2">
                        <span className="text-2xl">{guide.icon}</span>
                        <h4 className="font-display font-bold text-base text-on-surface">
                          {guide.title}
                        </h4>
                      </div>

                      <p className="font-body text-xs text-on-surface-variant mb-3 leading-relaxed">
                        {guide.summary}
                      </p>

                      <div className="space-y-1.5 mb-3 bg-surface-container/20 p-3 rounded-xl border border-surface-container/40">
                        <span className="font-bold text-xs text-on-surface block mb-1">
                          Puntos Clave del Pediatra:
                        </span>
                        {guide.keyPoints.map((point, pIdx) => (
                          <p key={pIdx} className="text-xs text-on-surface-variant flex items-start gap-1.5 leading-snug">
                            <span className="text-secondary font-bold">•</span>
                            <span>{point}</span>
                          </p>
                        ))}
                      </div>

                      {guide.warning && (
                        <div className="p-3 rounded-xl bg-error-container/15 border border-error/25 text-xs text-error flex items-start gap-2">
                          <ModuleIcon name="alert" className="w-4 h-4 shrink-0" />
                          <span className="leading-snug">
                            <strong>Alerta:</strong> {guide.warning}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Botón de Recordatorio para este cuidado */}
                    <div className="pt-3 border-t border-surface-container flex items-center justify-between gap-2">
                      <span className="text-xs text-on-surface-variant">
                        Sugerido: {guide.quickReminder.suggestedTime} hrs
                      </span>
                      <button
                        type="button"
                        onClick={() => openCareReminderModal(guide)}
                        className="btn-primary !py-2 !px-3.5 text-xs font-semibold flex items-center gap-1.5 bg-secondary hover:bg-secondary/90 shadow-cloud-sm"
                      >
                        <span>{activeCareReminder ? 'Modificar Alarma' : 'Poner Alarma'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO 4: HITOS DEL DESARROLLO PSICOMOTOR */}
      {activeTab === 'milestones' && (
        <div className="card p-5 border border-outline-variant/30 shadow-cloud-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-container">
            <div>
              <h3 className="font-display font-bold text-base text-on-surface flex items-center gap-2">
                Escala Abreviada de Desarrollo Psicomotor (EAD)
              </h3>
              <p className="text-xs text-on-surface-variant">
                Marca los logros evolutivos de tu pequeño en motricidad, lenguaje y socialización.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-primary">
                {milestonesCompletedCount} de {milestones.length} alcanzados
              </span>
              <div className="w-24 bg-surface-container rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-primary h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${(milestonesCompletedCount / milestones.length) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {milestones.map((m) => (
              <div
                key={m.id}
                onClick={() => toggleMilestone(m.id)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                  m.completed
                    ? 'bg-primary-container/25 border-primary/40 shadow-sm'
                    : 'bg-white border-surface-container hover:border-primary/30'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={m.completed}
                    onChange={() => {}}
                    className="mt-1 w-4 h-4 accent-primary rounded cursor-pointer shrink-0"
                  />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-sm text-on-surface">{m.title}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container">
                        {m.ageRange}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant mt-0.5 leading-snug">
                      {m.description}
                    </p>
                    <span className="text-xs text-primary font-bold mt-1 inline-block">
                      Área: {m.area}
                    </span>
                  </div>
                </div>

                <span className={`pill-chip !py-0.5 !px-2.5 text-xs shrink-0 font-bold ${
                  m.completed
                    ? 'bg-primary text-white'
                    : 'bg-surface-container text-on-surface-variant'
                }`}>
                  {m.completed ? 'Logrado' : 'En progreso'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONTENIDO 5: FICHA DE NACIMIENTO */}
      {activeTab === 'birth' && (
        <div className="card p-5 border border-outline-variant/30 shadow-cloud-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-container">
            <div>
              <h3 className="font-display font-bold text-base text-on-surface flex items-center gap-2">
                Datos Registrados del Nacimiento
              </h3>
              <p className="text-xs text-on-surface-variant">
                Información del parto y medidas iniciales tomadas por el equipo de neonatología.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowBirthModal(true)}
              className="btn-secondary !py-2 !px-3.5 text-xs font-semibold self-start sm:self-auto shadow-cloud-sm"
            >
              Editar Ficha de Parto
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-surface-container/30 border border-surface-container/50">
              <span className="text-on-surface-variant block text-xs">Fecha de Nacimiento:</span>
              <strong className="text-sm font-bold text-on-surface">
                {birthDateObj.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}
              </strong>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container/30 border border-surface-container/50">
              <span className="text-on-surface-variant block text-xs">Hora de Nacimiento:</span>
              <strong className="text-sm font-bold text-on-surface">{baby?.birthTime || 'No registrada'}</strong>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container/30 border border-surface-container/50">
              <span className="text-on-surface-variant block text-xs">Peso al Nacer:</span>
              <strong className="text-sm font-bold text-secondary">{baby?.birthWeightG ? `${baby.birthWeightG} g` : 'No registrado'}</strong>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container/30 border border-surface-container/50">
              <span className="text-on-surface-variant block text-xs">Talla al Nacer:</span>
              <strong className="text-sm font-bold text-primary">{baby?.birthLengthCm ? `${baby.birthLengthCm} cm` : 'No registrada'}</strong>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container/30 border border-surface-container/50">
              <span className="text-on-surface-variant block text-xs">Perímetro Cefálico:</span>
              <strong className="text-sm font-bold text-tertiary">{baby?.birthHeadCircCm ? `${baby.birthHeadCircCm} cm` : 'No registrado'}</strong>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container/30 border border-surface-container/50">
              <span className="text-on-surface-variant block text-xs">Tipo de Parto:</span>
              <strong className="text-sm font-bold text-on-surface capitalize">{baby?.deliveryType || 'Vaginal'}</strong>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container/30 border border-surface-container/50">
              <span className="text-on-surface-variant block text-xs">Grupo Sanguíneo:</span>
              <strong className="text-sm font-bold text-on-surface">{baby?.bloodType || 'No registrado'}</strong>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container/30 border border-surface-container/50 sm:col-span-2">
              <span className="text-on-surface-variant block text-xs">Lugar / Clínica de Nacimiento:</span>
              <strong className="text-sm font-bold text-on-surface">{baby?.birthPlace || 'Clínica / Hospital'}</strong>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARA PROGRAMAR ALARMA / RECORDATORIO */}
      {reminderModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-secondary/20 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container mb-4">
              <h3 className="font-display font-bold text-base sm:text-lg text-on-surface flex items-center gap-2">
                <span>Programar Recordatorio del Bebé</span>
              </h3>
              <button
                type="button"
                onClick={() => setReminderModal((m) => ({ ...m, open: false }))}
                aria-label="Cerrar recordatorio"
                className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <ModuleIcon name="close" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveReminder} className="flex flex-col gap-3.5 text-xs">
              <div>
                <label htmlFor="bbc-titulo-del-recordatorio" className="field-label">Título del recordatorio</label>
                <input id="bbc-titulo-del-recordatorio"
                  type="text"
                  required
                  className="input-field"
                  value={reminderModal.title}
                  onChange={(e) => setReminderModal((m) => ({ ...m, title: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bbc-fecha-del-aviso" className="field-label">Fecha del aviso</label>
                  <input id="bbc-fecha-del-aviso"
                    type="date"
                    required
                    className="input-field"
                    value={reminderModal.date}
                    onChange={(e) => setReminderModal((m) => ({ ...m, date: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="bbc-hora-alarma-audible" className="field-label">Hora (Alarma audible)</label>
                  <input id="bbc-hora-alarma-audible"
                    type="time"
                    required
                    className="input-field"
                    value={reminderModal.time}
                    onChange={(e) => setReminderModal((m) => ({ ...m, time: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="bbc-frecuencia-de-repeticion" className="field-label">Frecuencia de repetición</label>
                <select id="bbc-frecuencia-de-repeticion"
                  className="input-field"
                  value={reminderModal.repeatRule}
                  onChange={(e) => setReminderModal((m) => ({ ...m, repeatRule: e.target.value }))}
                >
                  <option value="ninguna">Solo una vez</option>
                  <option value="diaria">Todos los días (ej: vitaminas/baño)</option>
                  <option value="semanal">Semanal</option>
                  <option value="mensual">Mensual</option>
                </select>
              </div>

              <div>
                <label htmlFor="bbc-observaciones-o-notas" className="field-label">Observaciones o notas</label>
                <textarea id="bbc-observaciones-o-notas"
                  rows={2}
                  className="input-field"
                  value={reminderModal.notes}
                  onChange={(e) => setReminderModal((m) => ({ ...m, notes: e.target.value }))}
                  placeholder="Dosis, centro de salud o indicaciones pediátricas..."
                />
              </div>

              <div className="p-3 bg-secondary-container/20 rounded-xl border border-secondary/20 text-xs text-on-surface-variant flex items-start gap-2">
                <span>
                  Esta alarma se activará incluso si estás navegando en otra pestaña o fuera de la aplicación.
                </span>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setReminderModal((m) => ({ ...m, open: false }))}
                  className="btn-secondary flex-1 !py-3 font-semibold text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingReminder}
                  className="btn-primary flex-1 !py-3 font-semibold text-xs bg-secondary hover:bg-secondary/90 shadow-cloud-sm flex items-center justify-center gap-1.5"
                >
                  <span>{savingReminder ? 'Guardando...' : 'Activar Alarma'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PARA AGREGAR CONTROL PEDIÁTRICO */}
      {showControlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-secondary/20 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container mb-4">
              <h3 className="font-display font-bold text-base sm:text-lg text-on-surface flex items-center gap-2">
                <span>Nuevo Control Pediátrico</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowControlModal(false)}
                aria-label="Cerrar control pediátrico"
                className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <ModuleIcon name="close" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddControl} className="flex flex-col gap-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bbc-fecha-del-control" className="field-label">Fecha del control</label>
                  <input id="bbc-fecha-del-control"
                    type="date"
                    required
                    className="input-field"
                    value={controlForm.date}
                    onChange={(e) => setControlForm({ ...controlForm, date: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="bbc-edad-en-meses" className="field-label">Edad (en meses)</label>
                  <input id="bbc-edad-en-meses"
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    className="input-field"
                    value={controlForm.ageMonths}
                    onChange={(e) => setControlForm({ ...controlForm, ageMonths: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="bbc-peso-kg" className="field-label">Peso (kg)</label>
                  <input id="bbc-peso-kg"
                    type="number"
                    step="0.01"
                    min="1"
                    max="30"
                    required
                    placeholder="Ej: 4.5"
                    className="input-field"
                    value={controlForm.weightKg}
                    onChange={(e) => setControlForm({ ...controlForm, weightKg: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="bbc-talla-cm" className="field-label">Talla (cm)</label>
                  <input id="bbc-talla-cm"
                    type="number"
                    step="0.1"
                    min="30"
                    max="130"
                    required
                    placeholder="Ej: 56.5"
                    className="input-field"
                    value={controlForm.lengthCm}
                    onChange={(e) => setControlForm({ ...controlForm, lengthCm: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="bbc-pc-cm" className="field-label">PC (cm)</label>
                  <input id="bbc-pc-cm"
                    type="number"
                    step="0.1"
                    min="25"
                    max="60"
                    required
                    placeholder="Ej: 38.0"
                    className="input-field"
                    value={controlForm.headCircCm}
                    onChange={(e) => setControlForm({ ...controlForm, headCircCm: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="bbc-medico-o-pediatra" className="field-label">Médico o Pediatra</label>
                <input id="bbc-medico-o-pediatra"
                  type="text"
                  placeholder="Dr(a). Nombre"
                  className="input-field"
                  value={controlForm.doctorName}
                  onChange={(e) => setControlForm({ ...controlForm, doctorName: e.target.value })}
                />
              </div>

              <div>
                <label htmlFor="bbc-notas-u-observaciones-medica" className="field-label">Notas u observaciones médicas</label>
                <textarea id="bbc-notas-u-observaciones-medica"
                  rows="2"
                  placeholder="Recomendaciones de lactancia, vacunas, etc."
                  className="input-field"
                  value={controlForm.notes}
                  onChange={(e) => setControlForm({ ...controlForm, notes: e.target.value })}
                />
              </div>

              {/* Opción de programar alarma para el próximo control */}
              <div className="p-3 rounded-xl bg-secondary-container/20 border border-secondary/20 flex flex-col gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={controlForm.scheduleNext}
                    onChange={(e) => setControlForm({ ...controlForm, scheduleNext: e.target.checked })}
                    className="w-4 h-4 accent-secondary rounded"
                  />
                  <span className="font-bold text-xs text-on-surface">
                    Programar alarma para el próximo control
                  </span>
                </label>
                {controlForm.scheduleNext && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label htmlFor="bbc-fecha-proxima-cita" className="field-label">Fecha próxima cita</label>
                      <input id="bbc-fecha-proxima-cita"
                        type="date"
                        required={controlForm.scheduleNext}
                        className="input-field"
                        value={controlForm.nextDate}
                        onChange={(e) => setControlForm({ ...controlForm, nextDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <label htmlFor="bbc-hora" className="field-label">Hora</label>
                      <input id="bbc-hora"
                        type="time"
                        className="input-field"
                        value={controlForm.nextTime}
                        onChange={(e) => setControlForm({ ...controlForm, nextTime: e.target.value })}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowControlModal(false)}
                  className="btn-secondary flex-1 !py-3 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary flex-1 !py-3 text-xs font-semibold bg-secondary hover:bg-secondary/90 shadow-cloud-sm"
                >
                  {saving ? 'Guardando...' : 'Guardar Control'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PARA CONFIGURAR O EDITAR DATOS DE NACIMIENTO */}
      {showBirthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-secondary/20 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container mb-4">
              <h3 className="font-display font-bold text-base sm:text-lg text-on-surface flex items-center gap-2">
                <span>Ficha de Nacimiento del Bebé</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowBirthModal(false)}
                aria-label="Cerrar ficha de parto"
                className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <ModuleIcon name="close" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBirth} className="flex flex-col gap-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bbc-fecha-de-nacimiento" className="field-label">Fecha de Nacimiento</label>
                  <input id="bbc-fecha-de-nacimiento"
                    type="date"
                    required
                    className="input-field"
                    value={birthForm.birthDate}
                    onChange={(e) => setBirthForm({ ...birthForm, birthDate: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="bbc-hora-de-nacimiento" className="field-label">Hora de Nacimiento</label>
                  <input id="bbc-hora-de-nacimiento"
                    type="time"
                    className="input-field"
                    value={birthForm.birthTime}
                    onChange={(e) => setBirthForm({ ...birthForm, birthTime: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="bbc-peso-al-nacer-g" className="field-label">Peso al nacer (g)</label>
                  <input id="bbc-peso-al-nacer-g"
                    type="number"
                    min="500"
                    max="7000"
                    required
                    placeholder="3200"
                    className="input-field"
                    value={birthForm.birthWeightG}
                    onChange={(e) => setBirthForm({ ...birthForm, birthWeightG: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="bbc-talla-cm-2" className="field-label">Talla (cm)</label>
                  <input id="bbc-talla-cm-2"
                    type="number"
                    step="0.5"
                    min="25"
                    max="65"
                    required
                    placeholder="50"
                    className="input-field"
                    value={birthForm.birthLengthCm}
                    onChange={(e) => setBirthForm({ ...birthForm, birthLengthCm: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="bbc-pc-cm-2" className="field-label">PC (cm)</label>
                  <input id="bbc-pc-cm-2"
                    type="number"
                    step="0.5"
                    min="20"
                    max="45"
                    required
                    placeholder="34.5"
                    className="input-field"
                    value={birthForm.birthHeadCircCm}
                    onChange={(e) => setBirthForm({ ...birthForm, birthHeadCircCm: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bbc-tipo-de-parto" className="field-label">Tipo de Parto</label>
                  <select id="bbc-tipo-de-parto"
                    className="input-field"
                    value={birthForm.deliveryType}
                    onChange={(e) => setBirthForm({ ...birthForm, deliveryType: e.target.value })}
                  >
                    <option value="vaginal">Parto Vaginal / Natural</option>
                    <option value="cesarea">Cesárea</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="bbc-grupo-sanguineo" className="field-label">Grupo Sanguíneo</label>
                  <select id="bbc-grupo-sanguineo"
                    className="input-field"
                    value={birthForm.bloodType}
                    onChange={(e) => setBirthForm({ ...birthForm, bloodType: e.target.value })}
                  >
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="bbc-clinica-lugar-de-nacimiento" className="field-label">Clínica / Lugar de Nacimiento</label>
                <input id="bbc-clinica-lugar-de-nacimiento"
                  type="text"
                  placeholder="Ej: Clínica Materno Infantil"
                  className="input-field"
                  value={birthForm.birthPlace}
                  onChange={(e) => setBirthForm({ ...birthForm, birthPlace: e.target.value })}
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBirthModal(false)}
                  className="btn-secondary flex-1 !py-3 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary flex-1 !py-3 text-xs font-semibold bg-secondary hover:bg-secondary/90 shadow-cloud-sm"
                >
                  {saving ? 'Guardando...' : 'Guardar Ficha'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
