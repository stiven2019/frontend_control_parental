import { Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import { PageHeader } from '../components/PageParts';
import { ClayIcon } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const SUPPORT_EMAIL = 'jstiven.69@gmail.com';
const SUPPORT_PHONE = '3122031777';

const CHANNELS = [
  { icon: 'mail', tone: 'rosa', title: 'Correo', value: SUPPORT_EMAIL, href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Soporte Mi Bebé')}`, action: 'Escribir un correo' },
  { icon: 'phone', tone: 'aqua', title: 'Teléfono', value: '312 203 1777', href: `tel:+57${SUPPORT_PHONE}`, action: 'Llamar' },
];

// También se abre sin sesión: quien no puede entrar a su cuenta es quien más la necesita
export default function Support() {
  const { user } = useAuth();
  const content = (
    <>
      <PageHeader title="Soporte" subtitle="¿Tienes un problema con la app o con tu cuenta? Escríbenos o llámanos." />
      <ul className="grid sm:grid-cols-2 gap-4">
        {CHANNELS.map((c) => (
          <li key={c.title} className="card flex flex-col gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <ClayIcon name={c.icon} tone={c.tone} size="lg" />
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold">{c.title}</h2>
                <p className="text-base break-words select-all">{c.value}</p>
              </div>
            </div>
            <a href={c.href} className="btn-primary mt-auto">{c.action}</a>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-on-surface-variant">
        Cuéntanos qué intentabas hacer y qué mensaje apareció. Nunca te pediremos tu contraseña.
      </p>
      <p className="mt-2 text-sm text-on-surface-variant">
        Soporte no atiende urgencias médicas. Si tú o tu bebé necesitan ayuda, llama al 123 o ve al centro de salud más cercano.
      </p>
    </>
  );
  if (user) return <AppLayout>{content}</AppLayout>;
  return (
    <main className="min-h-dvh px-5 py-8 max-w-3xl mx-auto">
      <Link to="/iniciar-sesion" className="inline-flex items-center min-h-10 mb-4 font-semibold text-primary">Volver a iniciar sesión</Link>
      {content}
    </main>
  );
}
