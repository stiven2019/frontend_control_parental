import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Solo rutas internas de la app: nunca otro sitio
  const from = typeof location.state?.from === "string" && /^\/(?![/\\])/.test(location.state.from) ? location.state.from : "/inicio";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell min-h-screen flex flex-col justify-center px-6 py-10">
      <div className="w-full max-w-sm mx-auto glass p-6 sm:p-8">
        <BrandMark />
        <h1 className="font-display text-3xl font-semibold text-on-surface mb-2">
          Hola de nuevo
        </h1>
        <p className="font-body text-sm text-on-surface-variant mb-8">
          Inicia sesión para seguir el camino junto a tu bebé.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="field-label" htmlFor="login-email">Correo electrónico</label>
            <input id="login-email"
              type="email"
              required
              className="input-field"
              placeholder="tu@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="login-password">Contraseña</label>

            <div className="relative">
              <input id="login-password"
                type={showPassword ? "text" : "password"}
                required
                className="input-field pr-12"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-10 px-3 rounded-full text-sm text-on-surface-variant hover:text-primary"
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Ver contraseña"
                }
              >
                <span className="text-sm font-semibold">{showPassword ? "Ocultar" : "Ver"}</span>
              </button>
            </div>

            <div className="flex justify-end mt-1.5">
              <Link
                to="/recuperar-contrasena"
                className="min-h-10 inline-flex items-center text-sm text-primary font-semibold hover:underline"
              >
                <span>¿Olvidaste tu contraseña?</span>
              </Link>
            </div>
          </div>
          {error && <p className="text-sm text-error font-body" role="alert">{error}</p>}

          <button type="submit" disabled={loading} className="btn-primary mt-2">
            {loading ? "Ingresando..." : "Iniciar sesión"}
          </button>
        </form>

        <div className="mt-6 pt-5 flex flex-col gap-3">
          <p className="text-center font-body text-sm text-on-surface-variant">
            ¿Aún no tienes cuenta?{" "}
            <Link to="/crear-cuenta" className="text-primary font-semibold">
              Crear mi cuenta
            </Link>
          </p>
          <p className="text-center font-body text-sm text-on-surface-variant">
            ¿Tienes un problema?{" "}
            <Link to="/soporte" className="text-primary font-semibold">
              Contactar a soporte
            </Link>
          </p>
          <p className="text-center font-body text-sm">
            <Link to="/" className="text-on-surface-variant font-semibold">
              Volver
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function BrandMark() {
  return (
    <div className="flex items-center gap-2.5 mb-6">
      <span className="w-10 h-10 rounded-full grad-primary flex items-center justify-center shadow-cloud-sm" style={{ backgroundImage: 'var(--grad-glow)' }} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 2.6 4.5 6.1 4.5c2 0 3.4 1.1 4.2 2.4.3.5 1.1.5 1.4 0 .8-1.3 2.2-2.4 4.2-2.4 3.5 0 5.2 3.7 3.7 7.2C19.5 16.4 12 21 12 21Z" /></svg>
      </span>
      <span className="font-display text-lg font-bold text-on-surface">Mi Bebé</span>
    </div>
  );
}
