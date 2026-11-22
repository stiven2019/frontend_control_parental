import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StoryPicture from './PictureScene.jsx';
import { bgUrl, hasDialogue, pickBg, pickOtherBgs, splitSentences } from './pictureData';

// ---------------------------------------------------------------------------
// Estilos de lectura: elegante (boceto 1), envolvente (boceto 2), combinado y clasico (dibujos anteriores).
// ---------------------------------------------------------------------------
export const STORY_STYLES = [
  { id: 'combinado', label: 'Combinado' },
  { id: 'elegante', label: 'Elegante' },
  { id: 'envolvente', label: 'Envolvente' },
  { id: 'clasico', label: 'Clásico' },
];
const STYLE_KEY = 'mibebe_story_style';
const readStyle = () => {
  try {
    const v = localStorage.getItem(STYLE_KEY);
    return STORY_STYLES.some((s) => s.id === v) ? v : 'combinado';
  } catch (_) { return 'combinado'; }
};

export function useStoryStyle() {
  const [style, setStyleState] = useState(readStyle);
  const setStyle = useCallback((v) => {
    setStyleState(v);
    try { localStorage.setItem(STYLE_KEY, v); } catch (_) { /* sin almacenamiento */ }
  }, []);
  return [style, setStyle];
}

/** Que diseno usa cada pieza segun el estilo elegido. */
function designFor(style, kind) {
  if (style === 'elegante') return 'e';
  if (style === 'envolvente') return 'v';
  // combinado: portada y composiciones envolventes, paginas normales elegantes
  return kind === 'plain' ? 'e' : 'v';
}

// En paginas con tarjeta de texto abajo, los personajes se quedan en la mitad superior
const lift = (scene) => ({
  ...scene,
  hero: scene.hero ? { ...scene.hero, y: 46, s: (scene.hero.s || 1) * 0.66 } : scene.hero,
  friend: scene.friend ? { ...scene.friend, y: 44, s: (scene.friend.s || 1) * 0.7 } : scene.friend,
  mates: scene.mates ? scene.mates.map((m) => ({ ...m, y: LIFT_MATE_Y[m.type] ?? 24 })) : scene.mates,
});
const LIFT_MATE_Y = { moon: 14, dragonfly: 18, dolphin: 42, seal: 46 };

const isComposed = (text, index) => hasDialogue(text) && index % 2 === 1;

function Progress({ index, total, light = false }) {
  return (
    <div>
      <div className={`h-1.5 rounded-full overflow-hidden ${light ? 'bg-white/25' : 'bg-primary/15'}`} role="presentation">
        <div className={`h-full rounded-full transition-all duration-700 ${light ? 'bg-[#ffc94d]' : 'bg-primary'}`} style={{ width: `${((index + 1) / total) * 100}%` }} />
      </div>
      <p className={`font-body text-xs font-bold text-center mt-2 ${light ? 'text-white/85' : 'text-on-surface-variant'}`}>{index + 1} de {total}</p>
    </div>
  );
}

function Words({ text, className = '' }) {
  const words = text.split(' ');
  return (
    <p className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden="true" className="book-word" style={{ animationDelay: `${0.35 + i * 0.05}s` }}>
          {i === 0 ? (<><span className="text-4xl font-semibold text-primary mr-0.5 align-baseline">{w.charAt(0)}</span>{w.slice(1)}</>) : w}
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}

// ------------------------------ Portada ------------------------------

// En la portada vertical el personaje sube para no quedar detras del titulo
const coverUp = (scene) => ({
  ...scene,
  hero: scene.hero ? { ...scene.hero, x: 64, y: 43, s: (scene.hero.s || 1) * 0.64 } : scene.hero,
  friend: scene.friend ? { ...scene.friend, x: 24, y: 34 } : scene.friend,
  mates: scene.friend ? undefined : scene.mates,
});

export function StoryCover({ story, style, onOpen }) {
  const d = designFor(style, 'cover');
  const scene = story.coverScene;
  if (d === 'v') {
    return (
      <div className="relative min-h-[520px] md:min-h-[480px] bg-[#14223a]">
        <div className="absolute inset-0"><StoryPicture scene={coverUp(scene)} seed={story.slug} uid={`rc-${story.slug}`} label={`Portada de ${story.title}`} /></div>
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#14143c]/15 via-transparent to-[#1e1432]/90" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 flex flex-col gap-3 items-start max-w-xl">
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 rounded-full bg-white/25 text-white text-[11px] font-bold border border-white/40 backdrop-blur">Un cuento de Mi Bebé</span>
            <span className="px-3 py-1 rounded-full bg-white/25 text-white text-[11px] font-bold border border-white/40 backdrop-blur">{story.pages.length} páginas</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold leading-[1.02] text-white" style={{ textShadow: '0 3px 0 rgba(120,40,70,.45), 0 8px 22px rgba(0,0,0,.4)' }}>{story.title}</h1>
          <p className="font-body text-sm text-[#ffe9d6] max-w-md">{story.summary}</p>
          <button type="button" onClick={onOpen} className="mt-1 px-8 py-3 rounded-full bg-[#ffc94d] text-[#4a2a10] font-display font-semibold text-base shadow-[0_5px_0_#d99a1d] active:translate-y-[2px] active:shadow-[0_3px_0_#d99a1d] transition-transform">Abrir el cuento</button>
        </div>
      </div>
    );
  }
  return (
    <div className="grid md:grid-cols-5 bg-gradient-to-br from-primary-container/30 to-lilac-container/30">
      <div className="md:col-span-2 flex justify-center items-center p-6 sm:p-10">
        <div className="sp-arch w-full max-w-[260px] aspect-[3/4]">
          <StoryPicture scene={scene} seed={story.slug} uid={`rc-${story.slug}`} label={`Portada de ${story.title}`} />
        </div>
      </div>
      <div className="md:col-span-3 p-6 sm:p-10 flex flex-col justify-center items-center md:items-start text-center md:text-left gap-4">
        <p className="font-body text-xs font-bold uppercase tracking-widest text-primary">Un cuento de Mi Bebé · {story.pages.length} páginas</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-on-surface">{story.title}</h1>
        <p className="font-display italic text-base text-on-surface-variant max-w-sm">{story.summary}</p>
        <button type="button" onClick={onOpen} className="btn-primary !w-auto !px-8 mt-2">Abrir el cuento</button>
      </div>
    </div>
  );
}

// ------------------------------ Paginas ------------------------------

function PlainElegant({ story, page, index, total }) {
  return (
    <div className="grid md:grid-cols-5">
      <div className="md:col-span-3 p-3 sm:p-5 flex items-center">
        <div className="sp-frame w-full aspect-[5/4] md:aspect-[4/3]">
          <StoryPicture scene={page.scene} seed={story.slug} uid={`p${index}-${story.slug}`} label={`Ilustración de la página ${index + 1}`} />
        </div>
      </div>
      <div className="md:col-span-2 p-6 sm:p-9 flex flex-col justify-between gap-6 min-h-[200px]">
        <Words text={page.text} className="font-display text-xl sm:text-2xl leading-relaxed text-on-surface" />
        <Progress index={index} total={total} />
      </div>
    </div>
  );
}

function PlainEnvolvente({ story, page, index, total }) {
  return (
    <div className="relative min-h-[560px] md:min-h-[520px] flex flex-col justify-end bg-[#14223a]">
      <div className="absolute inset-0"><StoryPicture scene={lift(page.scene)} seed={story.slug} uid={`p${index}-${story.slug}`} label={`Ilustración de la página ${index + 1}`} /></div>
      <div className="relative m-3 sm:m-5 mt-[260px] md:mt-[220px]">
        <div className="sp-glass rounded-[26px] p-5 sm:p-7 relative">
          <span className="sp-badge absolute -top-3 left-4 px-3 py-1 rounded-full font-display text-xs font-semibold">Página {index + 1}</span>
          <p className="font-display text-lg sm:text-xl leading-relaxed" aria-label={page.text}>{page.text}</p>
          <div className="mt-3"><Progress index={index} total={total} light /></div>
        </div>
      </div>
    </div>
  );
}

function Flow({ text, dark }) {
  const sentences = splitSentences(text);
  return (
    <div className="flex flex-col gap-3 book-fade-up" aria-label={text}>
      {sentences.map((s, i) => (s.quote
        ? (dark
          ? <p key={i} className="sp-bubble-txt px-4 py-3 text-[15px] font-semibold leading-snug">{s.t}</p>
          : <p key={i} className="sp-quote font-display text-lg leading-snug text-on-surface">{s.t}</p>)
        : <p key={i} className={`font-body text-[15px] leading-relaxed ${dark ? 'text-[#f1fbff]' : 'text-on-surface'}`} style={dark ? { textShadow: '0 1px 6px rgba(0,30,40,.6)' } : undefined}>{s.t}</p>))}
    </div>
  );
}

function ComposedElegant({ story, page, index, total }) {
  const sc = page.scene;
  return (
    <div className="grid md:grid-cols-5 bg-gradient-to-br from-primary-container/20 to-lilac-container/20">
      <div className="md:col-span-2 p-5 sm:p-8 flex justify-center items-start">
        <div className="sp-arch w-full max-w-[250px] aspect-[3/4]">
          <StoryPicture scene={sc} seed={story.slug} uid={`p${index}-${story.slug}`} label={`Ilustración de la página ${index + 1}`} />
        </div>
      </div>
      <div className="md:col-span-3 p-6 sm:p-9 flex flex-col justify-between gap-6">
        <Flow text={page.text} />
        <Progress index={index} total={total} />
      </div>
    </div>
  );
}

function ComposedEnvolvente({ story, page, index, total }) {
  const sc = page.scene;
  const main = pickBg(sc, story.slug).key;
  const [snap] = pickOtherBgs(main, `${story.slug}${index}`, 1, sc);
  return (
    <div className="relative min-h-[600px] bg-[#1f6f7a] flex flex-col">
      <div className="absolute inset-0"><StoryPicture scene={sc} seed={story.slug} uid={`p${index}-${story.slug}`} label={`Ilustración de la página ${index + 1}`} characters={false} blurBg still /></div>
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#0a323c]/10 to-[#0a283c]/75" />
      <div className="relative px-4 pt-4">
        <div className="sp-frame w-full aspect-[4/3]">
          <StoryPicture scene={sc} seed={story.slug} uid={`p${index}-${story.slug}`} label={`Ilustración de la página ${index + 1}`} />
        </div>
        {snap && (
          <div className="sp-pol" style={{ right: 8, bottom: -26, width: 92, height: 82, transform: 'rotate(5deg)', zIndex: 3 }}><img src={bgUrl(snap)} alt="" /></div>
        )}
      </div>
      <div className="relative px-4 pb-4 pt-9 flex flex-col gap-3 flex-1 justify-end">
        <Flow text={page.text} dark />
        <Progress index={index} total={total} light />
      </div>
    </div>
  );
}

export function StoryPage({ story, page, index, total, style }) {
  if (style !== 'clasico' && isComposed(page.text, index)) {
    return designFor(style, 'composed') === 'v'
      ? <ComposedEnvolvente story={story} page={page} index={index} total={total} />
      : <ComposedElegant story={story} page={page} index={index} total={total} />;
  }
  return designFor(style, 'plain') === 'v'
    ? <PlainEnvolvente story={story} page={page} index={index} total={total} />
    : <PlainElegant story={story} page={page} index={index} total={total} />;
}

// ------------------------------ Fin ------------------------------

export function StoryEnd({ story, onRestart }) {
  const type = story.coverScene?.hero?.type || 'star';
  return (
    <div className="p-8 sm:p-14 text-center flex flex-col items-center gap-4 bg-gradient-to-br from-lilac-container/50 to-primary-container/40">
      <div className="w-44 h-36 sp-frame">
        <StoryPicture scene={{ sky: 'night', ground: 'hills', extras: ['stars'], hero: { type, x: 50, y: type === 'star' ? 40 : 88, action: 'sleep' } }} seed={story.slug} uid="end" label="Fin del cuento" />
      </div>
      <h2 className="font-display text-3xl font-semibold">Fin</h2>
      <p className="font-body text-sm text-on-surface-variant max-w-xs">Dulces sueños. Gracias por leer juntos.</p>
      <div className="flex flex-wrap gap-3 justify-center mt-2">
        <button type="button" onClick={onRestart} className="btn-secondary !w-auto !px-6">Leer de nuevo</button>
        <Link to="/cuentos" className="btn-primary !w-auto !px-6">Más cuentos</Link>
      </div>
    </div>
  );
}

export function StyleSwitch({ style, onChange }) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto mb-3" role="group" aria-label="Estilo de lectura">
      <span className="font-body text-xs font-bold text-on-surface-variant shrink-0">Estilo</span>
      {STORY_STYLES.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={style === s.id}
          onClick={() => onChange(s.id)}
          className={`px-3.5 py-2 rounded-full text-xs font-bold font-body whitespace-nowrap shadow-cloud-sm transition-colors ${style === s.id ? 'bg-primary text-on-primary' : 'bg-white text-on-surface-variant'}`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
