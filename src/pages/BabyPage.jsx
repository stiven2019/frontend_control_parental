import { useEffect, useState } from 'react';
import { localDay, todayStr } from '../utils/dates';
import { Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import { LoadingState, ErrorState } from '../components/States';
import { api, uploadFile, getFileUrl, getDirectMinioUrl } from '../api/client';
import { testAlarmSound, stopAlarmLoop } from '../utils/soundAlarm';
import { evaluateFetalHealth } from '../utils/healthEvaluations';
import { babyDate, hasBabyReading, weekOn } from '../utils/controls';
import FetalHealthModal from '../components/FetalHealthModal';
import ModuleIcon from '../components/ModuleIcons';
import { ClayIcon } from '../components/ui';
import { FetusOrb } from '../components/FetusViewer';

const SEX_LABELS = {
  nino: 'Niño',
  nina: 'Niña',
  sorpresa: '¡Será sorpresa!',
  desconocido: 'Aún no lo sabemos',
};

export default function BabyPage() {
  const [data, setData] = useState(null);
  const [controls, setControls] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [babyCareContent, setBabyCareContent] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetalModalOpen, setFetalModalOpen] = useState(false);

  // Edición del perfil del bebé
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [sex, setSex] = useState('desconocido');
  const [saving, setSaving] = useState(false);

  // Contador de pataditas del día
  const todayKey = todayStr();
  const [kicks, setKicks] = useState(() => {
    try {
      const saved = localStorage.getItem(`mibebe_kicks_${todayKey}`);
      return saved ? JSON.parse(saved) : { count: 0, lastKick: null };
    } catch {
      return { count: 0, lastKick: null };
    }
  });

  // Estado de reproducción de melodía prenatal
  const [isPlayingLullaby, setIsPlayingLullaby] = useState(false);

  const loadAllData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, controlsRes, photosRes, careRes] = await Promise.allSettled([
        api.getDashboard(),
        api.listControls(),
        api.listPhotos(),
        api.getBabyCare(),
      ]);

      if (dashRes.status === 'fulfilled') {
        setData(dashRes.value);
        setName(dashRes.value.baby?.provisionalName || '');
        setSex(dashRes.value.baby?.sex || 'desconocido');
      } else {
        throw new Error(dashRes.reason?.message || 'Error al cargar datos del bebé.');
      }

      if (controlsRes.status === 'fulfilled') {
        setControls(controlsRes.value?.items || []);
      }
      if (photosRes.status === 'fulfilled') {
        setPhotos(photosRes.value?.items || []);
      }
      if (careRes.status === 'fulfilled') {
        setBabyCareContent(careRes.value);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
    return () => {
      stopAlarmLoop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const photoUrl = await uploadFile(file, 'bebe');
      if (!photoUrl || photoUrl.startsWith('data:')) {
        throw new Error('No se pudo obtener una URL válida de MinIO para la foto del bebé.');
      }
      await api.updateBaby({ photoUrl });
      await loadAllData();
    } catch (err) {
      alert(err.message || 'No se pudo subir la foto.');
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.updateBaby({ provisionalName: name, sex });
      setEditing(false);
      await loadAllData();
    } catch (err) {
      alert(err.message || 'Error al guardar los cambios.');
    } finally {
      setSaving(false);
    }
  };

  // Manejo de pataditas
  const addKick = () => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
    const updated = {
      count: kicks.count + 1,
      lastKick: timeStr,
    };
    setKicks(updated);
    localStorage.setItem(`mibebe_kicks_${todayKey}`, JSON.stringify(updated));

    // Vibración suave de confirmación
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(60); } catch (_) {}
    }
  };

  const resetKicks = () => {
    if (window.confirm('¿Deseas reiniciar el conteo de pataditas de hoy?')) {
      const reset = { count: 0, lastKick: null };
      setKicks(reset);
      localStorage.setItem(`mibebe_kicks_${todayKey}`, JSON.stringify(reset));
    }
  };

  // Melodía prenatal
  const toggleLullaby = () => {
    if (isPlayingLullaby) {
      stopAlarmLoop();
      setIsPlayingLullaby(false);
    } else {
      testAlarmSound('melodia_bebe', 0.6);
      setIsPlayingLullaby(true);
      setTimeout(() => {
        setIsPlayingLullaby(false);
      }, 7000);
    }
  };

  if (loading) return <AppLayout><LoadingState label="Cargando la información de tu bebé..." /></AppLayout>;
  if (error) return <AppLayout><ErrorState message={error} onRetry={loadAllData} /></AppLayout>;
  if (!data) return null;

  const { status, weeklyDevelopment, baby, pregnancy } = data;

  // Filtrar ecografías registradas en el álbum
  const ultrasounds = photos.filter(
    (p) => p.category === 'ecografia' || p.category === 'barriga'
  );

  // Extraer información clínica del último control general y del bebé
  const latestControl = controls.length > 0
    ? [...controls].sort((a, b) => new Date(b.date) - new Date(a.date))[0]
    : null;

  const babyControls = controls.filter(hasBabyReading).sort((a, b) => babyDate(b).localeCompare(babyDate(a)));
  const latestBabyControl = babyControls[0] || null;

  const babyAssessment = latestBabyControl?.fetalAssessment || (latestBabyControl ? evaluateFetalHealth(
    { ...latestBabyControl, gestationalWeek: weekOn(latestBabyControl, babyDate(latestBabyControl), pregnancy?.lastMenstrualPeriod) },
    { week: status?.week, probableDeliveryDate: pregnancy?.probableDeliveryDate },
  ) : null);

  // Formatear FPP
  const fppFormatted = pregnancy?.probableDeliveryDate
    ? localDay(pregnancy.probableDeliveryDate).toLocaleDateString('es-CO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'No registrada';

  // Buscar hitos de la semana en la guía médica
  const currentWeekGuide = babyCareContent?.content?.find(
    (w) => Number(w.week) === Number(status.week)
  );

  const currentGestationalWeek = status?.week ? Number(status.week) : 0;
  const isCarnetUnlocked = !baby?.carnetLockedByAdmin && Boolean(baby?.isBorn || currentGestationalWeek >= 40);

  return (
    <AppLayout>
      <header className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="page-title">Mi Bebé en Gestación</h1>
          <p className="font-body text-sm text-on-surface-variant mt-1">
            Seguimiento prenatal exclusivo: desarrollo fetal intrauterino, pataditas en el vientre, FCF y ecografías.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Link
            to="/carnet-bebe"
            className="inline-flex items-center gap-1.5 min-h-11 pl-1.5 pr-4 rounded-full bg-white/85 border border-white text-on-surface font-body text-sm font-semibold shadow-cloud-sm hover:bg-white transition-colors"
            title={isCarnetUnlocked ? "Ir al carnet del bebé nacido" : "Bloqueado hasta la semana 40 o nacimiento"}
          >
            <ClayIcon name={isCarnetUnlocked ? 'carnet' : 'lock'} tone="aqua" size="sm" />
            <span className="hidden sm:inline">{isCarnetUnlocked ? 'Bebé Nacido' : 'Carnet (Sem 40)'}</span>
            <span className="sm:hidden">{isCarnetUnlocked ? 'Carnet' : 'Sem 40'}</span>
          </Link>
          <Link
            to="/album"
            className="inline-flex items-center gap-1.5 min-h-11 pl-1.5 pr-4 rounded-full bg-white/85 border border-white text-on-surface font-body text-sm font-semibold shadow-cloud-sm hover:bg-white transition-colors"
          >
            <ClayIcon name="camera" tone="rosa" size="sm" />
            <span>Álbum</span>
          </Link>
          <Link
            to="/controles"
            className="inline-flex items-center gap-1.5 min-h-11 pl-1.5 pr-4 rounded-full bg-white/85 border border-white text-on-surface font-body text-sm font-semibold shadow-cloud-sm hover:bg-white transition-colors"
          >
            <ClayIcon name="steth" tone="lila" size="sm" />
            <span>Controles</span>
          </Link>
        </div>
      </header>

      {/* TARJETA DE IDENTIDAD DEL BEBÉ EN GESTACIÓN */}
      <section className="glass p-5 sm:p-6 flex flex-col items-center text-center mb-6">
        <label className="relative w-32 h-32 rounded-full overflow-hidden bg-primary-container flex items-center justify-center mb-4 cursor-pointer border-4 border-white shadow-cloud hover:opacity-95 transition-opacity group" aria-label="Cambiar foto del bebé">
          {baby?.photoUrl ? (
            <img
              src={getFileUrl(baby.photoUrl)}
              alt="Bebé"
              className="w-full h-full object-cover"
              onError={(e) => {
                const target = e.currentTarget;
                if (!target.dataset.triedOriginal && baby.photoUrl && baby.photoUrl.startsWith('http')) {
                  target.dataset.triedOriginal = 'true';
                  target.src = baby.photoUrl;
                }
              }}
            />
          ) : (
            <FetusOrb week={status.week} bubbles={4} className="w-full h-full !animate-none" />
          )}
          <span className="absolute inset-0 bg-black/35 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity text-xs font-semibold">
            Cambiar foto
          </span>
          <input type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.heif" className="sr-only" onChange={handlePhoto} />
        </label>

        {editing ? (
          <div className="w-full max-w-xs flex flex-col gap-3">
            <div>
              <label className="field-label text-left">Nombre del bebé</label>
              <input
                className="input-field text-center"
                placeholder="Nombre provisional o definitivo"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label text-left">Sexo</label>
              <select className="input-field" value={sex} onChange={(e) => setSex(e.target.value)}>
                <option value="desconocido">Aún no lo sabemos</option>
                <option value="nina">Niña</option>
                <option value="nino">Niño</option>
                <option value="sorpresa">¡Será sorpresa!</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button onClick={save} disabled={saving} className="btn-primary flex-1">
                {saving ? 'Guardando...' : 'Guardar'}
              </button>
              <button onClick={() => setEditing(false)} className="btn-secondary flex-1">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 justify-center">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-on-surface">
                {baby?.provisionalName || 'Tu bebé en camino'}
              </h2>
              <button
                onClick={() => setEditing(true)}
                type="button"
                className="round-btn round-btn-sm text-primary"
                title="Editar datos del bebé"
                aria-label="Editar datos del bebé"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></svg>
              </button>
            </div>
            <p className="font-body text-sm font-semibold text-primary mt-1">
              {SEX_LABELS[baby?.sex] || SEX_LABELS.desconocido}
            </p>

            {/* Badges de gestación */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4 pt-4 border-t border-outline-variant/50 w-full max-w-md text-xs">
              <span className="pill-chip bg-primary-container text-on-primary-container font-semibold">
                Semana {status.week} (+{status.dayOfWeek} días)
              </span>
              <span className="pill-chip bg-secondary-container text-on-secondary-container font-semibold">
                {status.trimesterLabel}
              </span>
              <span className="pill-chip bg-tertiary-container text-on-tertiary-container font-semibold">
                {status.progressPercent}% del camino
              </span>
            </div>
          </>
        )}
      </section>

      {/* RESUMEN DE TIEMPO Y FECHA PROBABLE DE PARTO */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="glass p-3.5 flex flex-col items-center text-center">
          <ClayIcon name="hourglass" tone="rosa" size="sm" />
          <p className="text-xs text-on-surface-variant font-medium mt-1.5">Días restantes</p>
          <p className="font-display font-semibold text-base sm:text-lg text-primary">{status.daysRemaining} días</p>
        </div>
        <div className="glass p-3.5 flex flex-col items-center text-center">
          <ClayIcon name="calendar" tone="aqua" size="sm" />
          <p className="text-xs text-on-surface-variant font-medium mt-1.5">FPP estimada</p>
          <p className="font-display font-semibold text-sm text-on-surface leading-snug">{fppFormatted}</p>
        </div>
        <div className="glass p-3.5 flex flex-col items-center text-center">
          <ClayIcon name="sprout" tone="lila" size="sm" />
          <p className="text-xs text-on-surface-variant font-medium mt-1.5">Longitud fetal</p>
          <p className="font-display font-semibold text-base sm:text-lg text-secondary">{weeklyDevelopment.lengthCm} cm</p>
        </div>
        <div className="glass p-3.5 flex flex-col items-center text-center">
          <ClayIcon name="baby" tone="durazno" size="sm" />
          <p className="text-xs text-on-surface-variant font-medium mt-1.5">Peso fetal aprox.</p>
          <p className="font-display font-semibold text-base sm:text-lg text-tertiary">{weeklyDevelopment.weightG} g</p>
        </div>
      </section>

      {/* CRECIMIENTO Y TAMAÑO COMPARATIVO DE LA SEMANA */}
      <section className="glass p-5 sm:p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-3">
          <h2 className="section-title flex items-center gap-2.5">
            <ClayIcon name="sprout" tone="lila" size="sm" /> Tamaño y Desarrollo esta Semana
          </h2>
          <Link to="/mi-embarazo" className="text-sm text-primary hover:underline font-semibold whitespace-nowrap">
            Ver semana a semana
          </Link>
        </div>

        <div className="bg-white/80 p-4 rounded-[22px] border border-white flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left mb-3">
          <FetusOrb week={status.week} bubbles={3} beat={false} className="w-20 shrink-0" />
          <div>
            <h3 className="font-display font-semibold text-base sm:text-lg text-on-surface">
              Tu bebé tiene el tamaño aproximado de: <span className="text-primary capitalize font-bold">{weeklyDevelopment.size}</span>
            </h3>
            <p className="font-body text-sm text-on-surface-variant mt-1 leading-relaxed">
              {weeklyDevelopment.note}
            </p>
          </div>
        </div>

        {currentWeekGuide && (
          <div className="p-4 bg-white/70 rounded-[22px] border border-white text-sm text-on-surface-variant space-y-1">
            <p className="font-semibold text-on-surface flex items-center gap-1">
              {currentWeekGuide.title}
            </p>
            <p className="leading-relaxed">{currentWeekGuide.description}</p>
          </div>
        )}
      </section>

      {/* REGISTROS CLÍNICOS DEL BEBÉ EN CONTROLES MÉDICOS */}
      <section className="glass p-5 sm:p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-outline-variant/50">
          <div className="flex items-center gap-3">
            <ClayIcon name="steth" tone="aqua" />
            <div>
              <h3 className="font-display font-semibold text-base text-on-surface">
                Mediciones Clínicas y Salud del Bebé
              </h3>
              <p className="font-body text-xs text-on-surface-variant">
                Datos extraídos de ecografías y controles gestacionales del bebé.
              </p>
            </div>
          </div>
          <Link
            to="/controles?tab=bebe"
            className="btn-secondary !w-auto !py-2.5 !px-4 !text-sm gap-1.5 shrink-0"
          >
            <ModuleIcon name="plus" className="w-4 h-4" />
            <span>Nuevo Control Fetal</span>
          </Link>
        </div>

        {!latestBabyControl && !latestControl ? (
          <div className="flex flex-col items-center text-center py-6 px-4 bg-white/60 rounded-[22px] border border-white">
            <ClayIcon name="carnet" tone="lila" className="mb-3" />
            <p className="font-body text-sm text-on-surface-variant mb-4">
              Aún no has registrado controles médicos con frecuencia cardíaca fetal o peso ecográfico del bebé.
            </p>
            <Link to="/controles?tab=bebe" className="btn-primary !py-3 !px-5 !text-sm !w-auto">
              Registrar primer control del bebé
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Frecuencia Cardíaca Fetal Real */}
              <div className="p-3.5 rounded-[22px] bg-white/75 border border-white flex items-start gap-3">
                <ClayIcon name="heart" tone="rosa" size="sm" />
                <div>
                  <span className="text-xs font-semibold text-on-surface-variant">
                    FCF (Corazón del Bebé)
                  </span>
                  <p className="font-display font-semibold text-lg text-primary mt-0.5">
                    {latestBabyControl?.fetalHeartRate
                      ? `${latestBabyControl.fetalHeartRate} lpm`
                      : latestControl?.fetalHeartRate
                      ? `${latestControl.fetalHeartRate} lpm`
                      : 'No registrada'}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Rango normal de referencia: 120 - 160 latidos/min.
                  </p>
                </div>
              </div>

              {/* Peso Fetal Estimado */}
              <div className="p-3.5 rounded-[22px] bg-white/75 border border-white flex items-start gap-3">
                <ClayIcon name="baby" tone="aqua" size="sm" />
                <div>
                  <span className="text-xs font-semibold text-on-surface-variant">
                    Peso Fetal Estimado
                  </span>
                  <p className="font-display font-semibold text-lg text-secondary mt-0.5">
                    {latestBabyControl?.fetalWeightG
                      ? `${latestBabyControl.fetalWeightG} g`
                      : 'No registrado'}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    {babyAssessment ? `Percentil P${babyAssessment.percentile || 50} Hadlock` : 'Según ecografía obstétrica.'}
                  </p>
                </div>
              </div>

              {/* Altura Uterina */}
              <div className="p-3.5 rounded-[22px] bg-white/75 border border-white flex items-start gap-3">
                <ClayIcon name="pulse" tone="lila" size="sm" />
                <div>
                  <span className="text-xs font-semibold text-on-surface-variant">
                    Altura Uterina
                  </span>
                  <p className="font-display font-semibold text-lg text-on-surface mt-0.5">
                    {latestControl?.uterineHeightCm ? `${latestControl.uterineHeightCm} cm` : 'No registrada'}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Correlaciona con las semanas (+/- 2 cm).
                  </p>
                </div>
              </div>
            </div>

            {/* Banner de predicción si hay evaluación */}
            {babyAssessment && (
              <div className="w-full p-4 bg-primary-container/70 rounded-[22px] border border-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 overflow-hidden">
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-semibold text-on-primary-container">
                    Diagnóstico y Predicción de Salud Fetal
                  </span>
                  <h4 className="font-display font-semibold text-base text-on-surface mt-1">
                    {babyAssessment.predictionTitle}
                  </h4>
                  <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                    {babyAssessment.predictionSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFetalModalOpen(true)}
                  className="btn-primary !w-full sm:!w-auto !py-3 !px-5 !text-sm shrink-0 self-stretch sm:self-center whitespace-nowrap"
                >
                  <span>Ver Dictamen Fetal</span>
                </button>
              </div>
            )}

            {/* Último control del bebé y enlace a todos */}
            <div className="p-3.5 rounded-[22px] bg-white/75 border border-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
              <div>
                <span className="text-on-surface-variant">Último control:</span>{' '}
                <strong className="text-on-surface">
                  {latestControl?.date
                    ? new Date(`${typeof latestControl.date === 'string' && latestControl.date.includes('T') ? latestControl.date.split('T')[0] : latestControl.date}T00:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
                    : 'Sin controles'}
                </strong>{' '}
                {latestControl?.doctorName && `con Dr(a). ${latestControl.doctorName}`}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-on-surface-variant">
                  Total controles: <strong className="text-primary">{controls.length}</strong>
                </span>
                <Link to="/controles" className="text-primary font-semibold hover:underline">
                  Ver todos
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* GALERÍA DE ECOGRAFÍAS REGISTRADAS */}
      <section className="glass p-5 sm:p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-outline-variant/50">
          <div className="flex items-center gap-3">
            <ClayIcon name="image" tone="rosa" />
            <div>
              <h3 className="font-display font-semibold text-base text-on-surface">
                Ecografías y Fotos del Bebé ({ultrasounds.length})
              </h3>
              <p className="font-body text-xs text-on-surface-variant">
                Imágenes guardadas en el álbum en categorías de ecografía y vientre.
              </p>
            </div>
          </div>
          <Link to="/album" className="text-sm text-primary font-semibold hover:underline whitespace-nowrap">
            Ver Álbum Completo
          </Link>
        </div>

        {ultrasounds.length === 0 ? (
          <div className="flex flex-col items-center text-center py-6 px-4 bg-white/60 rounded-[22px] border border-dashed border-outline-variant">
            <ClayIcon name="camera" tone="rosa" className="mb-3" />
            <p className="font-body text-sm text-on-surface-variant mb-4">
              Aún no tienes ecografías subidas en tu Álbum.
            </p>
            <Link to="/album" className="btn-secondary !w-auto !py-3 !px-5 !text-sm">
              Subir primera ecografía
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ultrasounds.slice(0, 4).map((photo) => (
              <div key={photo.id} className="group relative rounded-[22px] overflow-hidden bg-black/5 aspect-square border-2 border-white shadow-cloud-sm">
                <img
                  src={getFileUrl(photo.imageUrl)}
                  alt={photo.description || 'Ecografía del bebé'}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.dataset.triedDirect && photo.imageUrl) {
                      target.dataset.triedDirect = 'true';
                      target.src = getDirectMinioUrl(photo.imageUrl);
                    }
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 text-white">
                  {photo.weekNumber && (
                    <span className="text-xs font-semibold bg-primary px-2 py-0.5 rounded-full">
                      Semana {photo.weekNumber}
                    </span>
                  )}
                  {photo.description && (
                    <p className="text-[11px] truncate mt-0.5 font-medium">{photo.description}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* CONTADOR INTERACTIVO DE PATADITAS Y ESTIMULACIÓN */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {/* Contador de Pataditas */}
        <div className="glass p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-2">
              <h3 className="section-title flex items-center gap-2.5">
                <ClayIcon name="baby" tone="rosa" size="sm" /> Contador de Pataditas de Hoy
              </h3>
              {kicks.count > 0 && (
                <button
                  type="button"
                  onClick={resetKicks}
                  className="min-h-10 px-2 text-sm text-on-surface-variant hover:text-error transition-colors"
                >
                  Reiniciar
                </button>
              )}
            </div>

            <p className="font-body text-sm text-on-surface-variant mb-4">
              Monitorear los movimientos activos del bebé brinda tranquilidad sobre su bienestar fetal diario.
            </p>

            <div className="flex items-center justify-around py-4 bg-white/80 rounded-[22px] border border-white mb-4">
              <div className="text-center">
                <span className="font-display font-semibold text-4xl text-primary block">
                  {kicks.count}
                </span>
                <span className="text-xs text-on-surface-variant font-medium">Movimientos hoy</span>
              </div>
              <div className="text-center border-l border-outline-variant/60 pl-4">
                <span className="font-display font-semibold text-base text-on-surface block">
                  {kicks.lastKick || 'Aún no registrada'}
                </span>
                <span className="text-xs text-on-surface-variant font-medium">Última patadita</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={addKick}
            className="btn-primary gap-2"
          >
            <ModuleIcon name="plus" className="w-5 h-5" />
            <span>Registrar Patadita Sentida</span>
          </button>
        </div>

        {/* Estimulación Prenatal Sonora */}
        <div className="glass p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-2">
              <h3 className="section-title flex items-center gap-2.5">
                <ClayIcon name="storybook" tone="aqua" size="sm" /> Estimulación Prenatal Sonora
              </h3>
              <span className="text-xs font-semibold text-secondary whitespace-nowrap">
                Oído desarrollado
              </span>
            </div>

            <p className="font-body text-sm text-on-surface-variant mb-4 leading-relaxed">
              Tu bebé ya puede percibir vibraciones y sonidos suaves desde el vientre. Escuchar melodías armónicas fomenta la relajación mutua.
            </p>

            <div className="p-4 bg-white/80 rounded-[22px] border border-white flex items-center gap-3 mb-4">
              <ClayIcon name="play" tone="aqua" />
              <div>
                <h4 className="font-display font-semibold text-sm text-on-surface">Melodía de Cuna Dulce</h4>
                <p className="text-xs text-on-surface-variant">Sintetizador suave y armónico para acercar al vientre.</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLullaby}
            aria-pressed={isPlayingLullaby}
            className={`w-full py-3.5 px-4 rounded-full font-body font-bold text-base flex items-center justify-center gap-2 shadow-cloud-sm transition-colors ${
              isPlayingLullaby
                ? 'bg-error text-white'
                : 'bg-secondary hover:bg-secondary/90 text-white'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true">{isPlayingLullaby ? <path d="M6 6h12v12H6z" /> : <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />}</svg>
            <span>{isPlayingLullaby ? 'Detener Melodía' : 'Reproducir Melodía de Cuna'}</span>
          </button>
        </div>
      </section>

      {/* Tarjeta de enlace al módulo independiente del Bebé Nacido */}
      <section className="glass mb-6 flex flex-col sm:flex-row items-center justify-between gap-4 p-5 sm:p-6">
        <div className="flex items-start gap-3.5 text-center sm:text-left flex-1 min-w-0">
          <ClayIcon name={isCarnetUnlocked ? 'carnet' : 'lock'} tone="aqua" size="lg" />
          <div>
            <span className={`pill-chip ${isCarnetUnlocked ? 'bg-secondary text-white' : 'bg-white text-on-surface-variant'} text-xs font-semibold mb-1.5 inline-block`}>
              {isCarnetUnlocked ? 'Módulo Activo' : 'Disponible en Semana 40 o Nacimiento'}
            </span>
            <h4 className="font-display font-semibold text-base text-on-surface">
              {isCarnetUnlocked ? 'Carnet de Salud Infantil' : '¿Tu bebé ya nació?'}
            </h4>
            <p className="font-body text-sm text-on-surface-variant mt-0.5 leading-relaxed max-w-xl">
              {isCarnetUnlocked
                ? 'Accede al Carnet de Salud Infantil para registrar sus medidas de nacimiento, monitorear el esquema de vacunas oficiales del PAI, las curvas antropométricas de la OMS y los controles pediátricos.'
                : 'El Carnet de Salud Infantil se habilitará automáticamente al cumplir la semana 40 de gestación. Si tu bebé ya nació antes de tiempo, puedes acceder para activarlo de inmediato.'}
            </p>
          </div>
        </div>
        <Link
          to="/carnet-bebe"
          className="!w-full sm:!w-auto py-3 px-5 rounded-full font-body font-bold text-sm whitespace-nowrap bg-secondary hover:bg-secondary/90 text-white shrink-0 shadow-cloud-sm inline-flex items-center justify-center"
        >
          <span>{isCarnetUnlocked ? 'Abrir Carnet Infantil' : 'Ver Estado / Activar Carnet'}</span>
        </Link>
      </section>

      <p className="font-body text-xs text-on-surface-variant text-center mb-6">
        Información educativa y de bitácora basada en tus registros. No sustituye una consulta médica obstétrica presencial.
      </p>

      {/* Modal de Dictamen y Pronóstico Fetal */}
      <FetalHealthModal
        isOpen={fetalModalOpen}
        onClose={() => setFetalModalOpen(false)}
        assessment={babyAssessment}
      />
    </AppLayout>
  );
}
