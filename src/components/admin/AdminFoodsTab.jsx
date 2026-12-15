import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client';
import { FOOD_CATEGORIES, foodCategory, foodAgeLabel, isRecipe } from '../../data/foodOptions';
import { ClayIcon, Pill, Sheet } from '../ui';

const FILTERS = [
  { value: 'todos', label: 'Todos', test: () => true },
  { value: 'bebe', label: 'Bebé', test: (i) => i.audience === 'bebe' },
  { value: 'mama', label: 'Mamá', test: (i) => i.audience === 'mama' },
  { value: 'recetas', label: 'Recetas', test: isRecipe },
  { value: 'borradores', label: 'Borradores', test: (i) => !i.isPublished },
];
const FIELDS = ['kind', 'ingredients', 'steps', 'prepMinutes', 'servings', 'title', 'audience', 'category', 'minAgeMonths', 'maxAgeMonths', 'description', 'benefits', 'preparation', 'precautions', 'sourceName', 'sourceUrl', 'sortOrder', 'isPublished'];
const EMPTY = {
  kind: 'alimento', ingredients: '', steps: '', prepMinutes: '', servings: '',
  title: '', audience: 'bebe', category: 'frutas', minAgeMonths: 6, maxAgeMonths: '', description: '', benefits: '',
  preparation: '', precautions: '', sourceName: '', sourceUrl: '', sortOrder: 100, isPublished: false,
};
const toForm = (item) => Object.fromEntries(FIELDS.map((f) => [f, item[f] ?? '']).concat([['kind', item.kind || 'alimento']]));

// Los campos marcados con recipe solo aparecen en recetas
const LONG_FIELDS = [
  { field: 'description', label: 'Descripción', rows: 2 },
  { field: 'benefits', label: 'Por qué ayuda', rows: 2 },
  { field: 'ingredients', label: 'Ingredientes (uno por línea)', rows: 6, recipe: true },
  { field: 'steps', label: 'Preparación (un paso por línea)', rows: 6, recipe: true },
  { field: 'preparation', label: 'Cómo ofrecerlo', recipeLabel: 'Cómo servirla', rows: 3 },
  { field: 'precautions', label: 'Ten en cuenta', rows: 2 },
];

export default function AdminFoodsTab() {
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState('todos');
  const [editing, setEditing] = useState(null); // null | { id, form }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      setItems((await api.listAdminFoods()).items || []);
    } catch (err) {
      setItems([]);
      setError(err.message || 'No se pudieron cargar los alimentos.');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const close = useCallback(() => { setEditing(null); setError(''); }, []);
  const openForm = (item, kind = 'alimento') => {
    setError('');
    setNotice('');
    setEditing({ id: item?.id || null, form: item ? toForm(item) : { ...EMPTY, kind } });
  };
  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setEditing((s) => ({ ...s, form: { ...s.form, [field]: value } }));
  };

  // Ejecuta un cambio, avisa el resultado y recarga la lista
  const run = async (action, message) => {
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(message);
      await load();
      return true;
    } catch (err) {
      setError(err.message || 'No se pudo guardar el cambio.');
      return false;
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const { id, form } = editing;
    const ok = await run(
      () => (id ? api.updateAdminFood(id, form) : api.createAdminFood(form)),
      `${isRecipe(form) ? 'Receta guardada' : 'Alimento guardado'} ${form.isPublished ? (isRecipe(form) ? 'y publicada.' : 'y publicado.') : 'como borrador.'}`,
    );
    setSaving(false);
    if (ok) setEditing(null);
  };

  const togglePublish = (item) => run(
    () => api.updateAdminFood(item.id, { isPublished: !item.isPublished }),
    item.isPublished ? `"${item.title}" ya no se muestra en la app.` : `"${item.title}" publicado.`,
  );
  const remove = (item) => {
    if (!window.confirm(`¿Eliminar "${item.title}"? No se puede deshacer.`)) return;
    run(() => api.deleteAdminFood(item.id), isRecipe(item) ? 'Receta eliminada.' : 'Alimento eliminado.');
  };

  if (!items) return <p className="text-sm text-on-surface-variant" role="status">Cargando alimentos...</p>;

  const visible = items.filter(FILTERS.find((f) => f.value === filter).test);
  const drafts = items.filter((i) => !i.isPublished).length;
  const form = editing?.form;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-base text-on-surface-variant">
          {items.length - drafts} {items.length - drafts === 1 ? 'publicado' : 'publicados'} y {drafts} {drafts === 1 ? 'borrador' : 'borradores'}. Las usuarias solo ven lo publicado.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => openForm(null, 'receta')} className="btn-secondary !w-auto px-5">Agregar receta</button>
          <button type="button" onClick={() => openForm(null)} className="btn-primary !w-auto px-5">Agregar alimento</button>
        </div>
      </div>

      {error && !editing && <p role="alert" className="p-3.5 rounded-[22px] bg-error-container text-on-error-container text-sm font-semibold">{error}</p>}
      {notice && <p role="status" className="p-3.5 rounded-[22px] bg-secondary-container text-on-secondary-container text-sm font-semibold">{notice}</p>}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar alimentos">
        {FILTERS.map((f) => <Pill key={f.value} pressed={filter === f.value} onClick={() => setFilter(f.value)}>{f.label}</Pill>)}
      </div>

      <ul className="glass px-4 sm:px-6">
        {visible.map((item) => {
          const category = foodCategory(item.category);
          return (
            <li key={item.id} className="py-4 flex flex-wrap items-center gap-3 border-t border-outline-variant/40 first:border-0">
              <ClayIcon name={category.icon} tone={category.tone} size="sm" />
              <div className="flex-1 min-w-[12rem]">
                <h3 className="font-display text-base font-semibold">{item.title}</h3>
                <p className="text-sm text-on-surface-variant">
                  {[isRecipe(item) && 'Receta', item.audience === 'bebe' ? 'Bebé' : 'Mamá', category.label, foodAgeLabel(item).toLowerCase()].filter(Boolean).join(', ')}
                </p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${item.isPublished ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container text-on-surface'}`}>
                {item.isPublished ? 'Publicado' : 'Borrador'}
              </span>
              <div className="flex gap-1 text-sm font-semibold">
                <button type="button" onClick={() => togglePublish(item)} aria-label={`${item.isPublished ? 'Ocultar' : 'Publicar'} ${item.title}`} className="min-h-10 px-3 rounded-full text-primary hover:bg-white">{item.isPublished ? 'Ocultar' : 'Publicar'}</button>
                <button type="button" onClick={() => openForm(item)} aria-label={`Editar ${item.title}`} className="min-h-10 px-3 rounded-full text-on-surface hover:bg-white">Editar</button>
                <button type="button" onClick={() => remove(item)} aria-label={`Eliminar ${item.title}`} className="min-h-10 px-3 rounded-full text-error hover:bg-white">Eliminar</button>
              </div>
            </li>
          );
        })}
        {visible.length === 0 && <li className="py-8 text-center text-on-surface-variant">No hay alimentos en esta vista.</li>}
      </ul>

      <Sheet open={Boolean(editing)} onClose={close} title={`${editing?.id ? 'Editar' : 'Agregar'} ${form && isRecipe(form) ? 'receta' : 'alimento'}`}>
        {form && (
          <form onSubmit={save} className="flex flex-col gap-4">
            <div><label htmlFor="fd-title" className="field-label">Nombre</label><input id="fd-title" required maxLength={150} className="input-field" value={form.title} onChange={set('title')} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fd-audience" className="field-label">Para</label>
                <select id="fd-audience" className="input-field" value={form.audience} onChange={set('audience')}>
                  <option value="bebe">El bebé</option>
                  <option value="mama">La mamá</option>
                </select>
              </div>
              <div>
                <label htmlFor="fd-category" className="field-label">Categoría</label>
                <select id="fd-category" className="input-field" value={form.category} onChange={set('category')}>
                  {FOOD_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            </div>
            {form.audience === 'bebe' && (
              <div className="grid grid-cols-2 gap-3">
                <div><label htmlFor="fd-min" className="field-label">Desde (meses)</label><input id="fd-min" type="number" required min={0} max={60} className="input-field" value={form.minAgeMonths} onChange={set('minAgeMonths')} /></div>
                <div><label htmlFor="fd-max" className="field-label">Hasta (opcional)</label><input id="fd-max" type="number" min={0} max={60} className="input-field" value={form.maxAgeMonths} onChange={set('maxAgeMonths')} /></div>
              </div>
            )}
            {isRecipe(form) && (
              <div className="grid grid-cols-2 gap-3">
                <div><label htmlFor="fd-minutes" className="field-label">Minutos</label><input id="fd-minutes" type="number" min={1} max={600} className="input-field" value={form.prepMinutes} onChange={set('prepMinutes')} /></div>
                <div><label htmlFor="fd-servings" className="field-label">Porciones</label><input id="fd-servings" type="number" min={1} max={50} className="input-field" value={form.servings} onChange={set('servings')} /></div>
              </div>
            )}
            {LONG_FIELDS.filter((f) => !f.recipe || isRecipe(form)).map(({ field, label, recipeLabel, rows, recipe }) => (
              <div key={field}>
                <label htmlFor={`fd-${field}`} className="field-label">{isRecipe(form) && recipeLabel ? recipeLabel : label}</label>
                <textarea id={`fd-${field}`} rows={rows} required={Boolean(recipe)} maxLength={recipe ? 4000 : 2000} className="input-field" value={form[field]} onChange={set(field)} />
              </div>
            ))}
            <div><label htmlFor="fd-source" className="field-label">Fuente</label><input id="fd-source" maxLength={200} placeholder="Ej. OMS: alimentación complementaria" className="input-field" value={form.sourceName} onChange={set('sourceName')} /></div>
            <div><label htmlFor="fd-url" className="field-label">Enlace de la fuente</label><input id="fd-url" type="url" maxLength={500} className="input-field" value={form.sourceUrl} onChange={set('sourceUrl')} /></div>
            <div><label htmlFor="fd-order" className="field-label">Orden en la lista</label><input id="fd-order" type="number" min={0} max={10000} className="input-field" value={form.sortOrder} onChange={set('sortOrder')} /></div>
            <label className="flex items-center gap-3 min-h-11 text-base font-semibold">
              <input type="checkbox" checked={Boolean(form.isPublished)} onChange={set('isPublished')} className="w-5 h-5 accent-primary" />
              Publicar en la app
            </label>
            {error && <p role="alert" className="text-sm text-error font-semibold">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Guardando...' : 'Guardar'}</button>
              <button type="button" onClick={close} className="btn-secondary flex-1">Cancelar</button>
            </div>
          </form>
        )}
      </Sheet>
    </div>
  );
}
