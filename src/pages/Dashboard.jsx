import { useEffect, useState } from 'react';
import { localDay } from '../utils/dates';
import { currentOccurrence } from '../utils/recurrence';
import { Link, useNavigate } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import { FetusOrb } from '../components/FetusViewer';
import { ClayIcon, WeekDial } from '../components/ui';
import MemoryCard from '../components/MemoryCard';
import ModuleIcon from '../components/ModuleIcons';
import { LoadingState, ErrorState } from '../components/States';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { hasModuleAccess } from '../components/SubscriptionGuard';
import SubscriptionModal from '../components/SubscriptionModal';

// Cada accion usa un icono de arcilla en el tono de su grupo (v2 Aurora)
const T = {
  pink: 'rosa',
  mint: 'aqua',
  blue: 'lila',
  peach: 'durazno',
  lilac: 'lila',
};

const OWNER_QUICK_ACTIONS = [
  { to: '/ejercicios', label: 'Ejercicios del parto', icon: 'play', bg: T.blue, moduleKey: 'ejercicios' },
  { to: '/cuentos', label: 'Cuentos para soñar', icon: 'storybook', bg: T.lilac },
  { to: '/recuerdo', label: 'Libro de recuerdos', icon: 'heart', bg: T.pink, moduleKey: 'recuerdo' },
  { to: '/papa', label: 'Papá y Familia', icon: 'family', bg: T.lilac, moduleKey: 'papa' },
  { to: '/album', label: 'Álbum de Fotos', icon: 'camera', bg: T.mint, moduleKey: 'album' },
  { to: '/controles-bebe', label: 'Control del Bebé', icon: 'baby', bg: T.peach, moduleKey: 'control_medico' },
  { to: '/controles', label: 'Control prenatal (Mamá)', icon: 'steth', bg: T.blue, moduleKey: 'control_medico' },
  { to: '/carnet-bebe', label: 'Carnet Bebé Nacido', icon: 'carnet', bg: T.mint, moduleKey: 'carnet_bebe' },
  { to: '/bienestar-emocional', label: 'Test Emocional', icon: 'mind', bg: T.pink, moduleKey: 'test_emocional' },
  { to: '/medicamentos', label: 'Medicamentos (Gratis)', icon: 'pill', bg: T.lilac },
  { to: '/recordatorios', label: 'Recordatorios', icon: 'bell', bg: T.peach, moduleKey: 'recordatorios' },
  { to: '/documentos', label: 'Documentos', icon: 'folder', bg: T.blue, moduleKey: 'documentos' },
  { to: '/diario', label: 'Diario', icon: 'book', bg: T.pink, moduleKey: 'diario' },
  { to: '/sintomas', label: 'Síntomas (Gratis)', icon: 'pulse', bg: T.mint },
  { to: '/guia-desarrollo', label: 'Guía desarrollo (Gratis)', icon: 'sprout', bg: T.peach },
  { to: '/alimentos', label: 'Alimentos (Gratis)', icon: 'food', bg: T.pink },
  { to: '/soporte', label: 'Soporte', icon: 'help', bg: T.blue },
];

const FAMILIA_QUICK_ACTIONS = [
  { to: '/album', label: 'Álbum (Fotos)', icon: 'camera', bg: T.mint },
  { to: '/guia-desarrollo', label: 'Desarrollo Fetal', icon: 'sprout', bg: T.peach },
  { to: '/cuenta-regresiva', label: 'Cuenta Regresiva', icon: 'hourglass', bg: T.pink },
  { to: '/alimentos', label: 'Alimentos', icon: 'food', bg: T.peach },
  { to: '/soporte', label: 'Soporte', icon: 'help', bg: T.lilac },
];

const PAPA_QUICK_ACTIONS = [
  { to: '/ejercicios', label: 'Ejercicios para papá', icon: 'play', bg: T.blue, moduleKey: 'ejercicios' },
  { to: '/cuentos', label: 'Cuentos para soñar', icon: 'storybook', bg: T.lilac },
  { to: '/album', label: 'Álbum (Fotos)', icon: 'camera', bg: T.mint },
  { to: '/diario', label: 'Diario de Recuerdos', icon: 'book', bg: T.pink },
  { to: '/guia-desarrollo', label: 'Desarrollo Fetal', icon: 'sprout', bg: T.peach },
  { to: '/cuenta-regresiva', label: 'Cuenta Regresiva', icon: 'hourglass', bg: T.lilac },
  { to: '/papa', label: 'Perfil de Papá', icon: 'user', bg: T.pink },
  { to: '/alimentos', label: 'Alimentos', icon: 'food', bg: T.peach },
  { to: '/soporte', label: 'Soporte', icon: 'help', bg: T.lilac },
];

export default function Dashboard() {
  const { user, isFamilyLink, isFamilyMember, isPartnerLink } = useAuth();
  const quickActions = isFamilyMember 
    ? FAMILIA_QUICK_ACTIONS 
    : isPartnerLink 
    ? PAPA_QUICK_ACTIONS 
    : OWNER_QUICK_ACTIONS;
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [selectedLockedModule, setSelectedLockedModule] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      if (err.needsSetup) {
        navigate('/configuracion-inicial');
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleActionClick = (e, action) => {
    if (action.moduleKey && !hasModuleAccess(user, action.moduleKey)) {
      e.preventDefault();
      setSelectedLockedModule(action.moduleKey);
      setSubModalOpen(true);
    }
  };

  const isModuleLocked = (moduleKey) => {
    if (!moduleKey) return false;
    return !hasModuleAccess(user, moduleKey);
  };

  if (loading) return <AppLayout><LoadingState label="Cargando tu embarazo..." /></AppLayout>;
  if (error) return <AppLayout><ErrorState message={error} onRetry={load} /></AppLayout>;
  if (!data) return null;

  const { status, weeklyDevelopment, upcomingReminders, nextControl } = data;
  const fpp = localDay(data.pregnancy.probableDeliveryDate).toLocaleDateString('es-CO', {
    day: 'numeric', month: 'long', year: 'numeric',
  });

  const isTestEmocionalLocked = isModuleLocked('test_emocional');
  const isFreePlan = (user?.plan === 'free' || !user?.plan) && !user?.isVip;
  const isExpiringSoon = !user?.isVip && user?.subscriptionExpiresAt && (() => {
    const diff = Math.ceil((new Date(user.subscriptionExpiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diff > 0 && diff <= 7;
  })();
  const isSubExpired = !user?.isVip && user?.subscriptionExpiresAt && (new Date(user.subscriptionExpiresAt).getTime() < Date.now());
  const daysLeft = user?.subscriptionExpiresAt ? Math.ceil((new Date(user.subscriptionExpiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;

  return (
    <AppLayout>
      <header className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="page-title">Hola, {user?.firstName}</h1>
          <p className="font-body text-on-surface-variant mt-1">
            {isFamilyMember
              ? 'Acompañando a la familia en este hermoso camino (Solo Lectura).'
              : isPartnerLink
              ? 'Acompañando a mamá y al bebé en cada etapa.'
              : 'Tu bebé está creciendo cada día.'}
          </p>
        </div>

        {!isFamilyLink && (
          <button
            type="button"
            onClick={() => {
              setSelectedLockedModule(null);
              setSubModalOpen(true);
            }}
            className="inline-flex items-center gap-2 min-h-11 pl-1.5 pr-4 rounded-full bg-white/85 border border-white text-on-surface font-body text-sm font-semibold shadow-cloud-sm hover:bg-white transition-colors self-start sm:self-auto"
          >
            <ClayIcon name="gem" tone="lila" size="sm" />
            <span>{isFreePlan ? 'Planes Mensuales' : 'Gestionar Plan'}</span>
          </button>
        )}
      </header>

      {/* Alerta Preventiva: Vencimiento en 1 semana (7 días) */}
      {isExpiringSoon && !isFamilyLink && (
        <div className="mb-6 p-4 rounded-[22px] bg-amber-50/90 border border-amber-200 text-amber-900 text-xs font-body flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-cloud-sm animate-fade-in" role="status">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center shrink-0"><ModuleIcon name="alert" className="w-5 h-5" /></span>
            <div>
              <strong className="font-display text-sm font-semibold text-amber-950 block">
                Tu suscripción a Mi Bebé vence en {daysLeft} días
              </strong>
              <p className="text-xs text-amber-800 mt-0.5">
                Te enviamos un aviso preventivo a tu correo ({user?.email}). Renueva para mantener tu acceso continuo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedLockedModule(null);
              setSubModalOpen(true);
            }}
            className="btn-primary !w-auto !py-2.5 !px-5 !text-sm shrink-0"
          >
            Renovar ahora
          </button>
        </div>
      )}

      {/* Alerta de Suscripción Vencida */}
      {isSubExpired && !isFamilyLink && (
        <div className="mb-6 p-4 rounded-[22px] bg-rose-50/90 border border-rose-200 text-rose-900 text-xs font-body flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-cloud-sm animate-fade-in" role="status">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-rose-100 text-rose-800 flex items-center justify-center shrink-0"><ModuleIcon name="hourglass" className="w-5 h-5" /></span>
            <div>
              <strong className="font-display text-sm font-semibold text-rose-950 block">
                Tu suscripción mensual a Mi Bebé ha vencido
              </strong>
              <p className="text-xs text-rose-800 mt-0.5">
                Tus ecografías y datos médicos continúan guardados de forma segura. Renueva tu plan para reactivar todos tus módulos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedLockedModule(null);
              setSubModalOpen(true);
            }}
            className="btn-primary !w-auto !py-2.5 !px-5 !text-sm shrink-0"
          >
            Reactivar plan
          </button>
        </div>
      )}

      {/* Tarjeta principal: dial de semanas con el bebé animado al centro */}
      <section className="glass p-5 sm:p-7 mb-6 grid md:grid-cols-[minmax(0,320px)_1fr] gap-6 items-center" aria-label="Tu embarazo">
        <WeekDial current={status.week} total={40} size={300} className="w-full">
          <FetusOrb week={status.week} bubbles={4} className="w-[46%] mb-1.5" />
          <span className="font-display text-lg font-semibold leading-tight">Semana {status.week}</span>
          <span className="font-body text-xs text-on-surface-variant">+ {status.dayOfWeek} días</span>
        </WeekDial>

        <div className="flex flex-col gap-4 min-w-0">
          <div>
            <p className="font-body text-sm text-on-surface-variant">{status.progressPercent}% del camino</p>
            <h2 className="font-display text-2xl font-semibold mt-0.5">{status.trimesterLabel}</h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[22px] bg-white/80 border border-white p-3.5 flex items-center gap-3 min-w-0">
              <ClayIcon name="hourglass" tone="rosa" size="sm" />
              <div className="min-w-0">
                <p className="font-body text-xs text-on-surface-variant">Faltan</p>
                <p className="font-display text-base font-semibold truncate">{status.daysRemaining} días</p>
              </div>
            </div>
            <div className="rounded-[22px] bg-white/80 border border-white p-3.5 flex items-center gap-3 min-w-0">
              <ClayIcon name="calendar" tone="aqua" size="sm" />
              <div className="min-w-0">
                <p className="font-body text-xs text-on-surface-variant">FPP</p>
                <p className="font-display text-sm font-semibold leading-snug">{fpp}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {!isModuleLocked('album') && <MemoryCard linkToAlbum />}

      {/* Desarrollo semanal */}
      <section className="glass p-5 sm:p-6 mb-6">
        <div className="flex items-center gap-3 mb-3">
          <ClayIcon name="sprout" tone="durazno" />
          <h2 className="section-title">Desarrollo semanal</h2>
        </div>
        <p className="font-body text-base mb-4">
          Esta semana tu bebé tiene aproximadamente el tamaño de{' '}
          <strong>{weeklyDevelopment.size}</strong>.
        </p>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="rounded-[22px] bg-white/80 border border-white py-3 text-center">
            <p className="text-xs text-on-surface-variant">Longitud aprox.</p>
            <p className="font-display font-semibold">{weeklyDevelopment.lengthCm} cm</p>
          </div>
          <div className="rounded-[22px] bg-white/80 border border-white py-3 text-center">
            <p className="text-xs text-on-surface-variant">Peso aprox.</p>
            <p className="font-display font-semibold">{weeklyDevelopment.weightG} g</p>
          </div>
        </div>
        <p className="font-body text-sm text-on-surface-variant mb-4">{weeklyDevelopment.note}</p>
        <Link
          to="/mi-embarazo"
          onClick={(e) => handleActionClick(e, { moduleKey: 'embarazo_timeline' })}
          className="btn-secondary gap-2"
        >
          <span>Ver desarrollo completo</span>
          {isModuleLocked('embarazo_timeline') && <span title="Requiere suscripción"><ModuleIcon name="lock" className="w-4 h-4" /><span className="sr-only">Requiere suscripción</span></span>}
        </Link>
      </section>

      {/* Bienestar Emocional Materno (Solo visible para Mamá) */}
      {!isFamilyLink && (
        <section className="glass p-5 sm:p-6 mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-center sm:text-left">
            <ClayIcon name="mind" tone="lila" />
            <div>
              <div className="flex items-center gap-2 justify-center sm:justify-start flex-wrap">
                <h3 className="font-display text-base font-semibold text-on-surface">
                  ¿Cómo te sientes hoy, mamá?
                </h3>
                {isTestEmocionalLocked && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary text-on-primary">
                    <ModuleIcon name="lock" className="w-3 h-3" /> Suscripción
                  </span>
                )}
              </div>
              <p className="font-body text-sm text-on-surface-variant mt-0.5 leading-relaxed">
                Evalúa tu estado emocional en 2 minutos y accede a tips asertivos para soltar culpas y cultivar calma.
              </p>
            </div>
          </div>
          {isTestEmocionalLocked ? (
            <button
              type="button"
              onClick={() => {
                setSelectedLockedModule('test_emocional');
                setSubModalOpen(true);
              }}
              className="btn-primary !w-full sm:!w-auto !py-3 !px-5 !text-sm shrink-0 gap-1.5"
            >
              <ModuleIcon name="lock" className="w-4 h-4" />
              <span>Desbloquear Test</span>
            </button>
          ) : (
            <Link
              to="/bienestar-emocional"
              className="btn-primary !w-full sm:!w-auto !py-3 !px-5 !text-sm shrink-0"
            >
              Hacer Test Emocional
            </Link>
          )}
        </section>
      )}

      {/* Próximos eventos */}
      {(nextControl || upcomingReminders?.length > 0) && (
        <section className="mb-6">
          <h3 className="section-title mb-3">Próximamente</h3>
          <div className="flex flex-col gap-3">
            {nextControl?.nextAppointment && (
              <EventRow icon="steth" tint={T.blue} title="Próximo control médico" subtitle={nextControl.doctorName} date={nextControl.nextAppointment} />
            )}
            {upcomingReminders?.map((r) => (
              <EventRow key={r.id} icon="bell" tint={T.peach} title={r.title} subtitle={r.notes} date={currentOccurrence(r).date} />
            ))}
          </div>
        </section>
      )}

      {/* Acciones rápidas */}
      <section>
        <h3 className="section-title mb-3">Acciones rápidas</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {quickActions.map((a) => {
            const isSubLocked = isModuleLocked(a.moduleKey);
            const isGestationLocked = a.to === '/carnet-bebe' && (!Boolean(data?.baby?.isBorn || (data?.status?.week && Number(data.status.week) >= 40)) || Boolean(data?.baby?.carnetLockedByAdmin));
            const locked = isSubLocked || isGestationLocked;

            return (
              <Link
                key={a.to}
                to={a.to}
                onClick={(e) => {
                  if (isSubLocked) {
                    handleActionClick(e, a);
                  }
                  // Si solo es bloqueo gestacional, permite navegar para ver la pantalla de estado y activación
                }}
                className="relative glass flex flex-col items-center gap-2.5 p-4 sm:p-5 hover:shadow-cloud transition-shadow"
              >
                {locked && (
                  <span
                    className={`absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center bg-white shadow-cloud-sm ${
                      isGestationLocked ? 'text-amber-700' : 'text-primary'
                    }`}
                    title={isGestationLocked ? 'Se habilita en semana 40 o nacimiento' : 'Plan requerido'}
                  >
                    <ModuleIcon name="lock" className="w-3.5 h-3.5" />
                  </span>
                )}
                <ClayIcon name={a.icon} tone={a.bg} size="lg" />
                <span className="font-body text-sm font-semibold text-center leading-snug">
                  {a.label}
                </span>
                {isGestationLocked ? (
                  <span className="text-xs text-amber-800 font-semibold">
                    Sem. 40 o nacido
                  </span>
                ) : locked ? (
                  <span className="text-xs text-primary font-semibold">
                    Plan requerido
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Modal de planes de suscripción */}
      <SubscriptionModal
        isOpen={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        requestedModule={selectedLockedModule}
      />
    </AppLayout>
  );
}

function EventRow({ icon, tint, title, subtitle, date }) {
  // 'AAAA-MM-DD' como dia calendario local (new Date('AAAA-MM-DD') es medianoche UTC => dia anterior en Colombia)
  const formatted = localDay(date).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  return (
    <div className="glass p-4 flex items-center gap-4">
      <ClayIcon name={icon} tone={tint} />
      <div className="flex-1 min-w-0">
        <p className="font-body text-sm font-semibold truncate">{title}</p>
        {subtitle && <p className="font-body text-xs text-on-surface-variant truncate">{subtitle}</p>}
      </div>
      <span className="shrink-0 px-3 py-1.5 rounded-full bg-primary-container text-on-primary-container font-body text-xs font-semibold">{formatted}</span>
    </div>
  );
}
