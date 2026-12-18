import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from './States';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <LoadingState label="Cargando..." />
      </div>
    );
  }

  // Se recuerda a donde iba (por ejemplo, la foto de una notificacion) para volver tras iniciar sesion
  if (!user) return <Navigate to="/iniciar-sesion" replace state={{ from: location.pathname + location.search }} />;

  return children;
}
