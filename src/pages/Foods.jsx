import { useCallback, useEffect, useState } from 'react';
import AppLayout from '../components/AppLayout';
import { LoadingState, EmptyState, ErrorState } from '../components/States';
import { PageHeader } from '../components/PageParts';
import { ClayIcon, Pill } from '../components/ui';
import { api } from '../api/client';
import RecipeCard from '../components/RecipeCard';
import { foodCategory, foodAgeLabel, isRecipe } from '../data/foodOptions';

const VIEWS = [
  { value: 'alimentos', label: 'Alimentos' },
  { value: 'recetas', label: 'Recetas' },
];
const AUDIENCES = [
  { value: 'bebe', label: 'Para tu bebé' },
  { value: 'mama', label: 'Para mamá' },
];
const AGES = [
  { value: 'todas', label: 'Todas las edades' },
  { value: '0', label: '0 a 5 meses', month: 0 },
  { value: '6', label: '6 a 11 meses', month: 6 },
  { value: '12', label: '1 año', month: 12 },
  { value: '24', label: '2 años o más', month: 24 },
];
const RECIPE_AGES = [
  { value: 'todas', label: 'Todas las edades' },
  { value: '6', label: '6 a 8 meses', month: 6 },
  { value: '9', label: '9 a 11 meses', month: 9 },
  { value: '12', label: '1 año o más', month: 12 },
];

// Un alimento aplica a la edad si ya puede empezar y no ha terminado su etapa
const fitsAge = (item, month) => item.minAgeMonths <= month && (item.maxAgeMonths == null || item.maxAgeMonths > month);

function Detail({ label, children }) {
  if (!children) return null;
  return (
    <div>
      <dt className="font-semibold text-on-surface">{label}</dt>
      <dd className="text-on-surface-variant whitespace-pre-line">{children}</dd>
    </div>
  );
}

function FoodCard({ item }) {
  const category = foodCategory(item.category);
  const age = foodAgeLabel(item);
  return (
    <li className="card !p-5">
      <div className="flex items-start gap-3">
        <ClayIcon name={category.icon} tone={category.tone} />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-semibold leading-snug">{item.title}</h3>
          <p className="text-sm text-on-surface-variant">{[category.label, age].filter(Boolean).join(', ').replace(', D', ', d').replace(', H', ', h')}</p>
        </div>
      </div>
      {item.description && <p className="mt-3 text-base whitespace-pre-line">{item.description}</p>}
      <dl className="mt-3 flex flex-col gap-2.5 text-sm">
        <Detail label="Por qué ayuda">{item.benefits}</Detail>
        <Detail label="Cómo ofrecerlo">{item.preparation}</Detail>
        <Detail label="Ten en cuenta">{item.precautions}</Detail>
      </dl>
      {item.sourceName && (
        <p className="mt-3 text-xs text-on-surface-variant">
          Fuente: {item.sourceUrl
            ? <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline font-semibold">{item.sourceName}</a>
            : item.sourceName}
        </p>
      )}
    </li>
  );
}

export default function Foods() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [view, setView] = useState('alimentos');
  const [audience, setAudience] = useState('bebe');
  const [age, setAge] = useState('todas');

  const load = useCallback(async () => {
    setError('');
    try {
      setItems((await api.listFoods()).items || []);
    } catch (err) {
      setError(err.message || 'No se pudo cargar la guía de alimentos.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (error) return <AppLayout><ErrorState message={error} onRetry={load} /></AppLayout>;
  if (!items) return <AppLayout><LoadingState label="Cargando alimentos..." /></AppLayout>;

  const recipes = view === 'recetas';
  const ages = recipes ? RECIPE_AGES : AGES;
  const month = ages.find((a) => a.value === age)?.month;
  const visible = items.filter((i) => isRecipe(i) === recipes && i.audience === audience && (audience === 'mama' || month === undefined || fitsAge(i, month)));
  const recommended = visible.filter((i) => i.category !== 'evitar');
  const avoid = visible.filter((i) => i.category === 'evitar');

  return (
    <AppLayout>
      <PageHeader title="Alimentos" subtitle="Ideas para la comida de tu bebé y para cuidarte en la lactancia." />

      <div className="flex gap-2 mb-3" role="group" aria-label="Qué quieres ver">
        {VIEWS.map((v) => <Pill key={v.value} pressed={view === v.value} onClick={() => { setView(v.value); setAge('todas'); }}>{v.label}</Pill>)}
      </div>

      <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label="Para quién">
        {AUDIENCES.map((a) => <Pill key={a.value} pressed={audience === a.value} onClick={() => setAudience(a.value)}>{a.label}</Pill>)}
      </div>

      {audience === 'bebe' && (
        <div className="mb-5 sm:max-w-xs">
          <label htmlFor="foods-age" className="field-label">Edad de tu bebé</label>
          <select id="foods-age" className="input-field" value={age} onChange={(e) => setAge(e.target.value)}>
            {ages.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </div>
      )}

      <p className="mb-6 text-sm text-on-surface-variant">
        Esta guía es educativa. Antes de cambiar la alimentación, o si hay alergias, consulta con tu pediatra o tu médico.
      </p>

      {recipes && audience === 'mama' && visible.length > 0 && (
        <div className="glass p-5 mb-6">
          <h2 className="section-title">Para cuidarte en la lactancia</h2>
          <p className="mt-1 text-base">
            Estas recetas te alimentan bien, pero ningún plato aumenta la leche por sí solo. Lo que más ayuda es amamantar con frecuencia y ofrecer ambos pechos.
            Si te preocupa que tu bebé no reciba suficiente leche, habla con tu médico o con una asesora de lactancia.
          </p>
        </div>
      )}

      {visible.length === 0 && (
        <EmptyState icon="food" title={recipes ? 'Aún no hay recetas aquí' : 'Aún no hay alimentos aquí'} description={age === 'todas' || audience === 'mama' ? 'Muy pronto publicaremos recomendaciones en esta sección.' : 'Prueba con otra edad.'} />
      )}
      {recipes && visible.length > 0 && (
        <section aria-labelledby="foods-recipes">
          <h2 id="foods-recipes" className="section-title mb-3">Recetas</h2>
          <ul className="grid md:grid-cols-2 gap-4 items-start">{visible.map((i) => <RecipeCard key={i.id} item={i} />)}</ul>
        </section>
      )}
      {!recipes && recommended.length > 0 && (
        <section className="mb-8" aria-labelledby="foods-yes">
          <h2 id="foods-yes" className="section-title mb-3">Recomendados</h2>
          <ul className="grid md:grid-cols-2 gap-4 items-start">{recommended.map((i) => <FoodCard key={i.id} item={i} />)}</ul>
        </section>
      )}
      {!recipes && avoid.length > 0 && (
        <section aria-labelledby="foods-no">
          <h2 id="foods-no" className="section-title mb-3">Mejor evitar</h2>
          <ul className="grid md:grid-cols-2 gap-4 items-start">{avoid.map((i) => <FoodCard key={i.id} item={i} />)}</ul>
        </section>
      )}
    </AppLayout>
  );
}
