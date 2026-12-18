import { useCallback, useEffect, useState } from 'react';
import CollageSheet from './CollageSheet';
import { Link } from 'react-router-dom';
import { api, getFileUrl, getDirectMinioUrl } from '../api/client';

// Recuerdos del álbum que hoy cumplen un momento configurado ("Hoy hace 8 días subiste este recuerdo").
// Es un complemento: si falla la carga, no se muestra nada.
export default function MemoryCard({ linkToAlbum = false }) {
  const [data, setData] = useState(null);
  const [collage, setCollage] = useState(null);
  const closeCollage = useCallback(() => setCollage(null), []);

  useEffect(() => {
    let alive = true;
    api.getMemoriesToday().then((res) => { if (alive) setData(res); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  if (!data?.items?.length) return null;

  return (
    <section className="glass p-4 sm:p-5 mb-6" aria-labelledby="memory-title">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 id="memory-title" className="section-title">{data.title}</h2>
        {linkToAlbum && <Link to="/album" className="text-sm font-semibold text-primary min-h-10 inline-flex items-center">Ver álbum</Link>}
      </div>
      <div className="fv-strip flex gap-3 overflow-x-auto snap-x snap-mandatory" tabIndex={data.items.length > 1 ? 0 : undefined} role={data.items.length > 1 ? 'group' : undefined} aria-label={data.items.length > 1 ? 'Recuerdos de hoy' : undefined}>
        {data.items.map((item) => (
          <figure key={item.id} className={`relative shrink-0 snap-start overflow-hidden rounded-[22px] bg-primary-container ${data.items.length > 1 ? 'w-[86%] sm:w-[60%]' : 'w-full'}`}>
            {item.collage?.length > 1 ? (
              // Esa semana tiene mas fotos: se muestran juntas, como un collage
              <div className="grid grid-cols-2 grid-rows-2 gap-1 h-64 sm:h-80">
                {item.collage.slice(0, 4).map((p, i) => (
                  <span key={p.id} className={`relative overflow-hidden ${item.collage.length === 2 || (item.collage.length === 3 && i === 0) ? 'row-span-2' : ''}`}>
                    <MemoryImage url={p.imageUrl} alt={i === 0 ? item.description || 'Foto del álbum' : ''} />
                    {i === 3 && item.collage.length > 4 && (
                      <span className="absolute inset-0 grid place-items-center bg-black/45 text-white font-display text-2xl font-semibold">+{item.collage.length - 4}</span>
                    )}
                  </span>
                ))}
              </div>
            ) : (
              <MemoryImage url={item.imageUrl} alt={item.description || 'Foto del álbum'} className="h-64 sm:h-80" />
            )}
            <figcaption className="absolute inset-x-0 bottom-0 px-4 pb-4 pt-12 text-white bg-gradient-to-t from-black/85 via-black/60 to-transparent">
              <p className="font-display text-lg font-semibold leading-snug">{item.text}</p>
              {item.description && <p className="text-sm mt-0.5">{item.description}</p>}
              {item.collage?.length > 1 && (
                <button type="button" onClick={() => setCollage({ photos: item.collage, title: `Semana ${item.weekNumber}`, fileName: `mi-bebe-semana-${item.weekNumber}` })}
                  className="mt-3 min-h-10 px-4 rounded-full bg-white text-primary text-sm font-semibold">
                  Ver collage de la semana {item.weekNumber}
                </button>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
      {collage && <CollageSheet open onClose={closeCollage} {...collage} />}
    </section>
  );
}

function MemoryImage({ url, alt, className = 'h-full' }) {
  return (
    <img
      src={getFileUrl(url)}
      alt={alt}
      className={`w-full object-cover ${className}`}
      onError={(e) => {
        const img = e.currentTarget;
        if (img.dataset.triedDirect) { img.style.visibility = 'hidden'; return; }
        img.dataset.triedDirect = 'true';
        img.src = getDirectMinioUrl(url);
      }}
    />
  );
}
