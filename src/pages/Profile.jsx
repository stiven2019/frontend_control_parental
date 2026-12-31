import { useEffect, useState } from 'react';
import PasswordCodeGate from '../components/PasswordCodeGate';
import { useNavigate, Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import { ClayIcon } from '../components/ui';
import { LoadingState } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useAlarm } from '../context/AlarmContext';
import { api, uploadFile, getFileUrl, getDirectMinioUrl } from '../api/client';
import SubscriptionModal from '../components/SubscriptionModal';
import ThemePicker from '../components/ThemePicker';
import ModuleIcon from '../components/ModuleIcons';
import { PAID_MODULES, PLAN_LABELS } from '../data/plans';
import { hasModuleAccess } from '../components/SubscriptionGuard';

function ChevronRight() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-on-surface-variant">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

export default function Profile() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [section, setSection] = useState('perfil');
  const [subModalOpen, setSubModalOpen] = useState(false);

  useEffect(() => {
    api.getDashboard().then(setDashboard).catch(() => setDashboard(false));
  }, []);

  const { user, logout, refreshUser, isFamilyLink, isFamilyMember, isPartnerLink } = useAuth();

  const handleAvatar = async (e) => {
    if (isFamilyLink) return;
    const file = e.target.files[0];
    if (!file) return;
    try {
      const avatarUrl = await uploadFile(file, 'perfil');
      if (!avatarUrl || avatarUrl.startsWith('data:')) {
        throw new Error('No se pudo obtener una URL válida de MinIO para el avatar.');
      }
      await api.updateMe({ avatarUrl });
      refreshUser();
    } catch (err) {
      alert(err.message || 'No se pudo subir la foto de perfil.');
    }
  };

  if (!user) return <AppLayout><LoadingState /></AppLayout>;

  if (isFamilyLink) {
    return (
      <AppLayout>
        <header className="mb-6">
          <h1 className="page-title">Mi perfil</h1>
          <p className="font-body text-xs text-on-surface-variant mt-0.5">
            Sesión de acompañamiento vinculada por código QR.
          </p>
        </header>

        <section className="card flex flex-col items-center text-center mb-6 p-6">
          <div className="w-24 h-24 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center mb-4 border-4 border-white shadow-cloud">
            <ModuleIcon name={isPartnerLink ? 'user' : 'family'} className="w-10 h-10" />
          </div>
          <h2 className="font-display text-xl font-semibold text-on-surface">
            {user.firstName}
          </h2>
          <span className="inline-flex mt-1 px-3 py-1 rounded-full text-xs font-semibold bg-primary-container text-on-primary-container">
            {isPartnerLink ? 'Papá / Pareja' : 'Familiar (Solo Lectura)'}
          </span>

          <div className="mt-5 p-4 rounded-2xl bg-surface-container/60 w-full text-left text-xs font-body text-on-surface-variant flex flex-col gap-2 border border-outline-variant/20">
            <p>
              <strong>Estado:</strong> Conectado a la app mediante código QR.
            </p>
            <p>
              <strong>Permisos:</strong>{' '}
              {isPartnerLink
                ? 'Acceso colaborativo para ver y subir fotos al Álbum, redactar en el Diario y ver el Desarrollo.'
                : 'Acceso de solo lectura para disfrutar de fotos del Álbum, cuenta regresiva y desarrollo del bebé.'}
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              * La administración de la cuenta y los datos médicos confidenciales son gestionados exclusivamente por la mamá.
            </p>
          </div>

          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="btn-secondary !w-full sm:!w-auto !py-2.5 !px-6 text-xs font-semibold mt-6 text-error"
          >
            Salir de la cuenta vinculada
          </button>
        </section>

        <div className="mb-6"><ThemePicker /></div>
      </AppLayout>
    );
  }

  const initial = (user.firstName || '?').trim().charAt(0).toUpperCase();
  const planShort = (PLAN_LABELS[user.plan] || 'Plan gratuito').replace(/\s*\(.*\)\s*$/, '');
  const tabs = [
    { id: 'perfil', label: 'Editar información' },
    { id: 'suscripcion', label: 'Mi suscripción' },
    { id: 'alarmas', label: 'Alarmas y sonido' },
    { id: 'apariencia', label: 'Apariencia' },
    { id: 'privacidad', label: 'Privacidad y seguridad' },
  ];

  return (
    <AppLayout>
      {/* Cabecera con degradado y avatar (diseño Nube suave) */}
      <section className="relative -mx-5 md:mx-0 -mt-2 mb-5 px-5 pt-6 pb-6 rounded-b-[44px] md:rounded-[36px] bg-gradient-to-br from-primary-container to-lilac-container text-on-primary-container flex flex-col items-center text-center">
        <label
          className="relative w-[84px] h-[84px] rounded-full overflow-hidden bg-white flex items-center justify-center cursor-pointer border-4 border-white shadow-cloud focus-within:ring-2 focus-within:ring-primary"
          title="Cambiar foto de perfil"
        >
          {user.avatarUrl ? (
            <img
              src={getFileUrl(user.avatarUrl)}
              alt="Foto de perfil"
              className="w-full h-full object-cover"
              onError={(e) => {
                const target = e.currentTarget;
                if (!target.dataset.triedDirect && user.avatarUrl) {
                  target.dataset.triedDirect = 'true';
                  target.src = getDirectMinioUrl(user.avatarUrl);
                  return;
                }
                target.style.display = 'none';
                if (target.nextElementSibling) {
                  target.nextElementSibling.classList.remove('hidden');
                  target.nextElementSibling.classList.add('flex');
                }
              }}
            />
          ) : (
            <span className="font-display text-[32px] font-semibold text-primary" aria-hidden="true">{initial}</span>
          )}
          <span className="hidden absolute inset-0 items-center justify-center bg-white font-display text-[32px] font-semibold text-primary" aria-hidden="true">{initial}</span>
          <input type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.heif" className="sr-only" aria-label="Cambiar foto de perfil" onChange={handleAvatar} />
        </label>
        <h1 className="page-title leading-tight mt-2.5 text-on-surface">{user.firstName} {user.lastName}</h1>
        <p className="font-body text-sm mt-1">
          {dashboard?.status?.week ? `Semana ${dashboard.status.week} · ` : ''}{planShort}
        </p>
        <p className="font-body text-xs mt-0.5 opacity-80 break-all">{user.email}</p>
      </section>

      <div className="flex flex-col gap-2 mb-5">
        <Link to="/papa" className="glass flex items-center gap-3.5 !rounded-[22px] px-4 py-3 text-on-surface active:scale-[0.99] transition-transform">
          <ClayIcon name="family" tone="rosa" size="sm" />
          <span className="flex-1 font-display text-base font-semibold">Papá y familia</span>
          <ChevronRight />
        </Link>
        <Link to="/recuerdo" className="glass flex items-center gap-3.5 !rounded-[22px] px-4 py-3 text-on-surface active:scale-[0.99] transition-transform">
          <ClayIcon name="heart" tone="lila" size="sm" />
          <span className="flex-1 font-display text-base font-semibold">Libro de recuerdos</span>
          <ChevronRight />
        </Link>
        <button type="button" onClick={() => setSection('privacidad')} className="glass flex items-center gap-3.5 !rounded-[22px] px-4 py-3 text-on-surface text-left active:scale-[0.99] transition-transform">
          <ClayIcon name="lock" tone="aqua" size="sm" />
          <span className="flex-1 font-display text-base font-semibold">Privacidad y seguridad</span>
          <ChevronRight />
        </button>
        <Link to="/soporte" className="glass flex items-center gap-3.5 !rounded-[22px] px-4 py-3 text-on-surface active:scale-[0.99] transition-transform">
          <ClayIcon name="help" tone="durazno" size="sm" />
          <span className="flex-1 font-display text-base font-semibold">Soporte</span>
          <ChevronRight />
        </Link>
      </div>

      <div className="fv-strip flex gap-2 mb-4 overflow-x-auto py-1 -mx-1 px-1" role="tablist" aria-label="Secciones del perfil">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={section === t.id}
            onClick={() => setSection(t.id)}
            className={`inline-flex items-center min-h-10 px-4 rounded-full text-sm font-semibold font-body whitespace-nowrap transition-colors ${section === t.id ? 'grad-primary shadow-cloud-sm' : 'bg-white/80 border border-white text-on-surface'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {section === 'perfil' && <EditProfileForm user={user} refreshUser={refreshUser} />}
      {section === 'suscripcion' && <SubscriptionSection user={user} onOpenModal={() => setSubModalOpen(true)} />}
      {section === 'alarmas' && <AlarmSettingsSection />}
      {section === 'apariencia' && <ThemePicker />}
      {section === 'privacidad' && <PrivacySection logout={logout} navigate={navigate} />}

      <button onClick={() => { logout(); navigate('/'); }} className="btn-ghost mt-6 text-error">
        Cerrar sesión
      </button>

      <SubscriptionModal
        isOpen={subModalOpen}
        onClose={() => setSubModalOpen(false)}
      />
    </AppLayout>
  );
}


function EditProfileForm({ user, refreshUser }) {
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [phone, setPhone] = useState(user.phone || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateMe({ firstName, lastName, phone });
      await refreshUser();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="card flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <div><label htmlFor="prf-nombre" className="field-label">Nombre</label><input id="prf-nombre" className="input-field" value={firstName} onChange={(e) => setFirstName(e.target.value)} /></div>
        <div><label htmlFor="prf-apellidos" className="field-label">Apellidos</label><input id="prf-apellidos" className="input-field" value={lastName} onChange={(e) => setLastName(e.target.value)} /></div>
      </div>
      <div><label htmlFor="prf-telefono" className="field-label">Teléfono</label><input id="prf-telefono" className="input-field" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
      <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Guardando...' : saved ? 'Guardado' : 'Guardar cambios'}</button>
    </form>
  );
}

function PrivacySection({ logout, navigate }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changeToken, setChangeToken] = useState(null);
  const [msg, setMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const changePassword = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await api.changePassword({ currentPassword, newPassword, changeToken });
      setMsg('Contraseña actualizada correctamente.');
      setCurrentPassword('');
      setNewPassword('');
      setChangeToken(null);
    } catch (err) {
      setMsg(err.message);
      if (/c[oó]digo/i.test(err.message || '')) setChangeToken(null);
    }
  };

  const deleteAccount = async () => {
    setDeleteError('');
    if (!deletePassword) {
      setDeleteError('Ingresa tu contraseña para confirmar.');
      return;
    }
    try {
      await api.deleteAccount(deletePassword);
      logout();
      navigate('/');
    } catch (err) {
      setDeleteError(err.message || 'No se pudo eliminar la cuenta.');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={changePassword} className="card flex flex-col gap-4">
        <h3 className="font-display text-lg font-semibold">Cambiar contraseña</h3>
        <PasswordCodeGate changeToken={changeToken} onVerified={(t) => { setMsg(''); setChangeToken(t); }}>
          <div><label htmlFor="prf-contrasena-actual" className="field-label">Contraseña actual</label><input id="prf-contrasena-actual" type="password" required className="input-field" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></div>
          <div><label htmlFor="prf-nueva-contrasena" className="field-label">Nueva contraseña</label><input id="prf-nueva-contrasena" type="password" required className="input-field" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
          <button type="submit" className="btn-secondary">Actualizar contraseña</button>
        </PasswordCodeGate>
        {msg && <p className="font-body text-sm text-on-surface-variant" role="status">{msg}</p>}
      </form>

      <div className="card">
        <h3 className="font-display text-lg font-semibold mb-2">Exportar información</h3>
        <p className="font-body text-sm text-on-surface-variant mb-4">Próximamente podrás exportar toda tu información en un archivo.</p>
        <button disabled className="btn-secondary opacity-50">Exportar mis datos</button>
      </div>

      <div className="card">
        <h3 className="font-display text-lg font-semibold mb-2">Términos y Tratamiento de Datos</h3>
        <p className="font-body text-sm text-on-surface-variant mb-4">
          Consulta las políticas de protección de datos personales (Ley 1581 de 2012), Habeas Data y condiciones de uso de Mi Bebé en Colombia.
        </p>
        <Link to="/terminos-y-condiciones" className="btn-secondary text-center block text-sm font-semibold !py-3">
          Ver Términos y Condiciones
        </Link>
      </div>

      <div className="card border border-error-container">
        <h3 className="font-display text-lg font-semibold mb-2 text-error">Eliminar cuenta</h3>
        <p className="font-body text-sm text-on-surface-variant mb-4">
          Esta acción es permanente y eliminará toda tu información: controles, medicamentos, álbum, diario y más.
        </p>
        {!confirmDelete ? (
          <button onClick={() => setConfirmDelete(true)} className="btn-ghost text-error">Eliminar mi cuenta</button>
        ) : (
          <div className="flex flex-col gap-3">
            <div>
              <label htmlFor="prf-confirma-con-tu-contrasena" className="field-label">Confirma con tu contraseña</label>
              <input id="prf-confirma-con-tu-contrasena" type="password" autoComplete="current-password" className="input-field" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
            </div>
            {deleteError && <p className="font-body text-sm text-error" role="alert">{deleteError}</p>}
            <div className="flex gap-2">
              <button onClick={deleteAccount} className="btn-primary bg-error">Sí, eliminar todo</button>
              <button onClick={() => { setConfirmDelete(false); setDeletePassword(''); setDeleteError(''); }} className="btn-secondary">Cancelar</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AlarmSettingsSection() {
  const {
    prefs,
    updatePrefs,
    tones,
    testSound,
    testAlarm,
    testBackgroundPush,
    testCountdown,
    hasNotificationPermission,
    requestNotificationPermission,
    isIOS,
    isStandalone,
  } = useAlarm();


  return (
    <div className="flex flex-col gap-4">
      {/* Tarjeta de Pruebas Rápidas */}
      <div className="card bg-primary-container/30 border border-primary/20 flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-on-surface flex items-center gap-2">
            <ModuleIcon name="bell" className="w-4 h-4" /> Alarmas y Recordatorios Activos
          </h3>
          <p className="font-body text-sm text-on-surface-variant mt-1">
            Tus recordatorios, tomas de medicamentos y controles médicos sonarán con audio en la app y te enviarán alertas al sistema operativo incluso si el navegador o la app están cerrados.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 w-full md:w-auto shrink-0">
          <button
            onClick={testAlarm}
            className="btn-outline shrink-0 !w-auto !py-2.5 !px-4 text-xs font-semibold flex items-center gap-1.5"
          >
            <ModuleIcon name="bell" className="w-4 h-4" /> Probar Alarma Ahora
          </button>
          <button
            onClick={() => testBackgroundPush(4)}
            disabled={Boolean(testCountdown)}
            className="btn-primary shrink-0 !w-auto !py-2.5 !px-4 text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            {testCountdown ? (
              <span>¡Cierra o minimiza! ({testCountdown}s)</span>
            ) : (
              <span>Probar fuera de la app</span>
            )}
          </button>
        </div>
      </div>


      {/* Tarjeta de Configuración de Sonido */}
      <div className="card flex flex-col gap-5">
        <h3 className="font-display text-lg font-semibold">Configuración de Audio y Notificaciones</h3>

        <label className="flex items-center justify-between gap-3 p-4 rounded-[22px] bg-white/70 border border-white cursor-pointer">
          <div>
            <span className="font-body font-semibold text-base text-on-surface block">Reproducir Alarma Sonora</span>
            <span className="font-body text-xs text-on-surface-variant">
              Emitir sonido continuo con melodía cuando se cumpla un evento o recordatorio
            </span>
          </div>
          <input
            type="checkbox"
            checked={prefs.soundEnabled}
            onChange={(e) => updatePrefs({ soundEnabled: e.target.checked })}
            className="w-6 h-6 accent-primary cursor-pointer"
          />
        </label>

        {/* Selección de Melodía */}
        <div>
          <p className="field-label">Tono de Alarma</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
            {tones.map((t) => (
              <div
                key={t.id}
                onClick={() => {
                  updatePrefs({ selectedTone: t.id });
                  testSound(t.id);
                }}
                className={`p-4 rounded-[22px] cursor-pointer transition-colors border flex items-center justify-between gap-3 ${
                  prefs.selectedTone === t.id
                    ? 'border-primary bg-primary-container/30 ring-2 ring-primary/40'
                    : 'border-white bg-white/70 hover:bg-white'
                }`}
              >
                <div>
                  <p className="font-body font-semibold text-sm text-on-surface">{t.name}</p>
                  <p className="font-body text-xs text-on-surface-variant mt-0.5">{t.description}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    testSound(t.id);
                  }}
                  className="w-10 h-10 shrink-0 rounded-full bg-white shadow-cloud-sm flex items-center justify-center hover:bg-primary hover:text-on-primary transition-colors"
                  title="Escuchar tono"
                  aria-label={`Escuchar tono ${t.name}`}
                >
                  <ModuleIcon name="bell" className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Volumen */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <label htmlFor="prf-volumen" className="field-label !mb-0">Volumen del Sonido</label>
            <span className="font-body text-sm font-semibold text-primary">{Math.round(prefs.volume * 100)}%</span>
          </div>
          <input
            id="prf-volumen"
            type="range"
            min="0.1"
            max="1.0"
            step="0.05"
            value={prefs.volume}
            onChange={(e) => updatePrefs({ volume: parseFloat(e.target.value) })}
            className="w-full accent-primary cursor-pointer h-2 bg-surface-container rounded-lg"
          />
        </div>

        {/* Anticipación */}
        <div>
          <label htmlFor="prf-aviso-previo" className="field-label">Aviso Previo</label>
          <select id="prf-aviso-previo"
            value={prefs.advanceNoticeMinutes}
            onChange={(e) => updatePrefs({ advanceNoticeMinutes: parseInt(e.target.value, 10) })}
            className="input-field mt-1"
          >
            <option value={0}>Solo al momento exacto</option>
            <option value={5}>5 minutos antes del evento</option>
            <option value={15}>15 minutos antes del evento (Recomendado)</option>
            <option value={30}>30 minutos antes del evento</option>
          </select>
        </div>

        {/* Notificaciones del Navegador y Segundo Plano */}
        <div className="p-4 rounded-[22px] bg-white/70 border border-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-body font-semibold text-sm text-on-surface">Notificaciones del Sistema y Segundo Plano (Push)</p>
            <p className="font-body text-xs text-on-surface-variant mt-0.5">
              Recibe avisos en la barra de tareas de tu PC, laptop o móvil incluso si tienes la aplicación minimizada o el navegador cerrado.
            </p>
          </div>
          {!hasNotificationPermission ? (
            <button
              type="button"
              onClick={requestNotificationPermission}
              className="btn-secondary !w-auto !py-2 !px-4 text-xs font-semibold shrink-0"
            >
              Permitir Notificaciones
            </button>
          ) : (
            <span className="pill-chip bg-secondary-container text-on-secondary-container text-xs shrink-0 flex items-center gap-1 self-start sm:self-auto">
              <ModuleIcon name="check" className="w-4 h-4" /> Alertas activas
            </span>
          )}
        </div>

        {/* Guía especial para iPhone / iPad (iOS Safari) */}
        {isIOS && !isStandalone && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
            <span className="shrink-0"><ModuleIcon name="user" className="w-5 h-5" /></span>
            <div className="text-xs text-on-surface">
              <p className="font-semibold text-amber-700 dark:text-amber-300">
                Activación en iPhone y iPad (Apple iOS):
              </p>
              <p className="mt-1 text-on-surface-variant leading-relaxed">
                Apple exige que la aplicación esté añadida a la pantalla de inicio para entregar alertas con Safari cerrado. Pulsa el botón <b>Compartir (icono ⎋)</b> en la barra inferior de Safari y selecciona <b>"Agregar al inicio"</b>. ¡Luego abre la app desde tu pantalla de inicio y activa las notificaciones!
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SubscriptionSection({ user, onOpenModal }) {
  const [testingAlert, setTestingAlert] = useState(false);
  const [testResult, setTestResult] = useState('');

  const planNames = { ...PLAN_LABELS, free: 'Plan Gratuito Permanente' };

  const planName = planNames[user?.plan] || `Plan ${user?.plan || 'Gratuito'}`;
  const isVip = Boolean(user?.isVip);
  const isExpiringSoon = Boolean(user?.isSubscriptionExpiringSoon);
  const daysLeft = user?.daysUntilSubscriptionExpires;

  const handleTestAlert = async () => {
    setTestingAlert(true);
    setTestResult('');
    try {
      const res = await api.testSubscriptionAlert();
      setTestResult(res?.message || 'Alerta enviada exitosamente a tu correo.');
    } catch (err) {
      alert(err.message || 'No se pudo enviar la alerta de prueba.');
    } finally {
      setTestingAlert(false);
      setTimeout(() => setTestResult(''), 6000);
    }
  };

  return (
    <div className="card space-y-6 p-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-outline-variant/30">
        <div>
          <span className="text-xs font-bold text-primary">
            Gestión de Suscripción
          </span>
          <h3 className="font-display text-xl font-semibold text-on-surface mt-0.5">
            Estado de tu Plan Mi Bebé
          </h3>
          <p className="font-body text-xs text-on-surface-variant mt-1">
            Revisa la vigencia de tu plan, módulos activos y alertas automáticas.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenModal}
          className="btn-primary !py-2.5 !px-5 text-xs font-semibold self-start sm:self-auto shadow-cloud"
        >
          <ModuleIcon name="gem" className="w-4 h-4" />
          <span>Ver Planes y Renovar</span>
        </button>
      </div>

      {/* Alerta de prueba enviada */}
      {testResult && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <ModuleIcon name="check" className="w-4 h-4" />
          <span>{testResult}</span>
        </div>
      )}

      {/* Tarjeta del Plan Actual */}
      <div className="p-5 rounded-2xl bg-surface-container/50 border border-outline-variant/30 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-on-surface-variant">
              Tu Plan Actual
            </span>
            <h4 className="font-display text-lg font-semibold text-on-surface mt-0.5">
              {planName}
            </h4>
          </div>

          <div>
            {isVip ? (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                Acceso VIP Ilimitado
              </span>
            ) : isExpiringSoon ? (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 animate-pulse">
                Vence en {daysLeft} días (Alerta al correo)
              </span>
            ) : user?.plan && user?.plan !== 'free' ? (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                Suscripción Activa
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800">
                Plan Gratuito
              </span>
            )}
          </div>
        </div>

        {/* Modulos incluidos en el plan */}
        <div className="pt-2">
          <span className="text-xs font-bold text-on-surface-variant block mb-2">
            Modulos de tu plan
          </span>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PAID_MODULES.map((m) => {
              const active = hasModuleAccess(user, m.key);
              return (
                <li
                  key={m.key}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-body ${
                    active ? 'bg-white border-outline-variant/20 text-on-surface' : 'bg-surface-container/40 border-transparent text-on-surface-variant'
                  }`}
                >
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${active ? 'bg-primary-container text-primary' : 'bg-surface-container text-on-surface-variant'}`}>
                    <ModuleIcon name={active ? m.icon : 'lock'} className="w-4 h-4" />
                  </span>
                  <span className="flex-1 font-semibold">{m.label}</span>
                  {m.isNew && (
                    <span className="px-1.5 py-0.5 rounded-full text-xs font-bold bg-lilac-container text-on-surface">Nuevo</span>
                  )}
                  <span className={`text-xs font-bold ${active ? 'text-secondary' : 'text-on-surface-variant'}`}>
                    {active ? 'Activo' : 'Bloqueado'}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Detalles de fecha de vencimiento y alerta */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs font-body">
          <div className="p-3 bg-white rounded-xl border border-outline-variant/20">
            <span className="text-xs text-on-surface-variant block font-semibold">
              Fecha de Vencimiento:
            </span>
            <span className="text-sm font-bold text-on-surface mt-0.5 block">
              {user?.subscriptionExpiresAt
                ? new Date(user.subscriptionExpiresAt).toLocaleDateString('es-CO', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    timeZone: 'America/Bogota',
                  })
                : isVip
                ? 'Vitalicia / VIP'
                : 'Sin fecha de expiración'}
            </span>
          </div>

          <div className="p-3 bg-white rounded-xl border border-outline-variant/20">
            <span className="text-xs text-on-surface-variant block font-semibold">
              Alerta Preventiva al Correo:
            </span>
            <span className="text-xs font-medium text-on-surface mt-0.5 block">
              Se envía a <strong>{user?.email}</strong> exactamente <strong>7 días antes</strong> de vencer.
            </span>
          </div>
        </div>
      </div>

      {/* Explicación de políticas y botón de prueba */}
      <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/60 text-xs font-body text-amber-950 space-y-2">
        <div className="flex items-center gap-2 font-bold text-sm">
          <ModuleIcon name="bell" className="w-4 h-4" />
          <span>Aviso automático a tu correo electrónico</span>
        </div>
        <p className="leading-relaxed text-xs text-amber-900">
          Para que nunca te preocupes por perder el acceso a los registros médicos de tu bebé, ecografías o notas íntimas, nuestro sistema revisa automáticamente tu cuenta y te envía una alerta <strong>1 semana antes</strong> para que renueves cómodamente por Nequi o Daviplata.
        </p>

        <div className="pt-2 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={testingAlert}
            onClick={handleTestAlert}
            className="px-3.5 py-1.5 rounded-full bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 transition-colors shadow-2xs flex items-center gap-1.5"
          >
            <ModuleIcon name="info" className="w-4 h-4" />
            <span>{testingAlert ? 'Enviando...' : 'Enviar correo de prueba a mi email'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}


