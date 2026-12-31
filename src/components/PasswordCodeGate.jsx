import { useEffect, useState } from 'react';
import { api } from '../api/client';

/**
 * Paso previo al cambio de contraseña con sesión iniciada: envía un código de 6 caracteres al
 * correo (vence en 60 s), lo valida y entrega el changeToken que exige /auth/change-password.
 * Mientras no se verifique el código, no se muestra el formulario de contraseñas (children).
 */
export default function PasswordCodeGate({ changeToken, onVerified, children }) {
  const [sentInfo, setSentInfo] = useState(null); // { message, expiresAt }
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!sentInfo || changeToken) return undefined;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [sentInfo, changeToken]);

  // Al completar el cambio el padre limpia el token: se vuelve al paso inicial
  useEffect(() => {
    if (!changeToken) { setSentInfo(null); setCode(''); }
  }, [changeToken]);

  const secondsLeft = sentInfo ? Math.max(0, Math.ceil((sentInfo.expiresAt - now) / 1000)) : 0;
  const expired = Boolean(sentInfo) && secondsLeft === 0;

  const sendCode = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.requestChangePasswordCode();
      const expiresAt = Date.now() + (Number(res?.expiresInSeconds) || 60) * 1000;
      setSentInfo({ message: res?.message || 'Enviamos un código a tu correo.', expiresAt });
      setNow(Date.now());
      setCode('');
    } catch (err) {
      setError(err.message || 'No se pudo enviar el código.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e) => {
    e?.preventDefault();
    if (code.length !== 6) {
      setError('El código tiene 6 caracteres.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.verifyChangePasswordCode(code);
      onVerified(res.changeToken);
    } catch (err) {
      setError(err.message || 'El código no es válido.');
    } finally {
      setBusy(false);
    }
  };

  if (changeToken) {
    return (
      <>
        <p className="font-body text-sm text-primary" role="status">✓ Código verificado. Ahora escribe tu contraseña actual y la nueva.</p>
        {children}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {!sentInfo ? (
        <>
          <p className="font-body text-sm text-on-surface-variant">
            Por seguridad, te enviaremos un código de 6 caracteres a tu correo. Tendrás 60 segundos para escribirlo.
          </p>
          <button type="button" onClick={sendCode} disabled={busy} className="btn-secondary">
            {busy ? 'Enviando...' : 'Enviar código a mi correo'}
          </button>
        </>
      ) : (
        <>
          <p className="font-body text-sm text-on-surface-variant" role="status">{sentInfo.message}</p>
          <div>
            <label htmlFor="pwd-codigo" className="field-label">Código de verificación</label>
            <input
              id="pwd-codigo"
              className="input-field font-mono tracking-[0.4em] uppercase text-center text-lg"
              value={code}
              maxLength={6}
              autoComplete="one-time-code"
              disabled={expired}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              onKeyDown={(e) => { if (e.key === 'Enter') verify(e); }}
            />
          </div>
          <p className={`font-body text-xs ${expired ? 'text-error' : 'text-on-surface-variant'}`}>
            {expired ? 'El código venció. Solicita uno nuevo.' : `El código vence en ${secondsLeft} s.`}
          </p>
          <div className="flex gap-2 flex-wrap">
            <button type="button" onClick={verify} disabled={busy || expired || code.length !== 6} className="btn-secondary">
              {busy ? 'Verificando...' : 'Verificar código'}
            </button>
            <button type="button" onClick={sendCode} disabled={busy} className="btn-ghost">Reenviar código</button>
          </div>
        </>
      )}
      {error && <p className="font-body text-sm text-error" role="alert">{error}</p>}
    </div>
  );
}
