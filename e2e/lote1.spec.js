// Lote 1 del rediseño v2: tema Aurora, fuentes, navegación y estados.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { loginAs, mockApi, horizontalOverflow, trackConsoleErrors, USER } from './helpers';

const isMobile = (page) => page.viewportSize().width < 768;

test.describe('Tema y tipografía', () => {
  test('Aurora es el tema predeterminado y usa las fuentes de la marca', async ({ page }) => {
    await mockApi(page, { user: null });
    await page.goto('/iniciar-sesion');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'aurora');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#dcf5f1');
    const body = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(body).toContain('Nunito Sans');
    const title = await page.evaluate(() => getComputedStyle(document.querySelector('h1')).fontFamily);
    expect(title).toContain('Fraunces');
    const bg = await page.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage);
    expect(bg).toContain('linear-gradient');
  });

  test('respeta un tema elegido antes (menta)', async ({ page }) => {
    await mockApi(page, { user: null });
    await page.addInitScript(() => localStorage.setItem('mibebe_theme', 'menta'));
    await page.goto('/iniciar-sesion');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'menta');
  });

  test('la pantalla de inicio de sesión no se desborda', async ({ page }) => {
    await mockApi(page, { user: null });
    await page.goto('/iniciar-sesion');
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe('Navegación', () => {
  test('muestra la navegación correcta según el ancho y navega', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await loginAs(page);
    await page.goto('/perfil');
    const dock = page.locator('nav[aria-label="Principal"]').first();
    const rail = page.locator('aside nav[aria-label="Principal"]');
    if (isMobile(page)) {
      await expect(dock).toBeVisible();
      await expect(rail).toBeHidden();
      const active = dock.locator('a[aria-current="page"]');
      await expect(active).toHaveCount(1);
      await expect(active).toHaveAccessibleName('Perfil');
      await expect(active).toContainText('Perfil');
      await dock.getByRole('link', { name: 'Inicio' }).click();
      await expect(page).toHaveURL(/\/inicio$/);
      await expect(dock.locator('a[aria-current="page"]')).toHaveAccessibleName('Inicio');
      await expect(page.getByRole('heading', { name: 'No pudimos cargar esta información' })).toBeVisible();
    } else {
      await expect(rail).toBeVisible();
      await expect(rail.locator('a[aria-current="page"]')).toContainText('Mi Perfil');
      await rail.getByRole('link', { name: 'Inicio' }).click();
      await expect(page).toHaveURL(/\/inicio$/);
      await expect(page.getByRole('heading', { name: 'No pudimos cargar esta información' })).toBeVisible();
    }
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
  });

  test('marca con candado los módulos fuera del plan', async ({ page }) => {
    await loginAs(page, { ...USER, plan: 'free', unlockedModules: [] });
    await page.goto('/perfil');
    if (isMobile(page)) {
      await expect(page.getByRole('link', { name: 'Álbum (requiere suscripción)' })).toBeVisible();
    } else {
      await expect(page.locator('aside').getByText('Requiere suscripción').first()).toBeAttached();
    }
  });

  test('la navegación pasa axe (WCAG 2.1 AA)', async ({ page }) => {
    await loginAs(page);
    await page.goto('/perfil');
    const sel = isMobile(page) ? '#root nav[aria-label="Principal"]:not(aside nav)' : 'aside';
    await expect(page.locator(sel).first()).toBeVisible();
    const results = await new AxeBuilder({ page }).include(sel).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });

  test('los botones de la barra miden al menos 44 px', async ({ page }) => {
    test.skip(!isMobile(page), 'solo móvil');
    await loginAs(page);
    await page.goto('/perfil');
    await expect(page.locator('nav[aria-label="Principal"] a').first()).toBeVisible();
    const sizes = await page.locator('nav[aria-label="Principal"]').first().locator('a').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); }));
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(44);
  });
});
