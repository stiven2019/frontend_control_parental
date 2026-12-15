import ModuleIcon from '../ModuleIcons';
import { ClayIcon } from '../ui';

const cop = (value) => `$${(value || 0).toLocaleString('es-CO')}`;

function AttentionRow({ icon, title, detail, count, action, onClick }) {
  return (
    <li className="flex items-center gap-3 py-3 border-t border-outline-variant/40 first:border-0">
      <ClayIcon name={icon} tone="durazno" size="sm" />
      <div className="flex-1 min-w-0">
        <p className="text-base font-semibold"><span className="tabular-nums">{count}</span> {title[count === 1 ? 0 : 1]}</p>
        <p className="text-sm text-on-surface-variant">{detail}</p>
      </div>
      <button type="button" onClick={onClick} className="min-h-10 px-4 rounded-full bg-white border border-outline-variant text-sm font-semibold shrink-0">{action}</button>
    </li>
  );
}

function CountButton({ label, value, onClick }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="w-full min-h-11 flex items-center justify-between gap-3 px-3 -mx-3 rounded-full text-left hover:bg-white/80" style={{ width: 'calc(100% + 1.5rem)' }}>
        <span className="text-base">{label}</span>
        <span className="font-display text-lg font-semibold tabular-nums">{value}</span>
      </button>
    </li>
  );
}

// Resumen general: primero lo que necesita una acción, después las cifras
export default function AdminOverview({ users = {}, earnings = {}, gestating, born, premature, onUsers, onTab }) {
  const attention = [
    { icon: 'hourglass', count: users.expiringSoon, filter: 'expiring_soon', title: ['cuenta por vencer', 'cuentas por vencer'], detail: 'Su plan termina en 7 días o menos.', action: 'Ver cuentas' },
    { icon: 'alert', count: users.expiredSubscribers, filter: 'expired', title: ['cuenta vencida', 'cuentas vencidas'], detail: 'El plan terminó y no se ha renovado.', action: 'Ver cuentas' },
    { icon: 'carnet', count: premature, filter: 'carnet_premature', title: ['cuenta con carnet prematuro', 'cuentas con carnet prematuro'], detail: 'Activaron el carnet antes de la semana 40.', action: 'Revisar' },
  ].filter((a) => a.count > 0);

  return (
    <div className="flex flex-col gap-5">
      <section className="glass p-5 sm:p-6" aria-labelledby="adm-attention">
        <h2 id="adm-attention" className="section-title mb-2">Para revisar hoy</h2>
        {attention.length > 0 ? (
          <ul>{attention.map((a) => <AttentionRow key={a.filter} {...a} onClick={() => onUsers(a.filter)} />)}</ul>
        ) : (
          <p className="flex items-center gap-2 text-base text-on-surface-variant">
            <ModuleIcon name="check" className="w-5 h-5 text-secondary" /> No hay planes por vencer ni carnets por revisar.
          </p>
        )}
      </section>

      <div className="grid lg:grid-cols-[3fr_2fr] gap-5">
        <section className="glass p-5 sm:p-6" aria-labelledby="adm-money">
          <h2 id="adm-money" className="section-title">Ingresos de este mes</h2>
          <p className="font-display text-4xl sm:text-5xl font-semibold mt-3 tabular-nums break-words">{cop(earnings.thisMonthRevenue)}</p>
          <p className="text-sm text-on-surface-variant mt-1">Pesos colombianos, según los comprobantes registrados.</p>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6">
            <div><dt className="text-sm text-on-surface-variant">Esta semana</dt><dd className="text-lg font-bold tabular-nums">{cop(earnings.thisWeekRevenue)}</dd></div>
            <div><dt className="text-sm text-on-surface-variant">Total histórico</dt><dd className="text-lg font-bold tabular-nums">{cop(earnings.totalRevenue)}</dd></div>
            <div><dt className="text-sm text-on-surface-variant">Pagos aprobados</dt><dd className="text-lg font-bold tabular-nums">{earnings.totalTransactions || 0}</dd></div>
          </dl>
          <button type="button" onClick={() => onTab('earnings')} className="btn-secondary !w-auto mt-6 px-5">Ver ganancias</button>
        </section>

        <section className="glass p-5 sm:p-6" aria-labelledby="adm-accounts">
          <h2 id="adm-accounts" className="section-title mb-2">Cuentas</h2>
          <ul>
            <CountButton label="Registradas" value={users.totalUsers || 0} onClick={() => onUsers('all')} />
            <CountButton label="Con plan activo" value={users.activeSubscribers || 0} onClick={() => onUsers('active')} />
            <CountButton label="Gratuitas" value={users.freeUsers || 0} onClick={() => onUsers('free')} />
            <CountButton label="Mamás en gestación" value={gestating || 0} onClick={() => onUsers('gestating')} />
            <CountButton label="Bebés nacidos" value={born || 0} onClick={() => onUsers('carnet_born')} />
            <CountButton label="Bloqueadas" value={users.blockedUsers || 0} onClick={() => onUsers('blocked')} />
            <CountButton label="Eliminadas" value={users.deletedUsers || 0} onClick={() => onUsers('deleted')} />
          </ul>
        </section>
      </div>
    </div>
  );
}
