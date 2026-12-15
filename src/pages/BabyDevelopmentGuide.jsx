import { useEffect, useState } from 'react';
import AppLayout from '../components/AppLayout';
import { LoadingState, ErrorState, Banner } from '../components/States';
import FormattedContent from '../components/FormattedContent';
import ModuleIcon from '../components/ModuleIcons';
import { ClayIcon } from '../components/ui';
import { api } from '../api/client';

export default function BabyDevelopmentGuide() {
  const [content, setContent] = useState(null);
  const [selected, setSelected] = useState(null);
  const [selectedTrimester, setSelectedTrimester] = useState('Todos');

  const [error, setError] = useState(null);

  const load = async () => {
    setError(null);
    setContent(null);
    try {
      const data = await api.getBabyCare();
      // Una respuesta vacía se trata como "sin contenido" para no quedarse cargando
      setContent(data || { content: [] });
      if (data?.content && data.content.length > 0) {
        setSelected(data.content[0]);
      }
    } catch (err) {
      setError(err?.message || 'No se pudo cargar la guía de desarrollo.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (error) return <AppLayout><ErrorState message={error} onRetry={load} /></AppLayout>;
  if (!content) return <AppLayout><LoadingState label="Cargando guía de desarrollo..." /></AppLayout>;

  const trimesters = ['Todos', 'Primer Trimestre', 'Segundo Trimestre', 'Tercer Trimestre'];

  const filteredWeeks = (content.content || []).filter((item) => {
    if (selectedTrimester === 'Todos') return true;
    return item.trimester?.toLowerCase().includes(selectedTrimester.toLowerCase());
  });

  return (
    <AppLayout>
      <header className="mb-6">
        <h1 className="page-title flex items-center gap-3">
          <ClayIcon name="baby" tone="rosa" />
          <span>Desarrollo del Bebé Semana a Semana</span>
        </h1>
        <p className="font-body text-sm text-on-surface-variant mt-1">
          Guía médica detallada del crecimiento fetal, hitos, pruebas clínicas y señales de parto.
        </p>
      </header>

      {content.disclaimer && (
        <Banner tone="info" className="mb-6">
          {content.disclaimer}
        </Banner>
      )}

      {/* Filtro por Trimestres */}
      <div className="fv-strip flex gap-2 overflow-x-auto py-1 mb-4 -mx-5 px-5 md:mx-0 md:px-0" role="group" aria-label="Filtrar por trimestre">
        {trimesters.map((tri) => (
          <button
            key={tri}
            type="button"
            onClick={() => setSelectedTrimester(tri)}
            aria-pressed={selectedTrimester === tri}
            className={`inline-flex items-center min-h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${
              selectedTrimester === tri
                ? 'grad-primary shadow-cloud-sm'
                : 'bg-white/80 border border-white text-on-surface hover:bg-white'
            }`}
          >
            {tri}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* SIDEBAR — Lista de semanas */}
        <div className="md:col-span-1">
          <div className="glass !p-0 md:sticky md:top-6 max-h-[72vh] overflow-y-auto">
            <div className="px-4 py-3 border-b border-outline-variant/50">
              <span className="font-body text-sm font-semibold text-on-surface-variant">
                Etapas del embarazo ({filteredWeeks.length})
              </span>
            </div>
            <div className="p-2 flex flex-col gap-1">
              {filteredWeeks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  aria-current={selected?.id === item.id ? 'true' : undefined}
                  className={`w-full text-left p-3 rounded-[22px] transition-colors flex items-start gap-3 ${
                    selected?.id === item.id
                      ? 'bg-primary-container text-on-primary-container'
                      : 'hover:bg-white/70 text-on-surface'
                  }`}
                >
                  <ClayIcon name="sprout" tone={selected?.id === item.id ? 'rosa' : 'aqua'} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-semibold text-sm">Semana {item.week}</span>
                      <span className="text-xs font-semibold text-primary">
                        {item.trimester?.split(' ')[0]}
                      </span>
                    </div>
                    <p className="font-body text-xs text-on-surface-variant truncate mt-0.5">{item.title}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* MAIN CONTENT — Guía formateada */}
        <div className="md:col-span-2 flex flex-col gap-5">
          {selected ? (
            <>
              {/* Header de la semana */}
              <div className="glass p-6">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="pill-chip bg-tertiary-container text-on-tertiary-container text-xs font-semibold">
                    {selected.trimester}
                  </span>
                  <span className="pill-chip bg-primary-container text-on-primary-container text-xs font-semibold">
                    Semana {selected.week}
                  </span>
                </div>
                <h2 className="font-display text-xl md:text-2xl font-bold text-on-surface mb-1">
                  {selected.title}
                </h2>
                <p className="font-body text-xs text-on-surface-variant">{selected.category || 'Desarrollo fetal'}</p>
              </div>

              {/* Contenido con tablas markdown y viñetas */}
              <div className="glass p-6 md:p-8">
                <FormattedContent text={selected.body} />
              </div>

              {/* Advertencias médicas */}
              {selected.warnings && selected.warnings.length > 0 && (
                <div className="glass p-6 !border-error/30">
                  <h3 className="font-display font-semibold text-base text-error flex items-center gap-2 mb-3">
                    <ModuleIcon name="alert" className="w-5 h-5" />
                    <span>Advertencias y cuidados para esta etapa:</span>
                  </h3>
                  <ul className="space-y-2">
                    {selected.warnings.map((warning, idx) => (
                      <li key={idx} className="font-body text-xs md:text-sm text-on-surface-variant flex items-start gap-2.5">
                        <span className="text-error font-bold mt-0.5">•</span>
                        <span className="leading-relaxed">{warning}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Botones de navegación Anterior / Siguiente */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    const idx = content.content.findIndex((i) => i.id === selected.id);
                    if (idx > 0) setSelected(content.content[idx - 1]);
                  }}
                  disabled={content.content[0].id === selected.id}
                  type="button"
                  className="btn-secondary !w-auto !py-3 !px-5 !text-sm gap-2"
                >
                  <span aria-hidden="true">‹</span>
                  <span>Semana Anterior</span>
                </button>
                <button
                  onClick={() => {
                    const idx = content.content.findIndex((i) => i.id === selected.id);
                    if (idx < content.content.length - 1) setSelected(content.content[idx + 1]);
                  }}
                  disabled={content.content[content.content.length - 1].id === selected.id}
                  type="button"
                  className="btn-secondary !w-auto !py-3 !px-5 !text-sm gap-2 ml-auto"
                >
                  <span>Siguiente Semana</span>
                  <span aria-hidden="true">›</span>
                </button>
              </div>
            </>
          ) : (
            <div className="glass text-center py-12 px-6">
              <p className="text-on-surface-variant font-body text-sm">Selecciona una semana para ver la guía de desarrollo.</p>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
