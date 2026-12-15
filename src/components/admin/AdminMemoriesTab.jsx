import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import ModuleIcon from '../ModuleIcons';

const dayLabel = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;

export default function AdminMemoriesTab() {
  const [form, setForm] = useState(null);
  const [newDay, setNewDay] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    api.getMemorySettings()
      .then((res) => setForm(res.settings))
      .catch((err) => setError(err.message || 'No se pudo cargar la configuración.'));
  }, []);

  const change = (patch) => { setNotice(''); setForm((f) => ({ ...f, ...patch })); };
  const addDay = () => {
    const n = Number(newDay);
    if (!Number.isInteger(n) || n < 1 || n > 3650) { setError('Escribe un número de días entre 1 y 3650.'); return; }
    if (form.days.length >= 12 && !form.days.includes(n)) { setError('Puedes elegir máximo 12 momentos.'); return; }
    setError('');
    change({ days: [...new Set([...form.days, n])].sort((a, b) => a - b) });
    setNewDay('');
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await api.updateMemorySettings(form);
      setForm(res.settings);
      setNotice('Cambios guardados.');
    } catch (err) {
      setError(err.message || 'No se pudieron guardar los cambios.');
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return error
      ? <p role="alert" className="p-3.5 rounded-[22px] bg-error-container text-on-error-container text-sm font-semibold">{error}</p>
      : <p className="text-sm text-on-surface-variant" role="status">Cargando configuración...</p>;
  }

  const example = form.days.length ? dayLabel(form.days[0]) : '1 año';

  return (
    <form onSubmit={save} className="grid lg:grid-cols-[3fr_2fr] gap-5 items-start">
      <div className="glass p-5 sm:p-6 flex flex-col gap-6">
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={form.enabled} onChange={(e) => change({ enabled: e.target.checked })} className="mt-1 w-5 h-5 accent-primary shrink-0" />
          <span>
            <span className="block text-base font-semibold">Enviar recuerdos</span>
            <span className="block text-sm text-on-surface-variant">Máximo una notificación al día, solo a quienes tienen acceso al álbum.</span>
          </span>
        </label>

        <div className="sm:max-w-[12rem]">
          <label htmlFor="mem-time" className="field-label">Hora del aviso</label>
          <input id="mem-time" type="time" required className="input-field" value={form.time} onChange={(e) => change({ time: e.target.value })} />
        </div>

        <fieldset>
          <legend className="field-label">Recordar la foto después de</legend>
          <ul className="flex flex-wrap gap-2 mb-3">
            {form.days.map((n) => (
              <li key={n} className="inline-flex items-center rounded-full bg-primary-container text-on-primary-container text-sm font-semibold pl-4">
                {dayLabel(n)}
                <button type="button" onClick={() => change({ days: form.days.filter((d) => d !== n) })} aria-label={`Quitar ${dayLabel(n)}`} className="w-10 h-10 grid place-items-center rounded-full">
                  <ModuleIcon name="close" className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 items-end">
            <div className="w-36">
              <label htmlFor="mem-day" className="field-label">Número de días</label>
              <input id="mem-day" type="number" min={1} max={3650} className="input-field" value={newDay} onChange={(e) => setNewDay(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDay(); } }} />
            </div>
            <button type="button" onClick={addDay} className="btn-secondary !w-auto px-5">Agregar</button>
          </div>
          <label className="flex items-center gap-3 min-h-11 mt-3 text-base">
            <input type="checkbox" checked={form.yearly} onChange={(e) => change({ yearly: e.target.checked })} className="w-5 h-5 accent-primary" />
            También cada año, en el aniversario
          </label>
        </fieldset>

        <div>
          <label htmlFor="mem-title" className="field-label">Título</label>
          <input id="mem-title" required maxLength={60} className="input-field" value={form.title} onChange={(e) => change({ title: e.target.value })} />
        </div>
        <div>
          <label htmlFor="mem-message" className="field-label">Mensaje</label>
          <input id="mem-message" required maxLength={140} aria-describedby="mem-help" className="input-field" value={form.message} onChange={(e) => change({ message: e.target.value })} />
          <p id="mem-help" className="text-sm text-on-surface-variant mt-1.5">Escribe {'{tiempo}'} donde debe ir "8 días" o "1 año".</p>
        </div>
        <label className="flex items-center gap-3 min-h-11 text-base">
          <input type="checkbox" checked={form.includeDescription} onChange={(e) => change({ includeDescription: e.target.checked })} className="w-5 h-5 accent-primary" />
          Incluir la descripción de la foto
        </label>

        {error && <p role="alert" className="text-sm text-error font-semibold">{error}</p>}
        {notice && <p role="status" className="text-sm text-on-secondary-container font-semibold">{notice}</p>}
        <button type="submit" disabled={saving} className="btn-primary sm:!w-auto sm:px-8 sm:self-start">{saving ? 'Guardando...' : 'Guardar cambios'}</button>
      </div>

      <section className="glass p-5 sm:p-6" aria-labelledby="mem-preview">
        <h2 id="mem-preview" className="section-title mb-3">Así llega al teléfono</h2>
        <div className={`rounded-[22px] bg-white p-4 shadow-cloud-sm flex gap-3 ${form.enabled ? '' : 'opacity-60'}`}>
          <img src="/icon-192.png" alt="" className="w-10 h-10 rounded-xl shrink-0" />
          <div className="min-w-0">
            <p className="text-base font-bold break-words">{form.title}</p>
            <p className="text-sm break-words">{form.message.replace('{tiempo}', example)}{form.includeDescription ? ': “La primera ecografía”' : '.'}</p>
          </div>
        </div>
        <p className="text-sm text-on-surface-variant mt-3">
          {form.enabled ? 'La foto no aparece en la notificación: se ve al entrar a la app.' : 'Los recuerdos están apagados: no se envía ningún aviso.'}
        </p>
      </section>
    </form>
  );
}
