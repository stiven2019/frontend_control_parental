import { useEffect } from 'react';
import ModuleIcon from '../ModuleIcons';

// Secciones del panel: el título de cada pantalla sale de aquí
export const ADMIN_GROUPS = [
  { label: 'Resumen', items: [
    { id: 'metrics', label: 'Resumen general', icon: 'chart', hint: 'Cómo va la plataforma hoy' },
    { id: 'advanced_metrics', label: 'Métricas avanzadas', icon: 'pulse', hint: 'Embarazos, conversión y medios de pago' },
    { id: 'activity', label: 'Actividad en la app', icon: 'hourglass', hint: 'Qué módulos se usan y por cuánto tiempo' },
  ] },
  { label: 'Usuarias', items: [
    { id: 'users', label: 'Cuentas y carnet', icon: 'family', hint: 'Accesos, planes y carnet del bebé' },
  ] },
  { label: 'Finanzas', items: [
    { id: 'earnings', label: 'Ganancias', icon: 'money', hint: 'Ingresos por periodo y por plan' },
    { id: 'payments', label: 'Comprobantes de pago', icon: 'carnet', hint: 'Pagos registrados' },
  ] },
  { label: 'Contenido', items: [
    { id: 'foods', label: 'Alimentos', icon: 'food', hint: 'Guía para el bebé y para la mamá' },
    { id: 'exercises', label: 'Videos de ejercicios', icon: 'play', hint: 'Preparación para el parto' },
  ] },
  { label: 'Comunicación', items: [
    { id: 'memories', label: 'Recuerdos del álbum', icon: 'camera', hint: 'Avisos con las fotos de cada familia' },
    { id: 'emails', label: 'Correos', icon: 'mail', hint: 'Mensajes a una persona o a un grupo' },
  ] },
  { label: 'Cuenta', items: [
    { id: 'account', label: 'Mi cuenta', icon: 'user', hint: 'Tus datos y tu contraseña' },
  ] },
];

export const adminSection = (id) => ADMIN_GROUPS.flatMap((g) => g.items).find((i) => i.id === id);

export default function AdminSidebar({ user, activeTab, onSelect, open, onClose, counts = {}, prematureCount, onPremature, onSync, syncing, onLogout }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-[rgba(31,26,46,.35)] md:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        id="admin-menu"
        className={`fixed md:sticky top-0 md:top-4 left-0 z-50 md:z-20 h-dvh md:h-[calc(100vh-2rem)] w-72 md:w-60 lg:w-68 md:my-4 md:ml-4 shrink-0 flex flex-col rounded-r-[30px] md:rounded-[30px] shadow-cloud glass-float transition-[transform,visibility] duration-200 md:visible md:translate-x-0 ${open ? 'translate-x-0' : 'invisible -translate-x-full'}`}
      >
        <div className="px-4 pt-5 pb-3 flex items-center gap-3">
          <span className="w-11 h-11 shrink-0 rounded-full grad-primary grid place-items-center font-display text-lg font-semibold shadow-cloud-sm" aria-hidden="true">
            {(user?.firstName || 'A').charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-base font-semibold leading-tight">Mi Bebé</p>
            <p className="text-xs text-on-surface-variant truncate">{user?.firstName} {user?.lastName}, administración</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar menú" className="md:hidden icon-btn">
            <ModuleIcon name="close" className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Administración" className="flex-1 overflow-y-auto px-3 pb-3 flex flex-col gap-4">
          {ADMIN_GROUPS.map((group) => (
            <div key={group.label} role="group" aria-label={group.label}>
              <p className="px-3 mb-1 text-xs font-semibold text-on-surface-variant" aria-hidden="true">{group.label}</p>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onSelect(item.id)}
                        className={`w-full flex items-center gap-2.5 min-h-11 pl-1.5 pr-3 rounded-full text-sm font-semibold text-left transition-colors ${active ? 'grad-primary shadow-cloud-sm' : 'text-on-surface hover:bg-white/80'}`}
                      >
                        <span className={`w-8 h-8 shrink-0 rounded-full grid place-items-center ${active ? 'bg-white text-primary' : 'bg-white/90 text-on-surface-variant shadow-cloud-sm'}`}>
                          <ModuleIcon name={item.icon} className="w-4 h-4" />
                        </span>
                        <span className="flex-1 min-w-0 truncate">{item.label}</span>
                        {counts[item.id] > 0 && <span className={`text-xs tabular-nums ${active ? '' : 'text-on-surface-variant'}`}>{counts[item.id]}</span>}
                      </button>
                    </li>
                  );
                })}
                {group.label === 'Usuarias' && prematureCount > 0 && (
                  <li>
                    <button type="button" onClick={onPremature} className="w-full flex items-center gap-2.5 min-h-11 pl-1.5 pr-3 rounded-full text-sm font-semibold text-left text-amber-900 hover:bg-amber-100">
                      <span className="w-8 h-8 shrink-0 rounded-full grid place-items-center bg-amber-100"><ModuleIcon name="alert" className="w-4 h-4" /></span>
                      <span className="flex-1 min-w-0 truncate">Carnet prematuro</span>
                      <span className="text-xs tabular-nums">{prematureCount}</span>
                    </button>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </nav>

        <div className="p-3 flex gap-2 border-t border-white">
          <button type="button" onClick={onSync} disabled={syncing} className="flex-1 min-h-11 rounded-full bg-white/80 text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60">
            <ModuleIcon name="refresh" className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Actualizando' : 'Actualizar'}
          </button>
          <button type="button" onClick={onLogout} className="flex-1 min-h-11 rounded-full bg-white/80 text-sm font-semibold text-error inline-flex items-center justify-center gap-1.5">
            <ModuleIcon name="logout" className="w-4 h-4" />
            Salir
          </button>
        </div>
      </aside>
    </>
  );
}
