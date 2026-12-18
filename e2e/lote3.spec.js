// Lote 3 del rediseño v2: acceso, salud, recuerdos, bienestar, carnet y perfil, con datos simulados.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { loginAs, mockApi, horizontalOverflow, trackConsoleErrors, USER } from './helpers';
import { LOTE3, DASHBOARD } from './fixtures';

const AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
// Las imágenes y PDF de prueba no existen a propósito (404): ese ruido no cuenta como error de la pantalla
const noise = (e) => /Failed to load resource|React Router Future Flag|Download the React DevTools/.test(e);

async function audit(page, scope = 'main') {
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  const axe = await new AxeBuilder({ page }).include(scope).withTags(AA).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
}

async function checkPage(page, path, ready, fixtures = LOTE3) {
  const errors = trackConsoleErrors(page);
  await loginAs(page, USER, fixtures);
  await page.goto(path);
  await expect(ready(page)).toBeVisible();
  await audit(page);
  expect(errors.filter((e) => !noise(e))).toEqual([]);
}

test.describe('pantallas públicas', () => {
  test('bienvenida: bebé animado y accesos', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await mockApi(page);
    await page.goto('/');
    await expect(page.locator('.fv-orb')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Crear mi cuenta' })).toBeVisible();
    await audit(page, 'body');
    expect(errors.filter((e) => !noise(e))).toEqual([]);
  });

  test('iniciar sesión: campos con etiqueta y error anunciado', async ({ page }) => {
    await mockApi(page);
    await page.route((url) => url.pathname.endsWith('/auth/login'), (route) => route.fulfill({ status: 401, json: { message: 'Credenciales inválidas (prueba)' } }));
    await page.goto('/iniciar-sesion');
    await page.getByLabel('Correo electrónico').fill('prueba@ejemplo.test');
    await page.getByLabel('Contraseña', { exact: true }).fill('clave-de-prueba');
    await audit(page, 'body');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    // El cliente muestra su propio mensaje para un 401; basta con que el error se anuncie
    await expect(page.getByRole('alert')).toBeVisible();
  });

  test('crear cuenta: formulario accesible', async ({ page }) => {
    await mockApi(page);
    await page.goto('/crear-cuenta');
    await expect(page.getByLabel('Nombre', { exact: true })).toBeVisible();
    await audit(page, 'body');
  });
});

test('configuración inicial: paso anunciado y campos con etiqueta', async ({ page }) => {
  await loginAs(page, USER, LOTE3);
  await page.goto('/configuracion-inicial');
  await expect(page.getByText(/Paso 1 de 4/)).toBeVisible();
  await audit(page, 'body');
});

test('controles médicos: próxima cita, filtros e historial', async ({ page }) => {
  await checkPage(page, '/controles', (p) => p.getByText('Centro de salud de prueba').first());
  // La campana anuncia cuántas alertas hay (antes solo decía "Alarmas y notificaciones")
  const bell = page.getByRole('button', { name: /^Alarmas y notificaciones: \d+ avisos? nuevos?$/ });
  await expect(bell).toBeVisible();
  await expect(bell).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: /Eliminar/ }).first()).toBeVisible();
});

test('calendario: navegación de meses y días', async ({ page }) => {
  await checkPage(page, '/calendario', (p) => p.getByRole('button', { name: 'Mes siguiente' }));
  const label = await page.getByRole('heading', { level: 2 }).first().innerText();
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(page.getByRole('heading', { level: 2 }).first()).not.toHaveText(label);
});

test('medicamentos: lista y eliminar con nombre accesible', async ({ page }) => {
  await checkPage(page, '/medicamentos', (p) => p.getByText('Ácido fólico').first());
  await expect(page.getByRole('button', { name: 'Eliminar Ácido fólico' })).toBeVisible();
});

test('documentos: filtros, búsqueda y acciones con nombre', async ({ page }) => {
  await checkPage(page, '/documentos', (p) => p.getByRole('heading', { name: 'Ecografía de prueba' }));
  await expect(page.getByRole('button', { name: 'Eliminar Ecografía de prueba' })).toBeVisible();
  await page.getByLabel('Buscar documento').fill('nada que coincida');
  await expect(page.getByRole('button', { name: 'Limpiar búsqueda' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar búsqueda' }).click();
  await expect(page.getByRole('heading', { name: 'Ecografía de prueba' })).toBeVisible();
});

test('álbum: filtros por categoría y foto', async ({ page }) => {
  await checkPage(page, '/album', (p) => p.getByRole('group', { name: 'Filtrar por categoría' }));
  await expect(page.getByRole('button', { name: /Abrir foto Foto de prueba/ })).toBeVisible();
});

test('diario: entrada y acciones', async ({ page }) => {
  await checkPage(page, '/diario', (p) => p.getByRole('heading', { name: 'Un día tranquilo' }));
  await expect(page.getByRole('button', { name: 'Editar' }).first()).toBeVisible();
});

test('bienestar emocional: pestañas con estado', async ({ page }) => {
  await checkPage(page, '/bienestar-emocional', (p) => p.getByRole('group', { name: 'Secciones de bienestar emocional' }));
  const tips = page.getByRole('button', { name: /Tips Asertivos/ });
  await tips.click();
  await expect(tips).toHaveAttribute('aria-pressed', 'true');
  // Espera a que terminen las transiciones de color antes de medir contraste
  await page.evaluate(() => Promise.all(document.getAnimations().filter((x) => x instanceof CSSTransition).map((x) => x.finished)));
  await audit(page);
});

test('carnet: en gestación muestra el bloqueo con salida al bebé', async ({ page }) => {
  await checkPage(page, '/carnet-bebe', (p) => p.getByRole('link', { name: /Ir a Mi Bebé en Gestación/ }).first());
});

test('carnet: bebé nacido muestra pestañas y cierres con nombre', async ({ page }) => {
  const born = { ...LOTE3, '/embarazo/dashboard': { ...DASHBOARD, status: { ...DASHBOARD.status, week: 40 }, baby: { ...DASHBOARD.baby, isBorn: true, birthDate: '2026-12-01' } } };
  await checkPage(page, '/carnet-bebe', (p) => p.getByRole('group', { name: 'Secciones del carnet' }), born);
  const vac = page.getByRole('button', { name: /Vacunación PAI/ });
  await vac.click();
  await expect(vac).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Nuevo Control Pediátrico' }).click();
  await expect(page.getByRole('button', { name: 'Cerrar control pediátrico' })).toBeVisible();
  await expect(page.getByLabel('Peso (kg)')).toBeVisible();
});

test('perfil: accesos, pestañas y ajustes de alarma', async ({ page }) => {
  await checkPage(page, '/perfil', (p) => p.getByRole('tablist', { name: 'Secciones del perfil' }));
  const alarmas = page.getByRole('tab', { name: /Alarmas/ });
  if (await alarmas.count()) {
    await alarmas.click();
    await expect(page.getByLabel('Volumen del Sonido')).toBeVisible();
    await audit(page);
  }
});
