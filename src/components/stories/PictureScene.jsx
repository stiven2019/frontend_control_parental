import { useEffect, useMemo, useRef, useState } from 'react';
import './pictureStyles.css';
import { CharacterBox } from './StoryScene';
import { aspectOf, bgUrl, chUrl, hasCut, hashStr, moonPlacement, moonUrl, pickBg, poseFor, sparkUrl } from './pictureData';

// Tamano relativo (alto respecto al cuadro) segun el animal
const SIZE = { elephant: 1.05, whale: 0.8, dragon: 1.05, star: 0.5, owl: 0.9, sheep: 0.95, turtle: 0.8, cat: 1.0, dolphin: 0.95, seal: 0.8, moon: 0.62, dragonfly: 0.8 };
const FLOATING = ['star', 'firefly', 'moon', 'dragonfly'];

function Character({ spec, role, uid, box }) {
  if (!spec) return null;
  const cut = hasCut(spec.type);
  const pose = poseFor(spec.action);
  const base = role === 'hero' ? 0.52 : role === 'mate' ? 0.26 : 0.32;
  // Altura limitada y margen seguro: 13% arriba (cabeza, orejas y salto) y 3% abajo. Nunca se recorta al animal.
  const h = Math.min(78, Math.round(base * (SIZE[spec.type] || 1) * (spec.s || 1) * 100));
  const center = FLOATING.includes(spec.type);
  // Ancho estimado (% del cuadro) para que tampoco se corte por los lados
  const ratio = box && box.w && box.h ? box.h / box.w : 1.5;
  const wEst = Math.min(55, h * (cut ? aspectOf(spec.type, pose) : 1.06) * ratio);
  const half = wEst / 2 + 2;
  const x = half >= 48 ? 50 : Math.min(100 - half, Math.max(half, spec.x ?? 50));
  const rawY = spec.y ?? 70;
  const y = center
    ? Math.min(95 - h / 2, Math.max(h / 2 + 13, rawY))
    : Math.min(97, Math.max(h * 0.92 + 13, rawY));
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

// Personajes acompanantes (luna, libelula, delfin, foca): se ubican del lado contrario al protagonista
const MATE_Y = { moon: 24, dragonfly: 28, dolphin: 62, seal: 90 };
function mates(scene) {
  // La luna ya no flota: se dibuja sobre la luna del fondo (ver MoonFace)
  const list = (Array.isArray(scene.mates) ? scene.mates : []).filter((m) => m.type !== 'moon');
  const heroX = scene.hero ? scene.hero.x ?? 50 : 50;
  return list.slice(0, 1).map((m) => ({
    ...m,
    x: m.x ?? (heroX < 50 ? 80 : 20),
    y: m.y ?? MATE_Y[m.type] ?? 40,
    flip: m.flip ?? heroX >= 50,
  }));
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

const TIME_GLOW = { night: '225,235,255', dusk: '255,196,130', day: '255,238,190' };
const skyTime = (sky) => (sky === 'night' || sky === 'aurora' || sky === 'deep' ? 'night' : sky === 'dusk' || sky === 'dawn' ? 'dusk' : 'day');

/** Mide el cuadro para poder ubicar la luna sobre la luna del fondo. */
function useBox(ref) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return box;
}

function Bokeh({ seed, glow }) {
  const dots = useMemo(() => Array.from({ length: 9 }, (_, i) => {
    const r = (n, m) => (hashStr(`${seed}b${i}${n}`) % m);
    return { k: i, x: 4 + r(1, 90), y: 6 + r(2, 52), s: 6 + r(3, 12), o: 0.3 + r(4, 40) / 100, d: -(r(5, 60) / 10), t: 7 + r(6, 7) };
  }), [seed]);
  return (
    <div className="sp-bokeh" aria-hidden="true" style={{ '--glow': glow }}>
      {dots.map((d) => <i key={d.k} style={{ left: `${d.x}%`, top: `${d.y}%`, width: d.s, height: d.s, opacity: d.o, animationDelay: `${d.d}s`, animationDuration: `${d.t}s` }} />)}
    </div>
  );
}

/**
 * Imagen de una escena por capas: fondo desenfocado (solo se ve arriba), banda nitida, luna con carita sobre la luna del fondo,
 * halo detras del personaje, personajes recortados, esquinas desenfocadas, particulas y vineta.
 * Los animales sin recorte (oso, patito, mariposa, luciernaga) se siguen dibujando como antes.
 */
export default function StoryPicture({ scene, seed = '', uid = 'sp', label, still = false, characters = true, blurBg = false, transparentBg = false }) {
  const s = scene || {};
  const bg = pickBg(s, seed);
  const rootRef = useRef(null);
  const box = useBox(rootRef);
  const time = skyTime(s.sky || 'day');
  const glow = TIME_GLOW[time];
  const layered = !blurBg && !transparentBg;
  // el fondo ocupa 108% del cuadro (inset -4%); la luna se ubica en esa misma caja para moverse con la camara
  const moon = layered ? moonPlacement(bg.key, box.w * 1.08, box.h * 1.08, bg.pos) : null;
  const moonOk = moon && moon.cx > 0.06 * box.w * 1.08 && moon.cx < 0.94 * box.w * 1.08 && moon.cy > 0.04 * box.h * 1.08 && moon.cy < 0.8 * box.h * 1.08;
  return (
    <div ref={rootRef} className={`sp-root${still ? ' still' : ''}${transparentBg ? ' clear' : ''}`} role="img" aria-label={label || 'Ilustración del cuento'}>
      {!transparentBg && (
        <div className={`sp-bgbox${still ? '' : ` sp-cam-${s.cam || 'in'}`}${bg.dark ? ' dark' : ''}`}>
          <img src={bgUrl(bg.key)} alt="" draggable="false" decoding="async" className="sp-bg" style={{ objectPosition: bg.pos, ...(blurBg ? { filter: 'blur(8px) saturate(1.15)' } : null) }} />
          {layered && (
            <>
              <img src={bgUrl(bg.key)} alt="" draggable="false" decoding="async" className="sp-bg sp-bg-sharp" style={{ objectPosition: bg.pos }} />
              {moonOk && (
                <img
                  src={moonUrl('idle')}
                  alt=""
                  draggable="false"
                  className="sp-moonface"
                  style={{ left: moon.cx, top: moon.cy, width: moon.d, height: moon.d }}
                />
              )}
            </>
          )}
        </div>
      )}
      {!transparentBg && <div className="sp-shade" />}
      {layered && characters && <div className="sp-rays" aria-hidden="true" style={{ '--glow': glow }} />}
      {layered && characters && s.hero && <div className="sp-halo" aria-hidden="true" style={{ '--glow': glow }} />}
      {!still && <Fx extras={s.extras} seed={`${seed}${s.sky}`} />}
      {layered && characters && !still && <Bokeh seed={`${seed}${s.sky}`} glow={glow} />}
      {characters && (
        <>
          {mates(s).map((m, i) => <Character key={`m${i}`} spec={m} role="mate" uid={`${uid}-m${i}`} box={box} />)}
          <Character spec={s.friend} role="friend" uid={`${uid}-f`} box={box} />
          <Character spec={s.hero} role="hero" uid={`${uid}-h`} box={box} />
        </>
      )}
      {layered && characters && (
        <>
          <img src={bgUrl(bg.key)} alt="" draggable="false" decoding="async" className="sp-corner left" style={{ objectPosition: '6% 100%' }} />
          <img src={bgUrl(bg.key)} alt="" draggable="false" decoding="async" className="sp-corner right" style={{ objectPosition: '94% 100%' }} />
        </>
      )}
    </div>
  );
}
