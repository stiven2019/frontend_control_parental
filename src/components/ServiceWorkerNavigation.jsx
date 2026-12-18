import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

// Al tocar una notificacion con la app abierta, el service worker pide aqui cambiar de pagina.
export default function ServiceWorkerNavigation() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const onMessage = (event) => {
      const url = event.data?.type === 'open-url' ? event.data.url : null;
      // Solo rutas internas de la app
      if (typeof url === 'string' && /^\/(?![/\\])/.test(url)) navigate(url);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [navigate]);
  return null;
}
