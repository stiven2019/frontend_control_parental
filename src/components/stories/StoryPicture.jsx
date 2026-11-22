import { useMemo } from 'react';
import './pictureStyles.css';
import { CharacterBox } from './StoryScene';
import { bgUrl, chUrl, hasCut, hashStr, pickBg, poseFor, sparkUrl } from './pictureData';

// Tamano relativo (alto respecto al cuadro) segun el animal
const SIZE = { elephant: 1.05, whale: 0.8, dragon: 1.05, star: 0.5, owl: 0.9, sheep: 0.95, turtle: 0.8, cat: 1.0 };

function Character({ spec, role, uid }) {
  if (!spec) return null;
  const cut = hasCut(spec.type);
  const pose = poseFor(spec.action);
  const base = role === 'friend' ? 0.3 : 0.46;
  const h = Math.round(base * (SIZE[spec.type] || 1) * (spec.s || 1) * 100);
  const center = spec.type === 'star' || spec.type === 'firefly';
  // Mantiene al personaje dentro del cuadro aunque la escena original lo ubique en el borde
  const x = Math.min(88, Math.max(12, spec.x ?? 50));
  const rawY = spec.y ?? 70;
  const y = center
    ? Math.min(100 - h / 2 - 3, Math.max(h / 2 + 3, rawY))
    : Math.min(98, Math.max(h * 0.92 + 2, rawY));
  return (
    <div
      className={`sp-char sp-act-${spec.action || 'bob'}${spec.flip ? ' flip' : ''}${center ? ' center' : ''}`}
      style={{ left: `${x}%`, top: `${y}%`, height: `${h}%`, width: 'auto', maxWidth: '55%' }}
    >
      {cut
        ? <img src={chUrl(spec.type, pose)} alt="" draggable="false" decoding="async" />
        : <CharacterBox spec={spec} uid={uid} />}
    </div>
  );
}

function Fx({ extras, seed }) {
  const list = useMemo(() => {
    const set = new Set(extras || []);
    const out = [];
    const r = (i, m) => (hashStr(`${seed}${i}`) % m);
    if (set.has('stars') || set.has('sparkles') || set.has('shooting')) {
      for (let i = 0; i < 6; i += 1) out.push({ k: `s${i}`, t: 'spark', x: 6 + r(i, 88), y: 4 + r(i + 9, 34), d: -(r(i + 3, 30) / 10), s: 12 + r(i + 5, 12) });
    }
    if (set.has('fireflies')) for (let i = 0; i < 9; i += 1) out.push({ k: `f${i}`, t: 'ff', x: 8 + r(i, 84), y: 40 + r(i + 4, 50), d: -(r(i + 2, 40) / 10) });
    if (set.has('bubbles')) for (let i = 0; i < 8; i += 1) out.push({ k: `b${i}`, t: 'bub', x: 5 + r(i, 90), s: 6 + r(i + 7, 12), d: -(r(i + 1, 80) / 10), dur: 7 + r(i + 2, 6) });
    if (set.has('snow')) for (let i = 0; i < 16; i += 1) out.push({ k: `n${i}`, t: 'snow', x: r(i, 100), d: -(r(i + 5, 70) / 10), dur: 6 + r(i + 3, 5) });
    return out;
  }, [extras, seed]);
  if (!list.length) return null;
  return (
    <div className="sp-fx" aria-hidden="true">
      {list.map((p) => {
        if (p.t === 'spark') return <img key={p.k} src={sparkUrl()} alt="" className="sp-spark" style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, animationDelay: `${p.d}s` }} />;
        if (p.t === 'ff') return <span key={p.k} className="sp-firefly" style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${p.d}s` }} />;
        if (p.t === 'bub') return <span key={p.k} className="sp-bubble" style={{ left: `${p.x}%`, width: p.s, height: p.s, animationDelay: `${p.d}s`, animationDuration: `${p.dur}s` }} />;
        return <span key={p.k} className="sp-snow" style={{ left: `${p.x}%`, animationDelay: `${p.d}s`, animationDuration: `${p.dur}s` }} />;
      })}
    </div>
  );
}

/**
 * Imagen de una escena: fondo del material propio + personajes recortados.
 * Los animales sin recorte (oso, patito, mariposa, luciernaga) se siguen dibujando como antes, encima del fondo.
 */
export default function StoryPicture({ scene, seed = '', uid = 'sp', label, still = false, characters = true, blurBg = false, transparentBg = false }) {
  const s = scene || {};
  const bg = pickBg(s, seed);
  return (
    <div className={`sp-root${still ? ' still' : ''}${transparentBg ? ' clear' : ''}`} role="img" aria-label={label || 'Ilustración del cuento'}>
      {!transparentBg && (
        <>
      <img
            src={bgUrl(bg.key)}
            alt=""
            draggable="false"
            decoding="async"
            className={`sp-bg${still ? '' : ` sp-cam-${s.cam || 'in'}`}${bg.dark ? ' dark' : ''}`}
            style={{ objectPosition: bg.pos, ...(blurBg ? { filter: 'blur(8px) saturate(1.15)' } : null) }}
          />
          <div className="sp-shade" />
        </>
      )}
      {!still && <Fx extras={s.extras} seed={`${seed}${s.sky}`} />}
      {characters && (
        <>
          <Character spec={s.friend} role="friend" uid={`${uid}-f`} />
          <Character spec={s.hero} role="hero" uid={`${uid}-h`} />
        </>
      )}
    </div>
  );
}
