import { useState } from 'react';
import { api } from '../../api/client';
import { formatDay, todayStr } from '../../utils/dates';
import { Sheet } from '../ui';

const records = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'registro' : 'registros'}`;

/** Borra la bitácora de todas las cuentas entre dos fechas: primero cuenta, después pide confirmar. */
export default function DeleteLogsSheet({ open, onClose, onDeleted }) {
  const [range, setRange] = useState({ from: '', to: '' });
  const [count, setCount] = useState(null); // null = aún sin revisar
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Cambiar una fecha obliga a revisar de nuevo antes de borrar
  const set = (field) => (e) => { setRange((r) => ({ ...r, [field]: e.target.value })); setCount(null); setError(''); };

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message || 'No se pudo completar la acción.');
    } finally {
      setBusy(false);
    }
  };

  const review = (e) => {
    e.preventDefault();
    if (range.from > range.to) { setError('La fecha inicial no puede ser posterior a la final.'); return; }
    run(async () => setCount((await api.countAdminActivity(range)).count));
  };
  const remove = () => run(async () => {
    const { removed } = await api.deleteAdminActivity(range);
    setRange({ from: '', to: '' });
    setCount(null);
    onDeleted(`Se eliminaron ${records(removed)}.`);
  });

  return (
    <Sheet open={open} onClose={onClose} title="Eliminar registros por fechas">
      <form onSubmit={review} className="flex flex-col gap-4">
        <p className="text-base text-on-surface-variant">
          Borra las acciones de todas las cuentas en esos días, aunque tengas filtros aplicados. No borra controles, fotos, pagos ni tiempo de uso.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label htmlFor="dl-from" className="field-label">Desde el día</label><input id="dl-from" type="date" required max={todayStr()} className="input-field" value={range.from} onChange={set('from')} /></div>
          <div><label htmlFor="dl-to" className="field-label">Hasta el día</label><input id="dl-to" type="date" required max={todayStr()} className="input-field" value={range.to} onChange={set('to')} /></div>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-error">{error}</p>}
        <div role="status">
          {count === 0 && <p className="text-base">No hay registros en esas fechas.</p>}
          {count > 0 && (
            <div className="p-4 rounded-[22px] bg-error-container text-on-error-container text-sm">
              <p className="text-base font-semibold">Se borrarán {records(count)}</p>
              <p className="mt-1">Del {formatDay(range.from)} al {formatDay(range.to)}. No se puede deshacer. También bajarán las cifras de Actividad, y el Libro de recuerdos de las usuarias perderá los datos que toma de aquí, como los videos vistos.</p>
            </div>
          )}
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          {count > 0
            ? <button type="button" onClick={remove} disabled={busy} className="flex-1 min-h-12 px-5 rounded-full bg-error text-on-error font-bold disabled:opacity-50">{busy ? 'Eliminando...' : `Eliminar ${records(count)}`}</button>
            : <button type="submit" disabled={busy} className="btn-primary flex-1">{busy ? 'Revisando...' : 'Revisar cuántos son'}</button>}
          <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
        </div>
      </form>
    </Sheet>
  );
}
