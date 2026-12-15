// Utilidades comunes: API simulada y comprobaciones de diseño.
export const USER = {
  id: 1,
  name: 'Usuaria de Prueba',
  email: 'prueba@ejemplo.test',
  role: 'user',
  plan: 'full',
  unlockedModules: ['*'],
};

// Simula la API: /auth/me devuelve la usuaria; lo demás responde vacío. Nunca llega a un servidor real.
// fixtures: { '/embarazo/dashboard': {...}, ... } responde esos datos; sin fixture, el inicio responde con error.
export async function mockApi(page, { user = USER, fixtures = {} } = {}) {
  // Solo rutas /api/... (no los módulos de Vite como /src/api/client.js)
  await page.route((url) => url.pathname.startsWith('/api/'), (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/auth/me')) {
      return route.fulfill({ json: { user } });
    }
    const hit = Object.keys(fixtures).find((k) => url.pathname.endsWith(k));
    if (hit) return route.fulfill({ json: fixtures[hit] });
    // El inicio responde con error a propósito: así se prueba el estado de error del lote 1 sin datos reales
    if (url.pathname.endsWith('/embarazo/dashboard')) {
      return route.fulfill({ status: 503, json: { message: 'Servicio no disponible (prueba)' } });
    }
    if (route.request().method() !== 'GET') return route.fulfill({ json: { ok: true } });
    return route.fulfill({ json: [] });
  });
}

export async function loginAs(page, user = USER, fixtures = {}) {
  await mockApi(page, { user, fixtures });
  await page.addInitScript((u) => {
    localStorage.setItem('mibebe_token', 'token-de-prueba');
    localStorage.setItem('mibebe_user', JSON.stringify(u));
  }, user);
}

export async function horizontalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

export function trackConsoleErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
