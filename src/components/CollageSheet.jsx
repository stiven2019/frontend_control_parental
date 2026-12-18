import { useEffect, useState } from 'react';
import { Sheet } from './ui';
import { buildCollage, COLLAGE_MAX } from '../utils/collage';

/** Vista previa del collage de una semana, con descargar y compartir. */
export default function CollageSheet({ open, onClose, photos, title, fileName }) {
  const [state, setState] = useState({ status: 'idle' });

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    let url = null;
    setState({ status: 'loading' });
    const extra = photos.length > COLLAGE_MAX ? `Las primeras ${COLLAGE_MAX} de ${photos.length} fotos` : `${photos.length} fotos`;
    buildCollage(photos, { title, subtitle: extra })
      .then(({ blob, failed }) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setState({ status: 'ready', blob, url, failed });
      })
      .catch((err) => { if (alive) setState({ status: 'error', message: err.message }); });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [open, photos, title]);

  const file = state.blob ? new File([state.blob], `${fileName}.jpg`, { type: 'image/jpeg' }) : null;
  const canShare = Boolean(file && navigator.canShare?.({ files: [file] }));

  const download = () => {
    const a = document.createElement('a');
    a.href = state.url;
    a.download = `${fileName}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const share = async () => {
    try {
      await navigator.share({ files: [file], title });
    } catch (err) {
      if (err?.name !== 'AbortError') download();
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={`Collage de la ${title.toLowerCase()}`}>
      <div className="flex flex-col gap-4">
        {state.status === 'loading' && (
          <div className="skeleton w-full aspect-[4/5] rounded-[22px]" role="status" aria-label="Preparando el collage" />
        )}
        {state.status === 'error' && <p role="alert" className="text-sm font-semibold text-error">{state.message} Revisa tu conexión e intenta de nuevo.</p>}
        {state.status === 'ready' && (
          <>
            <img src={state.url} alt={`Collage de la ${title.toLowerCase()}`} className="w-full rounded-[22px] shadow-cloud-sm" />
            {state.failed > 0 && <p className="text-sm text-on-surface-variant">{state.failed === 1 ? 'Una foto no se pudo cargar y quedó por fuera.' : `${state.failed} fotos no se pudieron cargar y quedaron por fuera.`}</p>}
            <div className="flex flex-col sm:flex-row gap-2">
              {canShare && <button type="button" onClick={share} className="btn-primary flex-1">Compartir</button>}
              <button type="button" onClick={download} className={`${canShare ? 'btn-secondary' : 'btn-primary'} flex-1`}>Descargar</button>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
