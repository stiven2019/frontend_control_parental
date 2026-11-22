// Datos y reglas para las imagenes de los cuentos (fondos y personajes recortados del material de Mi Bebe).
const BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';

export const BG_KEYS = [
  'meadow-day', 'forest-path', 'forest-clear', 'forest-glow', 'beach', 'sea', 'under', 'sunset-mtn', 'snow-houses',
  'snow-forest', 'snow-dusk', 'snow-night', 'night-forest', 'night-lake', 'night-field', 'sunset-lake', 'snow-cabin',
];
// Proporcion ancho/alto de cada recorte (para mantener al personaje dentro del cuadro sin depender de que la imagen ya haya cargado)
export const CHAR_ASPECT = {"bunny":{"hop":0.786,"idle":0.553,"sleep":0.824,"walk":0.624,"wave":0.666},"cat":{"hop":0.734,"idle":0.625,"sleep":0.524,"walk":0.521,"wave":0.657},"dolphin":{"hop":0.896,"idle":0.896,"sleep":0.896,"walk":0.896,"wave":0.896},"dragon":{"hop":1.114,"idle":1.053,"sleep":1.505,"walk":1.197,"wave":0.813},"dragonfly":{"hop":1.299,"idle":1.245,"sleep":1.552,"walk":1.192,"wave":1.295},"elephant":{"hop":1.048,"idle":0.958,"sleep":0.78,"walk":0.992,"wave":1.035},"fox":{"hop":0.625,"idle":0.856,"sleep":1.502,"walk":0.762,"wave":0.741},"moon":{"hop":1.003,"idle":0.997,"sleep":0.892,"walk":0.997,"wave":0.997},"owl":{"hop":1.229,"idle":1.028,"sleep":0.734,"walk":1.028,"wave":1.231},"penguin":{"hop":0.718,"idle":0.743,"sleep":0.496,"walk":0.72,"wave":0.72},"seal":{"hop":0.972,"idle":0.972,"sleep":0.972,"walk":0.972,"wave":0.972},"sheep":{"hop":1.021,"idle":1.066,"sleep":1.538,"walk":1.066,"wave":0.878},"star":{"hop":1.046,"idle":1.036,"sleep":1.036,"walk":1.036,"wave":1.042},"turtle":{"hop":0.775,"idle":1.308,"sleep":1.681,"walk":0.913,"wave":0.813},"whale":{"hop":0.827,"idle":1.171,"sleep":1.171,"walk":1.171,"wave":0.827}};
export const aspectOf = (type, pose) => (CHAR_ASPECT[type] && CHAR_ASPECT[type][pose]) || 1.06;
export const POSES = ['idle', 'wave', 'hop', 'sleep', 'walk'];
// Personajes con recorte disponible. El resto (oso, patito, mariposa, luciernaga) conserva su dibujo original.
export const CUT_TYPES = ['bunny', 'owl', 'fox', 'elephant', 'sheep', 'penguin', 'cat', 'dragon', 'turtle', 'whale', 'star', 'dolphin', 'seal', 'moon', 'dragonfly'];

export const bgUrl = (key) => `${BASE}cuentos/bg/${key}.webp`;
export const chUrl = (type, pose) => `${BASE}cuentos/ch/${type}-${pose}.webp`;
export const moonUrl = (pose = 'idle') => `${BASE}cuentos/ch/moon-${pose}.webp`;
export const sparkUrl = () => `${BASE}cuentos/ch/spark.webp`;

// Encuadre de cada fondo cuando se recorta a formato horizontal o vertical
const BG_POS = { under: '50% 25%', 'night-forest': '50% 35%', beach: '50% 55%', 'night-field': '50% 30%', 'forest-glow': '50% 60%', 'sea': '50% 50%' };
// Tamano real de cada fondo (para ubicar cosas encima del fondo con la misma geometria de object-fit: cover)
export const BG_SIZE = {
  beach: [1024, 1024], 'forest-clear': [740, 411], 'forest-glow': [1100, 911], 'forest-path': [1100, 684], 'meadow-day': [1100, 821],
  'night-field': [619, 740], 'night-forest': [928, 1152], 'night-lake': [626, 391], sea: [1100, 886], 'snow-cabin': [1100, 614],
  'snow-dusk': [740, 494], 'snow-forest': [1100, 614], 'snow-houses': [1100, 614], 'snow-night': [740, 493], 'sunset-lake': [576, 384],
  'sunset-mtn': [1100, 619], under: [768, 1376],
};
// Donde esta la luna pintada en cada fondo (fraccion del ancho/alto de la imagen y radio como fraccion del ancho)
export const MOON_ANCHOR = {
  'night-forest': { x: 0.6, y: 0.25, r: 0.17 },
  'snow-cabin': { x: 0.27, y: 0.13, r: 0.035 },
  'snow-night': { x: 0.57, y: 0.26, r: 0.04 },
  'night-lake': { x: 0.53, y: 0.34, r: 0.04 },
};

/** Posicion y tamano (px) de la carita de la luna sobre la luna pintada, dentro de una caja de w x h con el fondo en cover. */
export function moonPlacement(key, w, h, pos = '50% 50%') {
  const a = MOON_ANCHOR[key];
  const size = BG_SIZE[key];
  if (!a || !size || !w || !h) return null;
  const [W, H] = size;
  const [px, py] = String(pos).split(' ').map((v) => parseFloat(v) / 100);
  const sc = Math.max(w / W, h / H);
  const dw = W * sc; const dh = H * sc;
  const cx = (w - dw) * (Number.isFinite(px) ? px : 0.5) + a.x * dw;
  const cy = (h - dh) * (Number.isFinite(py) ? py : 0.5) + a.y * dh;
  const d = Math.max(2.15 * a.r * dw, 0.2 * w);
  return { cx, cy, d };
}

export const bgPosition = (key) => BG_POS[key] || '50% 50%';

export function hashStr(str) {
  let h = 2166136261;
  const s = String(str);
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const pick = (list, seed) => list[hashStr(seed) % list.length];


// ---- Habitat: cada animal solo aparece en fondos que le corresponden ----
const NIGHT_BG = ['night-field', 'night-forest', 'night-lake', 'snow-night', 'snow-cabin', 'snow-houses'];
const TWILIGHT_BG = ['sunset-mtn', 'sunset-lake', 'forest-glow', 'snow-dusk'];
const SNOW = ['snow-houses', 'snow-forest', 'snow-dusk', 'snow-night', 'snow-cabin'];
const SEA = ['sea', 'under', 'night-lake', 'sunset-lake'];
const FOREST = ['forest-path', 'forest-clear', 'forest-glow', 'night-forest'];
const HABITAT = {
  elephant: ['meadow-day', 'forest-path', 'sunset-mtn', 'sunset-lake', 'night-field', 'night-lake', 'beach'],
  penguin: [...SNOW, 'sea'],
  whale: SEA, dolphin: SEA, seal: [...SEA, 'beach', 'snow-dusk'],
  turtle: ['beach', 'sea', 'under', 'forest-clear', 'forest-path', 'meadow-day', 'night-lake', 'sunset-lake'],
  owl: [...FOREST, 'night-field'],
  fox: [...FOREST, 'meadow-day', 'snow-forest', 'night-field'],
  bear: [...FOREST, 'meadow-day', 'snow-forest', 'night-field'],
  bunny: ['meadow-day', 'forest-path', 'forest-clear', 'night-field', 'sunset-mtn', 'night-forest'],
  sheep: ['meadow-day', 'forest-path', 'sunset-mtn', 'night-field', 'forest-clear'],
  cat: ['meadow-day', 'forest-clear', 'forest-path', 'night-field', 'sunset-lake', 'snow-houses', 'snow-cabin', 'night-forest'],
  dragon: ['sunset-mtn', 'forest-path', 'forest-glow', 'night-forest', 'night-field', 'night-lake', 'snow-night', 'snow-forest', 'meadow-day'],
  duck: ['sunset-lake', 'night-lake', 'forest-clear', 'meadow-day', 'forest-path'],
  butterfly: ['meadow-day', 'forest-path', 'forest-clear', 'sunset-mtn', 'night-field'],
  dragonfly: ['meadow-day', 'forest-path', 'forest-clear', 'night-field', 'sunset-lake'],
  firefly: ['forest-glow', 'night-forest', 'night-field', 'night-lake', 'forest-clear'],
  star: [...NIGHT_BG, 'sunset-lake', 'sunset-mtn', 'meadow-day', 'forest-glow'],
  moon: [...NIGHT_BG, 'sunset-lake'],
};
const timeOf = (key) => (NIGHT_BG.includes(key) ? 'night' : TWILIGHT_BG.includes(key) ? 'dusk' : 'day');
const skyTime = (sky) => (sky === 'night' || sky === 'aurora' ? 'night' : sky === 'dusk' || sky === 'dawn' ? 'dusk' : 'day');

/** Fondos validos para un conjunto de personajes (interseccion; si queda vacia, manda el protagonista). */
export function allowedBgs(types = []) {
  const lists = types.filter(Boolean).map((t) => HABITAT[t]).filter(Boolean);
  if (!lists.length) return BG_KEYS;
  let inter = lists[0].filter((k) => lists.every((l) => l.includes(k)));
  if (inter.length < 2) inter = lists[0];
  return inter;
}

function fitBg(key, scene, seed) {
  const types = [scene.hero && scene.hero.type, scene.friend && scene.friend.type];
  const ok = allowedBgs(types);
  if (ok.includes(key)) return key;
  const want = skyTime(scene.sky || 'day');
  const same = ok.filter((k) => timeOf(k) === want);
  const pool = same.length ? same : ok;
  return pool[hashStr(`${seed}${key}`) % pool.length];
}

/** Elige el fondo segun el cielo y el suelo de la escena. Es estable para un mismo cuento. */
export function pickBg(scene, seed = '') {
  const s = scene || {};
  const sky = s.sky || 'day';
  const ground = s.ground || 'meadow';
  const night = sky === 'night' || sky === 'aurora';
  const twilight = sky === 'dusk' || sky === 'dawn';
  const extras = new Set(s.extras || []);
  let key;
  if (ground === 'underwater' || sky === 'deep') key = 'under';
  else if (ground === 'sea') key = night ? 'night-lake' : twilight ? 'sunset-lake' : pick(['sea', 'beach'], `${seed}sea`);
  else if (ground === 'snow') key = night ? pick(['snow-night', 'snow-cabin'], `${seed}sn`) : sky === 'dusk' ? 'snow-dusk' : pick(['snow-forest', 'snow-houses'], `${seed}sd`);
  else if (ground === 'forest') key = night ? 'night-forest' : twilight ? 'forest-glow' : pick(['forest-path', 'forest-clear'], `${seed}fo`);
  else if (ground === 'pond') key = night ? 'night-lake' : twilight ? 'sunset-lake' : 'forest-clear';
  else if (night) key = pick(['night-field', 'night-forest'], `${seed}nf`);
  else if (sky === 'dusk') key = pick(['sunset-mtn', 'sunset-lake'], `${seed}du`);
  else if (sky === 'dawn') key = extras.has('rainbow') ? 'meadow-day' : 'sunset-mtn';
  else if (sky === 'storm') key = 'forest-clear';
  else key = extras.has('mountains') && ground === 'hills' ? 'sunset-mtn' : 'meadow-day';
  key = fitBg(key, s, seed);
  return { key, pos: bgPosition(key), dark: sky === 'storm' };
}

export function poseFor(action) {
  switch (action) {
    case 'sleep': return 'sleep';
    case 'wave': return 'wave';
    case 'hop': case 'dance': case 'fly': case 'float': return 'hop';
    case 'walk': case 'swim': case 'sway': return 'walk';
    default: return 'idle';
  }
}

export const hasCut = (type) => CUT_TYPES.includes(type);

/** Otros fondos del mismo habitat (para las instantaneas de las paginas con composicion). */
export function pickOtherBgs(mainKey, seed, n = 2, scene = null) {
  const types = scene ? [scene.hero && scene.hero.type, scene.friend && scene.friend.type] : [];
  const want = scene ? skyTime(scene.sky || 'day') : null;
  let pool = allowedBgs(types).filter((k) => k !== mainKey);
  const sameTime = pool.filter((k) => !want || timeOf(k) === want);
  if (sameTime.length >= n) pool = sameTime;
  if (pool.length < n) pool = [...pool, ...BG_KEYS.filter((k) => k !== mainKey && !pool.includes(k) && allowedBgs(types).includes(k))];
  if (!pool.length) pool = BG_KEYS.filter((k) => k !== mainKey);
  const out = [];
  let h = hashStr(seed);
  let guard = 0;
  while (out.length < Math.min(n, pool.length) && guard < 50) {
    const k = pool[h % pool.length];
    if (!out.includes(k)) out.push(k);
    h = Math.imul(h ^ (h >>> 7), 2654435761) >>> 0;
    guard += 1;
  }
  return out;
}

// ---- Texto ----
const DIALOGUE = /[—"“«]/;
/** Parte el texto en oraciones sin perder nada (al unir `t` con un espacio se obtiene el texto original). */
export function splitSentences(text) {
  const src = String(text || '');
  const parts = [];
  let start = 0;
  for (let i = 0; i < src.length; i += 1) {
    if (/\s/.test(src[i])) {
      let j = i - 1;
      while (j >= 0 && /["”»')]/.test(src[j])) j -= 1;
      let k = i;
      while (k < src.length && /\s/.test(src[k])) k += 1;
      const next = src[k] || '';
      const ellipsis = j >= 0 && src[j] === '…' || (j >= 2 && src.slice(j - 2, j + 1) === '...');
      const continues = ellipsis && /[a-záéíóúñ¿¡]/.test(next);
      if (j >= 0 && /[.!?…]/.test(src[j]) && i > start && !continues && k < src.length) {
        parts.push(src.slice(start, i));
        start = k;
        i = k - 1;
      }
    }
  }
  if (start < src.length) parts.push(src.slice(start));
  const merged = [];
  parts.forEach((r) => {
    if (merged.length && /^[,;:)"”»]/.test(r.trim())) merged[merged.length - 1] += ` ${r}`;
    else merged.push(r);
  });
  return merged.map((raw) => ({ raw, t: raw.trim(), quote: DIALOGUE.test(raw) })).filter((x) => x.t.length);
}
export const hasDialogue = (text) => DIALOGUE.test(String(text || ''));
