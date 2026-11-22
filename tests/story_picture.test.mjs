// Pruebas de las imagenes de cuentos: fondos, recortes y division del texto (sin navegador).
// Uso (desde la raiz del frontend): node tests/story_picture.test.mjs
import { register, createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

register('data:text/javascript,' + encodeURIComponent(
  "export async function resolve(s,c,n){try{return await n(s,c);}catch(e){if(s.startsWith('.'))return n(s+'.js',c);throw e;}}",
));
const here = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(here, '..', 'public', 'cuentos');
const sp = await import('../src/components/stories/pictureData.js');

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASA ' : 'FALLA'} ${name}${ok || !detail ? '' : ' -> ' + detail}`);
};

// Recursos existen
const missingBg = sp.BG_KEYS.filter((k) => !fs.existsSync(path.join(pub, 'bg', `${k}.webp`)));
check('todos los fondos existen', missingBg.length === 0, missingBg.join(','));
const missingCh = [];
sp.CUT_TYPES.forEach((t) => sp.POSES.forEach((p) => { if (!fs.existsSync(path.join(pub, 'ch', `${t}-${p}.webp`))) missingCh.push(`${t}-${p}`); }));
check('todos los recortes por pose existen', missingCh.length === 0, missingCh.join(','));
check('estrella de adorno existe', fs.existsSync(path.join(pub, 'ch', 'spark.webp')));

// Luna con carita: queda dentro del fondo y encima de la luna pintada
const mp = sp.moonPlacement('night-forest', 312, 324, sp.bgPosition('night-forest'));
check('la luna con carita se ubica sobre la luna del fondo', mp && mp.cx > 0 && mp.cx < 312 && mp.cy > 0 && mp.cy < 324 && mp.d > 40, JSON.stringify(mp));
check('fondos sin luna no llevan carita', sp.moonPlacement('meadow-day', 312, 324) === null);
for (const k of Object.keys(sp.MOON_ANCHOR)) check(`ancla de luna valida: ${k}`, sp.BG_SIZE[k] && sp.MOON_ANCHOR[k].x > 0 && sp.MOON_ANCHOR[k].x < 1 && sp.MOON_ANCHOR[k].y > 0 && sp.MOON_ANCHOR[k].y < 1);
const missingMoon = ['idle', 'wave', 'hop', 'walk', 'sleep'].filter((p) => !fs.existsSync(path.join(pub, 'ch', `moon-${p}.webp`)));
check('recortes de la luna existen', missingMoon.length === 0, missingMoon.join(','));

// Todas las combinaciones cielo/suelo dan un fondo valido
const skies = ['dawn', 'day', 'dusk', 'night', 'aurora', 'storm', 'deep'];
const grounds = ['meadow', 'forest', 'sea', 'hills', 'garden', 'snow', 'pond', 'underwater', 'clouds'];
let badCombo = 0;
skies.forEach((sky) => grounds.forEach((ground) => {
  const r = sp.pickBg({ sky, ground, extras: ['rainbow', 'mountains'] }, 'x');
  if (!sp.BG_KEYS.includes(r.key)) badCombo += 1;
}));
check('63 combinaciones cielo/suelo -> fondo valido', badCombo === 0, String(badCombo));
check('el fondo es estable para un mismo cuento', sp.pickBg({ sky: 'day', ground: 'forest' }, 'abc').key === sp.pickBg({ sky: 'day', ground: 'forest' }, 'abc').key);
check('mar de noche -> lago nocturno', sp.pickBg({ sky: 'night', ground: 'sea' }, 'a').key === 'night-lake');

// Texto: dividir en oraciones no pierde ni cambia nada
const samples = [
  'Una mañana, cuando el sol se asomó rosado, Greta salió de su pantano. —Quiero ver qué hay más allá de la colina —dijo. Y con un paso lento, pero firme, empezó su viaje.',
  '—No lo sé —respondió Greta—. Voy descubriendo. Me gusta ver cosas nuevas. —Te acompañaré un rato —dijo la mariposa. Y se posó sobre su caparazón como un adorno vivo.',
  'Texto sin puntuacion final',
  '"¿Quién eres?", preguntó el búho. ¡Qué sorpresa!',
];
const norm = (t) => t.replace(/\s+/g, ' ').trim();
samples.forEach((t, i) => check(`texto ${i + 1}: las oraciones reconstruyen el original`, norm(sp.splitSentences(t).map((x) => x.t).join(' ')) === norm(t)));
check('detecta dialogo con raya', sp.hasDialogue('—Hola —dijo.') && !sp.hasDialogue('Un dia soleado.'));

// Catalogo real (si el backend esta junto al frontend)
const catalog = path.join(here, '..', '..', 'backend_control_prenatal', 'src', 'data', 'storyCatalog.js');
if (fs.existsSync(catalog)) {
  const { stories } = createRequire(import.meta.url)(catalog);
  let scenes = 0; let badBg = 0; let badText = 0; let badHab = 0; let badMate = 0; const noCut = new Set();
  stories.forEach((s) => {
    const all = [s.coverScene, ...s.pages.map((p) => p.scene)].filter(Boolean);
    all.forEach((sc) => {
      scenes += 1;
      if (!sp.BG_KEYS.includes(sp.pickBg(sc, s.slug).key)) badBg += 1;
      if (sc.hero && !sp.allowedBgs([sc.hero.type, sc.friend && sc.friend.type]).includes(sp.pickBg(sc, s.slug).key)) badHab += 1;
      (sc.mates || []).forEach((m) => { if (!sp.hasCut(m.type)) badMate += 1; });
      [sc.hero, sc.friend].forEach((c) => { if (c && !sp.hasCut(c.type)) noCut.add(c.type); });
    });
    s.pages.forEach((p) => { if (p.text && norm(sp.splitSentences(p.text).map((x) => x.t).join(' ')) !== norm(p.text)) badText += 1; });
  });
  check(`catalogo: ${stories.length} cuentos, ${scenes} escenas con fondo valido`, badBg === 0, String(badBg));
  check('catalogo: el fondo de cada escena corresponde al habitat del protagonista', badHab === 0, String(badHab));
  check('catalogo: los acompanantes tienen recorte', badMate === 0, String(badMate));
  check('catalogo: ningun texto cambia al dividirlo en oraciones', badText === 0, String(badText));
  console.log(`INFO animales sin recorte (conservan su dibujo): ${[...noCut].sort().join(', ')}`);
} else {
  console.log('INFO catalogo del backend no encontrado: se omiten las pruebas con los 64 cuentos');
}

console.log(failed ? `\n${failed} FALLAS` : '\nTODO OK');
process.exit(failed ? 1 : 0);
