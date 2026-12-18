// Recuerdo desde la notificación, collage de la semana, campanita que se apaga y menos peticiones.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { loginAs, mockApi, horizontalOverflow, trackConsoleErrors, USER } from './helpers';
import { LOTE3 } from './fixtures';

const photo = (id, week, extra) => ({ id, category: 'momento_especial', weekNumber: week, date: `2026-11-0${id.slice(-1)}`, createdAt: '2026-11-01T10:00:00Z', imageUrl: id.endsWith('1') ? '/icon-512.png' : '/icon-192.png', description: `Foto ${id}`, ...extra });
const PHOTOS = [photo('p1', 30), photo('p2', 30), photo('p3', 30), photo('p4', 31)];
const ALBUM = { ...LOTE3, '/fotos': { items: PHOTOS } };
const MEMORY = { title: 'Un recuerdo especial', items: [{ id: 'p1', imageUrl: '/icon-512.png', description: 'Foto p1', text: 'Hoy hace 8 días subiste este recuerdo', weekNumber: 30, collage: PHOTOS.slice(0, 3).map(({ id, imageUrl }) => ({ id, imageUrl })) }] };

async function audit(page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((x) => x instanceof CSSTransition).map((x) => x.finished)));
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)).toEqual([]);
}

test('la notificación abre la foto del recuerdo', async ({ page }) => {
  await loginAs(page, USER, ALBUM);
  await page.goto('/album?foto=p2');
  const viewer = page.getByRole('dialog');
  await expect(viewer.getByText('Foto p2', { exact: true })).toBeVisible();
  await expect(viewer.getByRole('button', { name: 'Ver collage de la semana 30' })).toBeVisible();
  await expect(page).toHaveURL(/\/album$/);
});

test('con varias fotos de la semana abre el collage, que se puede descargar', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await loginAs(page, USER, ALBUM);
  await page.goto('/album?foto=p1&collage=1');
  const sheet = page.getByRole('dialog', { name: 'Collage de la semana 30' });
  const img = sheet.getByRole('img', { name: 'Collage de la semana 30' });
  await expect(img).toBeVisible();
  const size = await img.evaluate((el) => [el.naturalWidth, el.naturalHeight]);
  expect(size).toEqual([1080, 1350]);
  await audit(page);
  const download = page.waitForEvent('download');
  await sheet.getByRole('button', { name: /Descargar|Compartir/ }).last().click();
  expect((await download).suggestedFilename()).toBe('mi-bebe-semana-30.jpg');
  expect(errors).toEqual([]);
});

test('un recuerdo que ya no existe lo dice', async ({ page }) => {
  await loginAs(page, USER, ALBUM);
  await page.goto('/album?foto=borrada');
  await expect(page.getByText('Ese recuerdo ya no está en tu álbum.')).toBeVisible();
});

test('crear collage desde una semana del álbum', async ({ page }) => {
  await loginAs(page, USER, ALBUM);
  await page.goto('/album');
  // La semana 31 tiene una sola foto: sin botón
  await expect(page.getByRole('button', { name: 'Crear collage' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Crear collage' }).click();
  await expect(page.getByRole('dialog', { name: 'Collage de la semana 30' }).getByRole('img')).toBeVisible();
});

test('la tarjeta del recuerdo muestra las fotos de esa semana', async ({ page }) => {
  await loginAs(page, USER, { ...ALBUM, '/fotos/recuerdos-hoy': MEMORY });
  await page.goto('/inicio');
  await expect(page.getByText('Hoy hace 8 días subiste este recuerdo')).toBeVisible();
  await audit(page);
  await page.getByRole('button', { name: 'Ver collage de la semana 30' }).click();
  await expect(page.getByRole('dialog', { name: 'Collage de la semana 30' }).getByRole('img')).toBeVisible();
});

test('sin sesión, después de entrar vuelve a la foto del aviso', async ({ page }) => {
  await mockApi(page, { user: USER, fixtures: { ...ALBUM, '/auth/login': { token: 'token-de-prueba', user: USER } } });
  await page.goto('/album?foto=p2');
  await expect(page).toHaveURL(/iniciar-sesion/);
  await page.getByLabel(/correo/i).fill('prueba@ejemplo.test');
  await page.getByLabel(/contraseña/i).first().fill('clave-de-prueba');
  await page.getByRole('button', { name: /iniciar sesión|ingresar|entrar/i }).last().click();
  await expect(page.getByRole('dialog').getByText('Foto p2', { exact: true })).toBeVisible();
});

test('el aviso con la app abierta cambia de página, solo dentro de la app', async ({ page }) => {
  await loginAs(page, USER, ALBUM);
  await page.goto('/soporte');
  const send = (url) => page.evaluate((u) => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'open-url', url: u } })), url);
  await send('//sitio-externo.test/x');
  await send('https://sitio-externo.test/');
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/soporte$/);
  await send('/album?foto=p2');
  await expect(page.getByRole('dialog').getByText('Foto p2', { exact: true })).toBeVisible();
});

test('la campanita se apaga al verla y vuelve con un aviso nuevo', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-14T08:00:00-05:00'));
  const reminders = { items: [{ id: 'r1', title: 'Vitamina D', date: '2026-12-14', time: '18:00:00', notify: true, completed: false }] };
  await loginAs(page, USER, { ...LOTE3, '/medicamentos': { items: [] }, '/controles': { items: [] }, '/recordatorios': reminders });
  await page.goto('/soporte');
  const bell = page.getByRole('button', { name: /^Alarmas y notificaciones/ });
  await expect(bell).toHaveAccessibleName('Alarmas y notificaciones: 1 aviso nuevo');
  await bell.click();
  await expect(page.getByText('Vitamina D')).toBeVisible();
  await bell.click();
  await expect(bell).toHaveAccessibleName('Alarmas y notificaciones');
  await page.reload();
  await expect(bell).toHaveAccessibleName('Alarmas y notificaciones');
  // Un aviso nuevo vuelve a marcarla
  reminders.items.push({ id: 'r2', title: 'Control', date: '2026-12-14', time: '19:00:00', notify: true, completed: false });
  await page.reload();
  await expect(bell).toHaveAccessibleName('Alarmas y notificaciones: 1 aviso nuevo');
});

test('con la app abierta pide datos como máximo una vez por minuto', async ({ page }, info) => {
  test.skip(info.project.name !== 'escritorio-1280', 'Basta medirlo en un tamaño');
  test.setTimeout(120000);
  await loginAs(page, USER, LOTE3);
  let calls = 0;
  page.on('request', (r) => { if (r.url().includes('/api/recordatorios')) calls += 1; });
  await page.goto('/soporte');
  await page.waitForTimeout(65000);
  expect(calls).toBeLessThanOrEqual(2);
});
