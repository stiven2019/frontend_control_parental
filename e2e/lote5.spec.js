// Controles prenatales editables, borrado de la bitácora por fechas y página Explorar.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { loginAs, mockApi, horizontalOverflow, trackConsoleErrors, USER } from './helpers';
import { LOTE3 } from './fixtures';

const ADMIN = { ...USER, id: 99, firstName: 'Ana', lastName: 'Prueba', role: 'admin' };
const SUMMARY = { days: 30, events: 12, activeUsers: 3, totalSeconds: 900, failedLogins: 0, byModule: [], byActor: [], timeByModule: [], daily: [], topUsers: [] };
const ADMIN_FIXTURES = {
  '/admin/metrics': { metrics: { users: {}, earnings: {} } },
  '/admin/users': { users: [] }, '/admin/payments': { payments: [] },
  '/admin/actividad/resumen': SUMMARY,
  '/admin/actividad': { items: [], total: 0, page: 1, totalPages: 1 },
};
// Semana 34 el 1 de diciembre de 2026 con la menstruación del inicio de prueba
const ONLY_BABY = { id: 'b1', date: '2026-12-01', gestationalWeek: 33, controlType: 'bebe', fetalWeightG: 2200, fetalHeartRate: 142, biparietalDiameterMm: '84.00' };
const ONLY_MOM = { id: 'm1', date: '2026-12-01', gestationalWeek: 33, controlType: 'mixto', bloodPressure: '110/70', weightKg: '68.50', amnioticFluid: 'normal', fetalMovements: 'activo', fetalPresentation: 'cefalica' };

async function audit(page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((x) => x instanceof CSSTransition).map((x) => x.finished)));
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)).toEqual([]);
}
const openWith = async (page, items, path = '/controles') => {
  await loginAs(page, USER, { ...LOTE3, '/controles': { items } });
  // Guarda lo que se envía al editar, sin servidor real
  const sent = [];
  await page.route((url) => /^\/api\/controles(\/|$)/.test(url.pathname), (route) => {
    const req = route.request();
    if (req.method() === 'GET') return route.fallback();
    sent.push({ method: req.method(), path: new URL(req.url()).pathname, body: req.postDataJSON() });
    return route.fulfill({ json: { item: {} } });
  });
  await page.goto(path);
  return sent;
};

test('control: se agrega la lectura de mamá a un reporte que solo tenía la del bebé', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const sent = await openWith(page, [ONLY_BABY]);
  await expect(page.getByText('Bebé: 1 de diciembre de 2026')).toBeVisible();
  await expect(page.getByText(/Mamá óptima/i)).toHaveCount(0);
  await page.getByRole('button', { name: 'Agregar lectura de mamá' }).click();
  await expect(page.getByRole('heading', { name: 'Editar control' })).toBeFocused();
  await expect(page.getByLabel('Latidos del bebé (lpm)')).toHaveValue('142');
  await page.getByLabel('Fecha de la lectura de mamá').fill('2026-12-08');
  await expect(page.getByText('Semana 34 de gestación')).toBeVisible();
  await page.getByLabel('Presión arterial').fill('118/76');
  await page.getByLabel('Peso (kg)').fill('69');
  await audit(page);
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Cambios guardados.' })).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ method: 'PUT', path: '/api/controles/b1' });
  expect(sent[0].body).toMatchObject({
    date: '2026-12-01', maternalDate: '2026-12-08', fetalDate: '2026-12-01', controlType: 'mixto', weightKg: 69, bloodPressure: '118/76',
    fetalWeightG: 2200, biparietalDiameterMm: 84, amnioticFluid: null, fetalMovements: null, fetalPresentation: null,
  });
  expect(sent[0].body.maternalAssessment.indicators.length).toBeGreaterThan(0);
  expect(JSON.stringify(sent[0].body.fetalAssessment)).not.toContain('Adecuado y Normal');
  expect(errors).toEqual([]);
});

test('control: uno solo de mamá no cuenta como lectura del bebé', async ({ page }) => {
  const sent = await openWith(page, [ONLY_MOM]);
  await expect(page.getByRole('button', { name: 'Agregar lectura del bebé' })).toBeVisible();
  await page.getByRole('button', { name: /^Editar control del/ }).click();
  await page.getByLabel('Pulso de mamá (lpm)').fill('80');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0].body).toMatchObject({ controlType: 'mama', heartRate: 80, weightKg: 68.5, fetalDate: null, fetalAssessment: null, amnioticFluid: null });
});

test('control: mover la fecha recalcula la semana y una lectura futura no se guarda', async ({ page }) => {
  const sent = await openWith(page, [ONLY_MOM]);
  await page.getByRole('button', { name: /^Editar control del/ }).click();
  await page.getByLabel('Fecha del control').fill('2026-11-24');
  await expect(page.getByLabel('Semana de gestación')).toHaveValue('32');
  await expect(page.getByLabel('Fecha de la lectura de mamá')).toHaveValue('2026-11-24');
  await page.getByLabel('Fecha de la lectura de mamá').fill('2099-01-01');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('alert')).toContainText('no puede ser futura');
  expect(sent).toHaveLength(0);
});

test('control nuevo: sin inventar datos del bebé', async ({ page }) => {
  const sent = await openWith(page, []);
  await page.getByRole('button', { name: /nuevo control|registrar control|agregar control/i }).first().click();
  await expect(page.getByLabel('Líquido amniótico')).toHaveValue('');
  await page.getByLabel('Peso (kg)').fill('66.5');
  await page.getByRole('button', { name: 'Guardar control' }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ method: 'POST', body: { controlType: 'mama', weightKg: 66.5, amnioticFluid: null, fetalAssessment: null, fetalDate: null } });
});

test('controles del bebé: editar y agregar la lectura de mamá', async ({ page }) => {
  const sent = await openWith(page, [{ ...ONLY_BABY, fetalWeightG: null }, ONLY_MOM], '/controles-bebe');
  await expect(page.getByRole('button', { name: /^Editar control del/ })).toHaveCount(1);
  await expect(page.getByText('P50')).toHaveCount(0);
  await page.getByRole('button', { name: 'Agregar lectura de mamá' }).click();
  await page.getByLabel('Presión arterial').fill('118/76');
  await audit(page);
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0].body).toMatchObject({ controlType: 'mixto', fetalHeartRate: 142, fetalDate: '2026-12-01' });
});

async function openLogs(page, { removeStatus = 200 } = {}) {
  await loginAs(page, ADMIN, ADMIN_FIXTURES);
  const calls = [];
  await page.route((url) => /\/api\/admin\/actividad(\/conteo)?$/.test(url.pathname), (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname.endsWith('/conteo')) return route.fulfill({ json: { count: url.searchParams.get('from') === '2020-01-01' ? 0 : 3 } });
    if (req.method() !== 'DELETE') return route.fallback();
    calls.push(url.search);
    return removeStatus === 200 ? route.fulfill({ json: { removed: 3 } }) : route.fulfill({ status: removeStatus, json: { error: 'Error de prueba' } });
  });
  await page.goto('/admin');
  const menu = page.getByRole('button', { name: /menú/i }).first();
  const tab = page.getByRole('button', { name: /^Actividad/ }).first();
  await expect(menu.or(tab).first()).toBeVisible();
  if (!(await tab.isVisible())) await menu.click();
  await tab.click();
  await page.getByRole('button', { name: 'Eliminar por fechas' }).click();
  return { calls, dialog: page.getByRole('dialog', { name: 'Eliminar registros por fechas' }) };
}

test('bitácora: cuenta, avisa y solo borra al confirmar', async ({ page }) => {
  const { calls, dialog } = await openLogs(page);
  await dialog.getByLabel('Desde el día').fill('2026-12-05');
  await dialog.getByLabel('Hasta el día').fill('2026-12-01');
  await dialog.getByRole('button', { name: 'Revisar cuántos son' }).click();
  await expect(dialog.getByRole('alert')).toContainText('no puede ser posterior');
  await dialog.getByLabel('Desde el día').fill('2020-01-01');
  await dialog.getByRole('button', { name: 'Revisar cuántos son' }).click();
  await expect(dialog.getByText('No hay registros en esas fechas.')).toBeVisible();
  await dialog.getByLabel('Desde el día').fill('2026-11-30');
  await dialog.getByRole('button', { name: 'Revisar cuántos son' }).click();
  await expect(dialog.getByText('Se borrarán 3 registros')).toBeVisible();
  await audit(page);
  // Cambiar la fecha anula la confirmación anterior
  await dialog.getByLabel('Desde el día').fill('2026-11-29');
  await expect(dialog.getByRole('button', { name: 'Eliminar 3 registros' })).toHaveCount(0);
  expect(calls).toEqual([]);
  await dialog.getByRole('button', { name: 'Revisar cuántos son' }).click();
  await dialog.getByRole('button', { name: 'Eliminar 3 registros' }).click();
  await expect(page.getByText('Se eliminaron 3 registros.')).toBeVisible();
  expect(calls).toEqual(['?from=2026-11-29&to=2026-12-01']);
  await audit(page);
});

test('bitácora: si el borrado falla, lo dice y no cierra', async ({ page }) => {
  const { dialog } = await openLogs(page, { removeStatus: 500 });
  await dialog.getByLabel('Desde el día').fill('2026-12-01');
  await dialog.getByLabel('Hasta el día').fill('2026-12-05');
  await dialog.getByRole('button', { name: 'Revisar cuántos son' }).click();
  await dialog.getByRole('button', { name: 'Eliminar 3 registros' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
});

test('explorar: anuncia lo nuevo, filtra y enlaza a soporte', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await mockApi(page);
  await page.goto('/explorar');
  const cards = page.locator('#modulos ul > li:has(h3)');
  await expect(cards.first()).toBeVisible();
  const total = await cards.count();
  await expect(page.getByText(`${total} herramientas`)).toBeVisible();
  await expect(page.getByText(`Acceso completo a los ${total} módulos`)).toBeVisible();
  for (const name of ['Alimentos y recetas', 'Álbum y recuerdos', 'Medicamentos y vitaminas', 'Recordatorios y alarmas', 'Carnet de salud infantil', 'Controles prenatales']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  for (const price of ['$50.000', '$30.000', '$20.000', '$15.000']) await expect(page.locator('#planes').getByText(price, { exact: true })).toBeVisible();
  expect(await page.locator('body').innerText()).not.toMatch(/MinIO|encriptad/i);
  await audit(page);
  await page.getByRole('button', { name: 'Lo nuevo' }).click();
  expect(await cards.count()).toBeLessThan(total);
  await page.getByRole('link', { name: 'Ir a soporte' }).click();
  await expect(page).toHaveURL(/\/soporte$/);
  expect(errors).toEqual([]);
});
