import ModuleIcon from './ModuleIcons';
import { ClayIcon } from './ui';

// Los llamadores historicos pasan emojis; se traducen a iconos de linea.
const EMOJI_TO_ICON = {
  '💊': 'pill',
  '🌡️': 'pulse',
  '📷': 'camera',
  '📸': 'camera',
  '🗓️': 'calendar',
  '📖': 'book',
  '📁': 'folder',
  '⏰': 'bell',
  '🩺': 'steth',
  '🌸': 'heart',
};

// Carga con esqueletos (v2): muestra la forma del contenido en lugar de un spinner
export function LoadingState({ label = 'Cargando...' }) {
  return (
    <div className="py-6 grid gap-4" role="status" aria-live="polite">
      <div className="skeleton h-8 w-3/5 rounded-full" />
      <div className="skeleton h-32 rounded-[30px]" />
      <div className="grid grid-cols-2 gap-4">
        <div className="skeleton h-40 rounded-[30px]" />
        <div className="skeleton h-40 rounded-[30px]" />
      </div>
      <div className="skeleton h-16 rounded-[22px]" />
      <p className="font-body text-sm text-center text-on-surface-variant">{label}</p>
    </div>
  );
}

export function EmptyState({ icon = 'heart', title, description, action }) {
  const name = EMOJI_TO_ICON[icon] || (/^[a-z]+$/.test(icon) ? icon : 'heart');
  return (
    <div className="flex flex-col items-center text-center py-12 px-6 glass">
      <ClayIcon name={name} size="lg" className="mb-4" />
      <h3 className="font-display text-xl font-semibold mb-2">{title}</h3>
      {description && <p className="font-body text-sm text-on-surface-variant max-w-xs mb-6">{description}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message = 'Algo no salió como esperábamos.', onRetry }) {
  return (
    <div className="flex flex-col items-center text-center py-12 px-6 glass" role="alert">
      <ClayIcon name="cloud" tone="lila" size="lg" className="mb-4" />
      <h3 className="font-display text-xl font-semibold mb-2">No pudimos cargar esta información</h3>
      <p className="font-body text-sm text-on-surface-variant max-w-xs mb-6">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-primary max-w-[220px]">
          Intentar de nuevo
        </button>
      )}
    </div>
  );
}

export function Banner({ tone = 'info', children }) {
  const tones = {
    info: 'bg-tertiary-container text-on-tertiary-container',
    warning: 'bg-primary-container text-on-primary-container',
    success: 'bg-secondary-container text-on-secondary-container',
  };
  return (
    <div className={`rounded-[22px] px-4 py-3.5 text-sm font-body font-semibold flex gap-3 items-start border border-white/70 ${tones[tone]}`} role={tone === 'warning' ? 'alert' : undefined}>
      <ModuleIcon name={tone === 'success' ? 'check' : tone === 'warning' ? 'alert' : 'info'} className="w-5 h-5 shrink-0 mt-px" />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
