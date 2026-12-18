import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import StoryScene from "./stories/StoryScene";
import ModuleIcon from "./ModuleIcons";
import { api } from "../api/client";
import { LullabyPlayer } from "../utils/lullaby";

// ---------------------------------------------------------------------------
// Vitrina publica de cuentos: portadas y melodias, sin mostrar el texto de las paginas.
// ---------------------------------------------------------------------------
export default function StoriesShowcase() {
  const [items, setItems] = useState(null);
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const player = useRef(null);

  useEffect(() => {
    let alive = true;
    api.previewStories()
      .then((res) => {
        if (!alive) return;
        const list = res?.items || [];
        // Los gratuitos primero, para que la vitrina muestre lo que cualquiera puede leer
        setItems([...list.filter((x) => x.free), ...list.filter((x) => !x.free)]);
      })
      .catch(() => { if (alive) setItems([]); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    player.current = new LullabyPlayer();
    player.current.setVolume(0.5);
    return () => { player.current?.dispose(); player.current = null; };
  }, []);

  if (!items || items.length === 0) return null;
  const story = items[Math.min(selected, items.length - 1)];

  const choose = async (i) => {
    setSelected(i);
    if (playing) await player.current?.start(items[i].music);
  };

  const toggle = async () => {
    if (playing) {
      player.current?.stop();
      setPlaying(false);
    } else {
      const ok = await player.current?.start(story.music);
      setPlaying(Boolean(ok));
    }
  };

  return (
    <section id="cuentos" className="scroll-mt-24">
      <div className="card !p-0 overflow-hidden">
        <div className="grid lg:grid-cols-5">
          <div className="lg:col-span-3 relative aspect-[4/3] lg:aspect-auto lg:min-h-[420px] overflow-hidden bg-surface-container">
            <StoryScene key={story.slug} scene={story.coverScene} uid={`ex-${story.slug}`} label={`Portada de ${story.title}`} />
            <div className="absolute left-3 bottom-3 right-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggle}
                aria-pressed={playing}
                className="h-11 px-4 rounded-full bg-white/90 backdrop-blur text-primary text-sm font-bold inline-flex items-center gap-2 shadow-cloud-sm active:scale-95"
              >
                <ModuleIcon name={playing ? "close" : "play"} className="w-4 h-4" />
                {playing ? "Detener melodía" : "Escuchar la melodía"}
              </button>
              <span className="px-3 py-1.5 rounded-full bg-white/90 text-xs font-semibold text-on-surface">
                {story.minutes} min, {story.pageCount} páginas
              </span>
            </div>
          </div>

          <div className="lg:col-span-2 p-6 sm:p-8 flex flex-col gap-4 justify-center ">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight">
              Cuentos para soñar, con música y dibujos que se mueven
            </h2>
            <p className="text-base text-on-surface-variant leading-relaxed">
              {items.length} cuentos originales (3 gratis y el resto con membresía) que se leen como un libro de verdad: las páginas se voltean, los personajes
              parpadean y respiran, y cada historia tiene su propia melodía instrumental de tono bajo para acompañar la lectura.
            </p>
            <div className="rounded-2xl bg-white/80 p-4">
              <p className="font-display text-lg font-semibold text-on-surface">{story.title}</p>
              <p className="text-sm text-on-surface-variant mt-1">{story.summary}</p>
              <p className="text-sm font-semibold text-primary mt-2">Edad sugerida: {story.ageRange}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/crear-cuenta" className="btn-primary !w-auto !px-6 !py-2.5 text-sm">Crear cuenta gratis</Link>
              <a href="#planes" className="btn-secondary !w-auto !px-6 !py-2.5 text-sm">Ver planes (desde $20.000)</a>
            </div>
            <p className="text-sm text-on-surface-variant">
              Incluido en el Plan Crianza y Bienestar y en el Plan VIP. Papá lo disfruta con el plan de mamá.
            </p>
          </div>
        </div>

        <div className="p-4 sm:p-6 border-t border-outline-variant/40">
          <p className="text-base font-semibold mb-3">Biblioteca</p>
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none" role="listbox" aria-label="Cuentos disponibles">
            {items.slice(0, 16).map((it, i) => (
              <button
                key={it.slug}
                type="button"
                role="option"
                aria-selected={i === selected}
                onClick={() => choose(i)}
                className={`group shrink-0 w-40 rounded-2xl overflow-hidden border-2 text-left transition-all active:scale-95 ${
                  i === selected ? "border-primary shadow-cloud-sm" : "border-outline-variant/40 hover:border-primary/50"
                }`}
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <StoryScene scene={it.coverScene} uid={`ex-t-${it.slug}`} label={`Portada de ${it.title}`} still />
                </div>
                <p className="text-sm font-semibold text-on-surface leading-snug p-2.5 line-clamp-3">
                  {it.free && <span className="mr-1 text-on-secondary-container font-bold">Gratis:</span>}{it.title}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
