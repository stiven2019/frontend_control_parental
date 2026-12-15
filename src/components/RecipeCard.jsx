import { ClayIcon } from './ui';
import { foodAgeLabel, textLines } from '../data/foodOptions';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export default function RecipeCard({ item }) {
  const facts = [
    item.audience === 'mama' ? 'Para mamá' : foodAgeLabel(item),
    item.prepMinutes && plural(item.prepMinutes, 'minuto', 'minutos'),
    item.servings && plural(item.servings, 'porción', 'porciones'),
  ].filter(Boolean);

  return (
    <li className="card !p-5">
      <div className="flex items-start gap-3">
        <ClayIcon name="food" tone={item.audience === 'mama' ? 'rosa' : 'aqua'} />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-semibold leading-snug">{item.title}</h3>
          <ul className="flex flex-wrap gap-x-4 text-sm text-on-surface-variant">{facts.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      </div>
      {item.description && <p className="mt-3 text-base whitespace-pre-line">{item.description}</p>}
      {item.benefits && <p className="mt-2 text-sm text-on-surface-variant whitespace-pre-line">{item.benefits}</p>}

      <details className="mt-3 group">
        <summary className="min-h-11 px-4 inline-flex items-center rounded-full bg-primary-container text-on-primary-container font-semibold cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Ver receta</span>
          <span className="hidden group-open:inline">Cerrar receta</span>
          <span className="sr-only">: {item.title}</span>
        </summary>
        <h4 className="mt-4 font-semibold">Ingredientes</h4>
        <ul className="mt-1 pl-5 list-disc flex flex-col gap-1 text-base">
          {textLines(item.ingredients).map((line, i) => <li key={i}>{line}</li>)}
        </ul>
        <h4 className="mt-4 font-semibold">Preparación</h4>
        <ol className="mt-1 pl-5 list-decimal flex flex-col gap-2 text-base">
          {textLines(item.steps).map((line, i) => <li key={i}>{line}</li>)}
        </ol>
        {item.preparation && <><h4 className="mt-4 font-semibold">Cómo servirla</h4><p className="text-base whitespace-pre-line">{item.preparation}</p></>}
      </details>

      {item.precautions && <p className="mt-3 text-sm whitespace-pre-line"><span className="font-semibold">Ten en cuenta: </span>{item.precautions}</p>}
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
