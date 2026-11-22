// Datos y reglas para las imagenes de los cuentos (fondos y personajes recortados del material de Mi Bebe).
const BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';

export const BG_KEYS = [
  'meadow-day', 'forest-path', 'forest-clear', 'forest-glow', 'beach', 'sea', 'under', 'sunset-mtn', 'snow-houses',
  'snow-forest', 'snow-dusk', 'snow-night', 'night-forest', 'night-lake', 'night-field', 'sunset-lake', 'snow-cabin',
];
export const POSES = ['idle', 'wave', 'hop', 'sleep', 'walk'];
// Animales con recorte disponible. El resto (oso, patito, mariposa, luciernaga) conserva su dibujo original.
export const CUT_TYPES = ['bunny', 'owl', 'fox', 'elephant', 'sheep', 'penguin', 'cat', 'dragon', 'turtle', 'whale', 'star'];

export const bgUrl = (key) => `${BASE}cuentos/bg/${key}.webp`;
export const chUrl = (type, pose) => `${BASE}cuentos/ch/${type}-${pose}.webp`;
export const sparkUrl = () => `${BASE}cuentos/ch/spark.webp`;

// Encuadre de cada fondo cuando se recorta a formato horizontal o vertical
const BG_POS = { under: '50% 25%', 'night-forest': '50% 35%', beach: '50% 55%', 'night-field': '50% 30%', 'forest-glow': '50% 60%', 'sea': '50% 50%' };
export const bgPosition = (key) => BG_POS[key] || '50% 50%';

export function hashStr(str) {
  let h = 2166136261;
  const s = String(str);
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const pick = (list, seed) => list[hashStr(seed) % list.length];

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

/** Otro fondo distinto al principal (para las instantaneas de las paginas con composicion). */
export function pickOtherBgs(mainKey, seed, n = 2) {
  const pool = BG_KEYS.filter((k) => k !== mainKey);
  const out = [];
  let h = hashStr(seed);
  while (out.length < n) {
    const k = pool[h % pool.length];
    if (!out.includes(k)) out.push(k);
    h = Math.imul(h ^ (h >>> 7), 2654435761) >>> 0;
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
