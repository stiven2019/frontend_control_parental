import { Link, Routes, Route } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { MomCare, BabyCare } from "./Content";
import StoryScene from "../components/stories/StoryScene";
import ModuleIcon from "../components/ModuleIcons";
import { ClayIcon, Pill } from "../components/ui";
import { api } from "../api/client";
import { LullabyPlayer } from "../utils/lullaby";

const SUPPORT_WHATSAPP = String(import.meta.env.VITE_SUPPORT_WHATSAPP || '573122031777').replace(/\D/g, '');
const FREE = "Gratis";

// Lo que ofrece la app. El número de módulos que se anuncia sale de esta lista: al agregar uno, se actualiza solo.
const MODULES = [
  {
    id: "gestacion", category: "embarazo", icon: "baby", tone: "rosa", title: "Mi bebé en gestación", plan: "Desde el Plan Esencial",
    description: "Tu semana exacta, la fecha probable de parto y el desarrollo de tu bebé, comparado con frutas y verduras.",
    points: ["Desarrollo semana a semana", "Cuenta regresiva al parto"],
  },
  {
    id: "controles", category: "salud", icon: "steth", tone: "aqua", title: "Controles prenatales", plan: "Desde el Plan Esencial", isNew: true,
    description: "Guarda la lectura de mamá y la del bebé en el mismo reporte, aunque sean de días distintos, y edítalas cuando quieras.",
    points: ["Presión, peso y altura uterina", "Latidos, peso y talla del bebé", "Próxima cita"],
  },
  {
    id: "alimentos", category: "salud", icon: "food", tone: "durazno", title: "Alimentos y recetas", plan: FREE, isNew: true,
    description: "Qué puede comer tu bebé según su edad, ideas para cuidarte en la lactancia y recetas con su preparación paso a paso.",
    points: ["Filtro por edad", "Alimentos que conviene evitar", "Fuente en cada ficha"],
  },
  {
    id: "carnet", category: "salud", icon: "carnet", tone: "aqua", title: "Carnet de salud infantil", plan: "Desde el Plan Gestación y Bebé Nacido", isNew: true,
    description: "Curvas de peso y talla con las referencias de la OMS de 0 a 5 años, vacunas del esquema PAI y controles de pediatría.",
    points: ["Curvas con percentiles 3, 50 y 97", "Vacunas y próximas dosis", "Hitos del desarrollo"],
  },
  {
    id: "medicamentos", category: "salud", icon: "pill", tone: "rosa", title: "Medicamentos y vitaminas", plan: FREE, isNew: true,
    description: "Anota dosis y horarios, recibe avisos cada 4, 6, 8 o 12 horas y marca cada toma.",
    points: ["Historial de tomas", "Suplementos prenatales"],
  },
  {
    id: "alarmas", category: "embarazo", icon: "bell", tone: "durazno", title: "Recordatorios y alarmas", plan: "Desde el Plan Esencial", isNew: true,
    description: "Alarmas con sonido y notificaciones en tu teléfono, una vez o repetidas cada día, semana o mes. Te avisamos la tarde anterior a tus controles y citas.",
    points: ["Citas, exámenes y vacunas", "Aviso el día anterior"],
  },
  {
    id: "album", category: "familia", icon: "camera", tone: "lila", title: "Álbum y recuerdos", plan: "Plan VIP", isNew: true,
    description: "Guarda fotos de tu pancita, las ecografías y los momentos en familia. La app te los trae de vuelta: “Hoy hace 8 días subiste este recuerdo”.",
    points: ["Fotos por semana", "Notas y fechas", "Descarga del álbum"],
  },
  {
    id: "calendario", category: "embarazo", icon: "calendar", tone: "lila", title: "Calendario", plan: "Desde el Plan Esencial",
    description: "Controles, medicamentos y recordatorios juntos en una sola vista.",
    points: ["Citas y fechas clave"],
  },
  {
    id: "documentos", category: "salud", icon: "folder", tone: "lila", title: "Documentos y ecografías", plan: "Plan VIP",
    description: "Ten a la mano ecografías, fórmulas, órdenes y resultados. Ábrelos dentro de la app o descárgalos.",
    points: ["PDF e imágenes", "Búsqueda rápida"],
  },
  {
    id: "sintomas", category: "bienestar", icon: "pulse", tone: "aqua", title: "Registro de síntomas", plan: FREE,
    description: "Anota náuseas, cansancio, dolores y ánimo para contárselos a tu médico.",
    points: ["Historial por día"],
  },
  {
    id: "test", category: "bienestar", icon: "mind", tone: "lila", title: "Test de bienestar emocional", plan: "Desde el Plan Gestación y Bebé Nacido",
    description: "Cuestionario orientativo basado en la escala de Edimburgo, para el embarazo y el posparto. No reemplaza a un profesional.",
    points: ["Resultado orientativo", "Recursos de apoyo"],
  },
  {
    id: "diario", category: "bienestar", icon: "book", tone: "rosa", title: "Diario", plan: "Plan VIP",
    description: "Escribe pensamientos y cartas para tu bebé. Papá también puede participar.",
    points: ["Entradas por semana"],
  },
  {
    id: "ejercicios", category: "bienestar", icon: "play", tone: "durazno", title: "Ejercicios para el parto", plan: "Plan Crianza o VIP",
    description: "Respiración, movilidad y preparación para el parto, paso a paso, con videos de referencia en YouTube.",
    points: ["Sección para papá"],
  },
  {
    id: "cuentos", category: "familia", icon: "storybook", tone: "lila", title: "Cuentos para soñar", plan: "3 gratis, resto con Plan Crianza o VIP",
    description: "Cuentos originales que se leen como un libro, con dibujos animados y una melodía para cada historia.",
    points: ["Para leer desde la gestación"],
  },
  {
    id: "libro", category: "familia", icon: "heart", tone: "rosa", title: "Libro de recuerdos", plan: "Plan Crianza o VIP",
    description: "Reúne tus fotos, controles y notas en un libro que se arma solo y puedes imprimir o guardar en PDF.",
    points: ["Línea de tiempo de tu embarazo"],
  },
  {
    id: "familia", category: "familia", icon: "family", tone: "aqua", title: "Papá y familia", plan: "Plan VIP",
    description: "Invita a papá y a los abuelos con un código QR que vence a los 15 minutos.",
    points: ["Un papá por embarazo", "Familiares en solo lectura"],
  },
  {
    id: "guias", category: "embarazo", icon: "sprout", tone: "aqua", title: "Guías de cuidado", plan: FREE,
    description: "Desarrollo semana a semana, signos de alarma, cuidados del recién nacido y lactancia.",
    points: ["Cuándo ir a urgencias"],
  },
];

const CATEGORIES = [
  { id: "todos", label: "Todos" },
  { id: "nuevo", label: "Lo nuevo" },
  { id: "salud", label: "Salud y alimentación" },
  { id: "embarazo", label: "Embarazo y avisos" },
  { id: "bienestar", label: "Bienestar" },
  { id: "familia", label: "Familia y recuerdos" },
];

const STAGES = [
  { icon: "baby", tone: "rosa", title: "Durante el embarazo", text: "Sigue el desarrollo de tu bebé, guarda tus controles y recibe avisos de citas y vitaminas." },
  { icon: "heart", tone: "durazno", title: "Cuando llega el parto", text: "Ten a la mano las señales de parto y los signos de alarma, con papá acompañando. Al nacer tu bebé, activas su carnet." },
  { icon: "carnet", tone: "aqua", title: "Los primeros años", text: "Vacunas, curvas de peso y talla, controles de pediatría y qué puede comer según su edad." },
];

const ASSURANCES = [
  { title: "Sin cobros automáticos", text: "Transfieres por Nequi o Daviplata y tienes 30 días de acceso." },
  { title: "Te avisamos antes", text: "Recibes un correo 7 días antes de que venza tu plan." },
  { title: "Tus datos no se borran", text: "Tus fotos y registros se conservan aunque el plan venza." },
];

const EXPLORE_PLANS = [
  {
    id: "full",
    name: "Plan VIP Toda la App",
    badge: "Acceso total",
    priceFormatted: "50.000",
    period: "mes",
    popular: true,
    description:
      `Acceso completo a los ${MODULES.length} módulos: salud, carnet infantil, familia, bienestar y cuentos.`,
    features: [
      "Mi Bebé en Gestación (Semana a semana, pataditas y FCF)",
      "Carnet de Salud Infantil (Curvas OMS y 20 Vacunas PAI)",
      "Cuidados del Bebé Nacido y guías clínicas",
      "Alarmas sonoras y Recordatorios Web Push en segundo plano",
      "Controles Médicos Prenatales y Pediátricos con diagnósticos",
      "Expediente de Documentos y Ecografías (Visor de PDF/fotos)",
      "Álbum de Fotos del Embarazo y del Bebé",
      "Cuentos animados con música, ejercicios con video y Libro de Recuerdos",
      "Test Emocional Perinatal (Escala EPDS) y Diario Íntimo",
      "Módulo de Papá (1 solo papá) y Lazos Familiares (QR 15 min)",
      "Alerta preventiva por correo 1 semana antes de vencer",
    ],
  },
  {
    id: "crianza",
    name: "Plan Crianza y Bienestar",
    badge: "Nuevo",
    priceFormatted: "20.000",
    period: "mes",
    popular: false,
    description:
      "Para disfrutar el embarazo y los primeros meses: cuentos con música, ejercicios con video y tu libro de recuerdos.",
    features: [
      "Cuentos para Soñar: 64 cuentos animados con música instrumental (3 son gratis para todos)",
      "Ejercicios de embarazo y parto con videos de referencia",
      "Libro de Recuerdos listo para imprimir",
      "Papá comparte cuentos y ejercicios con tu plan",
      "Acceso permanente a módulos gratuitos",
      "Alerta preventiva por correo 1 semana antes de vencer",
    ],
  },
  {
    id: "salud",
    name: "Plan Gestación y Bebé Nacido",
    badge: "Clínico y pediátrico",
    priceFormatted: "30.000",
    period: "mes",
    popular: false,
    description:
      "Ideal para el seguimiento médico del embarazo y los primeros meses del bebé.",
    features: [
      "Mi Bebé en Gestación (Desarrollo y métricas fetales)",
      "Carnet de Salud Infantil (Curvas OMS de peso/talla)",
      "Esquema completo de 20 Vacunas PAI de Colombia",
      "Controles médicos prenatales y pediátricos",
      "Alarmas sonoras y Recordatorios activos",
      "Calendario Perinatal de Citas Médicas",
      "Test de Bienestar Emocional Materno",
      "Alerta preventiva por correo 1 semana antes de vencer",
    ],
  },
  {
    id: "basico",
    name: "Plan Esencial Médico",
    badge: "Esencial",
    priceFormatted: "15.000",
    period: "mes",
    popular: false,
    description:
      "Acompañamiento prenatal obstétrico básico para tus consultas y citas médicas.",
    features: [
      "Mi Bebé en Gestación (Seguimiento prenatal)",
      "Registro de Controles Médicos Prenatales",
      "Alarmas de citas médicas y tomas de salud",
      "Calendario Perinatal sincronizado",
      "Acceso permanente a módulos gratuitos",
      "Alerta preventiva por correo 1 semana antes de vencer",
    ],
  },
];

// ---------------------------------------------------------------------------
// Vitrina publica de cuentos: portadas y melodias, sin mostrar el texto de las paginas.
// ---------------------------------------------------------------------------
function StoriesShowcase() {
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

const H2 = "font-display text-2xl sm:text-3xl font-semibold leading-tight";

export default function GuestExplore() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3">
        <div className="glass-float rounded-full max-w-[1180px] mx-auto pl-4 pr-2 py-2 flex items-center justify-between gap-3">
          <Link to="/" className="min-h-11 inline-flex items-center gap-2 font-display text-lg font-semibold whitespace-nowrap">
            <ModuleIcon name="heart" className="w-5 h-5 text-primary" /> Mi Bebé
          </Link>
          <nav aria-label="Secciones" className="hidden lg:flex items-center gap-1 text-sm font-semibold">
            {[["#modulos", "Funciones"], ["#cuentos", "Cuentos"], ["#planes", "Planes"], ["#familia", "Familia"], ["#guias", "Guías"], ["#soporte", "Soporte"]].map(([href, label]) => (
              <a key={href} href={`/explorar${href}`} className="min-h-11 px-3 inline-flex items-center rounded-full hover:bg-white">{label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <Link to="/iniciar-sesion" className="min-h-11 px-3 sm:px-4 inline-flex items-center rounded-full text-sm font-semibold text-primary whitespace-nowrap">Iniciar sesión</Link>
            <Link to="/crear-cuenta" className="hidden sm:inline-flex min-h-11 px-5 items-center rounded-full grad-primary text-sm font-semibold whitespace-nowrap">Crear cuenta gratis</Link>
          </div>
        </div>
      </header>

      <main className="max-w-[1180px] mx-auto px-5 sm:px-8 pb-20">
        <Routes>
          <Route index element={<GuestHome />} />
          <Route path="cuidados-mama" element={<MomCare />} />
          <Route path="cuidados-bebe" element={<BabyCare />} />
        </Routes>
      </main>
    </div>
  );
}

function ModuleCard({ item }) {
  return (
    <li className="card !p-5 flex flex-col">
      <div className="flex items-start gap-3">
        <ClayIcon name={item.icon} tone={item.tone} />
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold leading-snug">{item.title}</h3>
          <p className="text-sm text-on-surface-variant">{item.plan}</p>
        </div>
        {item.isNew && <span className="ml-auto px-3 py-1 rounded-full text-xs font-semibold bg-secondary-container text-on-secondary-container">Nuevo</span>}
      </div>
      <p className="mt-3 text-base">{item.description}</p>
      <ul className="mt-3 pl-5 list-disc text-sm text-on-surface-variant">{item.points.map((t) => <li key={t}>{t}</li>)}</ul>
    </li>
  );
}

function GuestHome() {
  const [category, setCategory] = useState("todos");
  const visible = MODULES.filter((m) => category === "todos" || (category === "nuevo" ? m.isNew : m.category === category));

  const whatsappUrl = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
    "¡Hola! Vengo desde la página de Explorar de Mi Bebé y deseo conocer más sobre la activación de los planes por Nequi/Daviplata.",
  )}`;

  return (
    <div className="flex flex-col gap-14 sm:gap-20 pt-10 sm:pt-16">
      <section className="max-w-3xl">
        <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.1]">Todo lo que puedes hacer en Mi Bebé</h1>
        <p className="mt-4 text-lg text-on-surface-variant max-w-2xl">
          {MODULES.length} herramientas para acompañarte desde la primera semana de embarazo hasta los primeros años de tu bebé. Varias son gratis para siempre.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <Link to="/crear-cuenta" className="btn-primary sm:!w-auto px-7">Crear cuenta gratis</Link>
          <a href="#modulos" className="btn-secondary sm:!w-auto px-7">Ver las funciones</a>
        </div>
      </section>

      <section aria-labelledby="ex-stages">
        <h2 id="ex-stages" className={H2}>Te acompaña en cada etapa</h2>
        <ul className="mt-6 grid md:grid-cols-3 gap-8">
          {STAGES.map((st) => (
            <li key={st.title}>
              <ClayIcon name={st.icon} tone={st.tone} size="lg" />
              <h3 className="mt-4 font-display text-xl font-semibold">{st.title}</h3>
              <p className="mt-1 text-base text-on-surface-variant">{st.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="modulos" className="scroll-mt-24" aria-labelledby="ex-modules">
        <h2 id="ex-modules" className={H2}>Explora las funciones</h2>
        <div className="mt-5 mb-5 flex flex-wrap gap-2" role="group" aria-label="Filtrar funciones">
          {CATEGORIES.map((c) => <Pill key={c.id} pressed={category === c.id} onClick={() => setCategory(c.id)}>{c.label}</Pill>)}
        </div>
        <p role="status" className="mb-4 text-sm text-on-surface-variant">{visible.length} funciones</p>
        <ul className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{visible.map((m) => <ModuleCard key={m.id} item={m} />)}</ul>
      </section>

      <StoriesShowcase />

      <section id="planes" className="scroll-mt-24" aria-labelledby="ex-plans">
        <h2 id="ex-plans" className={H2}>Planes mensuales</h2>
        <p className="mt-2 text-base text-on-surface-variant max-w-2xl">Elige tu plan, transfiere por Nequi o Daviplata y actívalo por WhatsApp.</p>
        <ul className="mt-6 grid md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
          {EXPLORE_PLANS.map((plan) => (
            <li key={plan.id} className={`card !p-5 flex flex-col ${plan.popular ? "ring-2 ring-primary" : ""}`}>
              <p className="text-sm font-semibold text-primary">{plan.badge}</p>
              <h3 className="font-display text-lg font-semibold leading-snug">{plan.name}</h3>
              <p className="mt-3"><span className="font-display text-3xl font-semibold">${plan.priceFormatted}</span> <span className="text-sm text-on-surface-variant">COP al {plan.period}</span></p>
              <p className="mt-2 text-sm text-on-surface-variant">{plan.description}</p>
              <ul className="mt-4 mb-5 flex flex-col gap-2 text-sm">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2"><ModuleIcon name="check" className="w-4 h-4 mt-0.5 shrink-0 text-primary" /><span>{feat}</span></li>
                ))}
              </ul>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label={`Activar por WhatsApp: ${plan.name}`} className={`mt-auto ${plan.popular ? "btn-primary" : "btn-secondary"}`}>Activar por WhatsApp</a>
            </li>
          ))}
        </ul>
        <dl className="mt-8 grid sm:grid-cols-3 gap-6">
          {ASSURANCES.map((a) => <div key={a.title}><dt className="font-semibold">{a.title}</dt><dd className="text-sm text-on-surface-variant">{a.text}</dd></div>)}
        </dl>
        <p className="mt-6 text-sm text-on-surface-variant">
          Transferencias al <strong className="text-on-surface">3122031777</strong>, llave <strong className="text-on-surface">@DAVI3122031777</strong>.
        </p>
      </section>

      <section id="familia" className="scroll-mt-24 grid lg:grid-cols-2 gap-8 lg:gap-14" aria-labelledby="ex-family">
        <div>
          <h2 id="ex-family" className={H2}>Papá y la familia, cerca</h2>
          <p className="mt-3 text-base text-on-surface-variant">Mamá genera un código QR desde su app y la otra persona lo escanea con la cámara. Mamá decide quién entra.</p>
        </div>
        <dl className="flex flex-col gap-5 text-base">
          <div><dt className="font-semibold">Un solo papá por embarazo</dt><dd className="text-on-surface-variant">Ve y sube fotos al álbum, escribe en el diario y sigue el desarrollo del bebé.</dd></div>
          <div><dt className="font-semibold">Familiares en solo lectura</dt><dd className="text-on-surface-variant">Abuelos y tíos entran con su propio nombre y no pueden cambiar nada.</dd></div>
          <div><dt className="font-semibold">El código vence a los 15 minutos</dt><dd className="text-on-surface-variant">Si dejas la pantalla abierta, se renueva solo.</dd></div>
        </dl>
      </section>

      <section id="guias" className="scroll-mt-24" aria-labelledby="ex-guides">
        <h2 id="ex-guides" className={H2}>Lee estas guías sin crear cuenta</h2>
        <ul className="mt-5 grid sm:grid-cols-2 gap-4">
          {[
            { to: "cuidados-mama", icon: "heart", tone: "rosa", title: "Cuidados de mamá", text: "Nutrición, ejercicios y signos de alarma en el embarazo." },
            { to: "cuidados-bebe", icon: "baby", tone: "aqua", title: "Desarrollo y cuidados del bebé", text: "Cambios por trimestre, lactancia y primeros cuidados." },
          ].map((g) => (
            <li key={g.to}>
              <Link to={g.to} className="card !p-5 h-full flex items-center gap-4 hover:shadow-float transition-shadow">
                <ClayIcon name={g.icon} tone={g.tone} />
                <span><span className="block font-display text-lg font-semibold">{g.title}</span><span className="block text-sm text-on-surface-variant">{g.text}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="soporte" className="scroll-mt-24 card !p-6 sm:!p-10 flex flex-col lg:flex-row lg:items-center gap-6" aria-labelledby="ex-support">
        <div className="flex-1">
          <h2 id="ex-support" className={H2}>¿Empezamos?</h2>
          <p className="mt-2 text-base text-on-surface-variant">Crear la cuenta es gratis. Si tienes dudas o no puedes entrar, escríbenos o llámanos.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <Link to="/crear-cuenta" className="btn-primary sm:!w-auto px-7">Crear cuenta gratis</Link>
          <Link to="/soporte" className="btn-secondary sm:!w-auto px-7">Ir a soporte</Link>
        </div>
      </section>

      <p className="text-sm text-on-surface-variant">
        Mi Bebé es una herramienta educativa y de organización. No reemplaza la consulta con tu médico.{" "}
        <Link to="/terminos-y-condiciones" className="underline font-semibold">Términos y condiciones</Link>
      </p>
    </div>
  );
}
