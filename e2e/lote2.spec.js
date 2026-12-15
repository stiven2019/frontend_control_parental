// Lote 2 del rediseño v2: inicio, línea de tiempo, bebé en gestación y guía de desarrollo, con datos simulados.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { loginAs, horizontalOverflow, trackConsoleErrors, USER } from './helpers';
import { ALL } from './fixtures';

const AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const noise = (e) => /Failed to load resource|React Router Future Flag|Download the React DevTools/.test(e);

async function checkPage(page, path, ready) {
  const errors = trackConsoleErrors(page);
  await loginAs(page, USER, ALL);
  await page.goto(path);
  await expect(ready(page)).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  const axe = await new AxeBuilder({ page }).include('main').withTags(AA).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  expect(errors.filter((e) => !noise(e))).toEqual([]);
}

test('inicio: dial de semanas, bebé animado y accesos', async ({ page }) => {
  await checkPage(page, '/inicio', (p) => p.getByRole('img', { name: 'Semana 35 de 40' }));
  await expect(page.getByText('Semana 35', { exact: true })).toBeVisible();
  await expect(page.locator('main .fv-orb')).toHaveCount(1);
  await expect(page.getByText('Próximo control médico')).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: /Álbum de Fotos/ })).toBeVisible();
});

test('línea de tiempo: semanas, visor y cambio de semana', async ({ page }) => {
  await checkPage(page, '/mi-embarazo', (p) => p.getByRole('region', { name: 'Desarrollo interactivo del bebé' }));
  const current = page.getByRole('group', { name: 'Semanas del embarazo' }).getByRole('button', { name: 'Semana 35', exact: true });
  await expect(current).toHaveAttribute('aria-pressed', 'true');
  await expect(current).toHaveAttribute('aria-current', 'step');
  await page.getByRole('group', { name: 'Semanas del embarazo' }).getByRole('button', { name: 'Semana 20', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Semana 20', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Corazón', exact: true }).click();
  await expect(page.getByText('Su latido ya puede escucharse con estetoscopio.')).toBeVisible();
});

test('bebé en gestación: identidad, pataditas y carnet', async ({ page }) => {
  await checkPage(page, '/mi-bebe', (p) => p.getByRole('heading', { name: 'Luna' }));
  const before = await page.locator('text=Movimientos hoy').locator('xpath=preceding-sibling::span').innerText();
  await page.getByRole('button', { name: 'Registrar Patadita Sentida' }).click();
  await expect(page.locator('text=Movimientos hoy').locator('xpath=preceding-sibling::span')).toHaveText(String(Number(before) + 1));
  await expect(page.getByRole('link', { name: 'Ver Estado / Activar Carnet' })).toBeVisible();
});

test('guía de desarrollo: filtros y navegación entre semanas', async ({ page }) => {
  await checkPage(page, '/guia-desarrollo', (p) => p.getByRole('heading', { name: 'Semana 34 de prueba' }));
  await page.getByRole('button', { name: 'Siguiente Semana' }).click();
  await expect(page.getByRole('heading', { name: 'Semana 35 de prueba' })).toBeVisible();
  await page.getByRole('button', { name: 'Primer Trimestre' }).click();
  await expect(page.getByRole('button', { name: 'Primer Trimestre' })).toHaveAttribute('aria-pressed', 'true');
});

test('guía de desarrollo: si la carga falla muestra el error y permite reintentar', async ({ page }) => {
  await loginAs(page, USER, ALL);
  // La primera petición falla y la siguiente responde bien (esta ruta tiene prioridad sobre la de loginAs)
  let calls = 0;
  await page.route((url) => url.pathname.endsWith('/contenido/cuidados-bebe'), (route) => {
    calls += 1;
    if (calls === 1) return route.fulfill({ status: 503, json: { message: 'Servicio no disponible (prueba)' } });
    return route.fulfill({ json: ALL['/contenido/cuidados-bebe'] });
  });
  await page.goto('/guia-desarrollo');
  await expect(page.getByRole('heading', { name: 'No pudimos cargar esta información' })).toBeVisible();
  await page.getByRole('button', { name: 'Intentar de nuevo' }).click();
  await expect(page.getByRole('heading', { name: 'Semana 34 de prueba' })).toBeVisible();
});
