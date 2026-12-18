// Alimentos, recuerdos del álbum, curvas de crecimiento, alarmas repetidas, soporte y panel de administración.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { loginAs, mockApi, horizontalOverflow, trackConsoleErrors, USER } from './helpers';
import { DASHBOARD, LOTE3 } from './fixtures';

const FOODS = [
  { id: 'f1', title: 'Puré de pera', audience: 'bebe', category: 'frutas', minAgeMonths: 6, maxAgeMonths: null, description: 'Fruta suave (dato de prueba).', benefits: 'Aporta fibra.', preparation: 'Cocida y triturada.', precautions: 'Sin azúcar.', sourceName: 'Fuente de prueba', sourceUrl: 'https://example.test/pera', isPublished: true, sortOrder: 10 },
  { id: 'f2', title: 'Miel', audience: 'bebe', category: 'evitar', minAgeMonths: 0, maxAgeMonths: 12, description: 'No antes del año.', isPublished: true, sortOrder: 20 },
  { id: 'f3', title: 'Agua durante el día', audience: 'mama', category: 'hidratacion', minAgeMonths: null, maxAgeMonths: null, description: 'Ten agua cerca al amamantar.', isPublished: false, sortOrder: 30 },
];
const MEMORIES = { title: 'Un recuerdo especial', items: [{ id: 'm1', imageUrl: '/icon-512.png', description: 'La primera ecografía', text: 'Hoy hace 8 días subiste este recuerdo' }] };
const SETTINGS = { enabled: true, time: '10:00', days: [8, 30, 90, 180], yearly: true, title: 'Un recuerdo especial', message: 'Hoy hace {tiempo} subiste este recuerdo', includeDescription: true };
const BORN = {
  ...DASHBOARD.baby, isBorn: true, birthDate: '2025-08-10', birthWeightG: 3250, birthLengthCm: 49.5,
  postnatalControls: [
    { id: 'c1', date: '2025-10-10', ageMonths: 2, weightKg: 5.1, lengthCm: 57, headCircCm: 38 },
    { id: 'c2', date: '2026-02-10', ageMonths: 6, weightKg: 7.3, lengthCm: 65.5, headCircCm: 42 },
    { id: 'c3', date: '2026-11-10', ageMonths: 15, weightKg: 9.6, lengthCm: 77, headCircCm: 45.5 },
  ],
};
const person = (id, extra) => ({
  id, firstName: 'Usuaria', lastName: `de Prueba ${id}`, email: `u${id}@example.test`, phone: '3000000000', role: 'user', plan: 'full', subscriptionStatus: 'active',
  daysRemaining: 20, subscriptionExpiresAt: '2027-01-04T12:00:00Z', totalPaymentsCount: 1, totalPaidAmount: 50000, createdAt: '2026-12-01T12:00:00Z', babyStatus: { hasBaby: true, gestationalWeek: 30 }, ...extra,
});
const ADMIN = { ...USER, id: 99, firstName: 'Ana', lastName: 'Prueba', role: 'admin' };
const ADMIN_FIXTURES = {
  '/admin/metrics': { metrics: {
    users: { totalUsers: 4, activeSubscribers: 2, expiringSoon: 1, expiredSubscribers: 1, freeUsers: 0, blockedUsers: 1, deletedUsers: 0 },
    earnings: { totalRevenue: 350000, thisMonthRevenue: 150000, thisWeekRevenue: 50000, totalTransactions: 7, averageTicket: 50000, revenueByMethod: [{ method: 'Nequi', totalAmount: 350000, count: 7 }], revenueByPlan: [{ plan: 'full', totalAmount: 350000, count: 7 }], monthlyRevenueChart: [], recentPayments: [] },
  } },
  '/admin/users': { users: [
    person(1), person(2, { subscriptionStatus: 'expiring_soon', daysRemaining: 3 }),
    person(3, { subscriptionStatus: 'expired', daysRemaining: -4, isBlocked: true, blockedReason: 'Prueba' }),
    person(4, { babyStatus: { hasBaby: true, isBorn: true, isPrematurelyActivated: true, gestationalWeek: 30 } }),
  ] },
  '/admin/payments': { payments: [] },
  '/admin/alimentos': { items: FOODS },
  '/admin/ejercicios': { items: [] },
  '/admin/recuerdos-config': { settings: SETTINGS },
  '/admin/actividad/resumen': { days: 30, events: 12, activeUsers: 3, totalSeconds: 900, failedLogins: 0, byModule: [{ module: 'alimentos', count: 5 }], byActor: [{ actorType: 'owner', count: 12 }], timeByModule: [], daily: [], topUsers: [] },
  '/admin/actividad': { items: [], total: 0, page: 1, totalPages: 1 },
};

async function settle(page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((x) => x instanceof CSSTransition).map((x) => x.finished)));
}
async function audit(page) {
  await settle(page);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)).toEqual([]);
}

test('alimentos: pestañas, edad y enlace a la fuente', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await loginAs(page, USER, { ...LOTE3, '/alimentos': { items: FOODS } });
  await page.goto('/alimentos');
  await expect(page.getByRole('heading', { name: 'Puré de pera' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mejor evitar' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Fuente de prueba' })).toHaveAttribute('rel', /noopener/);
  await audit(page);
  await page.getByLabel('Edad de tu bebé').selectOption({ label: '0 a 5 meses' });
  await expect(page.getByRole('heading', { name: 'Puré de pera' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Para mamá' }).click();
  await expect(page.getByRole('heading', { name: 'Agua durante el día' })).toBeVisible();
  expect(errors).toEqual([]);
});

const RECIPE = {
  id: 'r1', kind: 'receta', title: 'Puré de prueba', audience: 'bebe', category: 'verduras', minAgeMonths: 6, maxAgeMonths: 9, description: 'Puré espeso (dato de prueba).',
  ingredients: '1 papa\n1 zanahoria', steps: 'Cocina sin sal.\nTritura.', prepMinutes: 30, servings: 1, precautions: 'Quédate a su lado.', sourceName: 'Fuente de receta', sourceUrl: 'https://example.test/receta', isPublished: true,
};
const MOM_RECIPE = { ...RECIPE, id: 'r2', title: 'Sopa de prueba', audience: 'mama', minAgeMonths: null, maxAgeMonths: null, servings: 4 };

test('recetas: ingredientes, pasos, edad y nota de lactancia', async ({ page }) => {
  await loginAs(page, USER, { ...LOTE3, '/alimentos': { items: [...FOODS, RECIPE, MOM_RECIPE] } });
  await page.goto('/alimentos');
  await expect(page.getByRole('heading', { name: 'Puré de pera' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Puré de prueba' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Recetas' }).click();
  await expect(page.getByRole('heading', { name: 'Puré de pera' })).toHaveCount(0);
  await expect(page.getByText('30 minutos')).toBeVisible();
  await expect(page.getByText('1 porción', { exact: true })).toBeVisible();
  await page.getByText('Ver receta').click();
  await expect(page.getByRole('listitem').filter({ hasText: /^1 zanahoria$/ })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /^Tritura\.$/ })).toBeVisible();
  await audit(page);
  await page.getByLabel('Edad de tu bebé').selectOption({ label: '9 a 11 meses' });
  await expect(page.getByRole('heading', { name: 'Puré de prueba' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Para mamá' }).click();
  await expect(page.getByRole('heading', { name: 'Sopa de prueba' })).toBeVisible();
  await expect(page.getByText(/ningún plato aumenta la leche por sí solo/)).toBeVisible();
  await audit(page);
});

test('soporte: correo y teléfono, con y sin sesión', async ({ page }) => {
  await mockApi(page, { user: null });
  await page.goto('/soporte');
  await expect(page.getByRole('link', { name: 'Escribir un correo' })).toHaveAttribute('href', /^mailto:jstiven\.69@gmail\.com/);
  await expect(page.getByRole('link', { name: 'Llamar' })).toHaveAttribute('href', 'tel:+573122031777');
  await audit(page);
  await loginAs(page, USER, LOTE3);
  await page.goto('/soporte');
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
  await audit(page);
});

test('recuerdo de hoy en el inicio y en el álbum', async ({ page }) => {
  await loginAs(page, USER, { ...LOTE3, '/fotos/recuerdos-hoy': MEMORIES });
  await page.goto('/inicio');
  await expect(page.getByText('Hoy hace 8 días subiste este recuerdo')).toBeVisible();
  await expect(page.getByRole('img', { name: 'La primera ecografía' })).toBeVisible();
  await audit(page);
  await page.goto('/album');
  await expect(page.getByText('Hoy hace 8 días subiste este recuerdo')).toBeVisible();
  await audit(page);
});

test('curvas de peso y talla con los datos del bebé', async ({ page }) => {
  await loginAs(page, USER, { ...LOTE3, '/embarazo/dashboard': { ...DASHBOARD, baby: BORN } });
  await page.goto('/carnet-bebe');
  const chart = page.getByRole('img', { name: /Curva de peso de Luna/ });
  await expect(chart).toBeVisible();
  // Nacimiento y tres controles
  await expect(chart.locator('circle')).toHaveCount(4);
  await expect(page.getByText('Última medida: 9,6 kg, 1 año y 3 meses')).toBeVisible();
  await expect(page.getByText('Percentiles 3 a 97 (OMS)')).toBeVisible();
  await audit(page);
  await page.getByRole('button', { name: 'Talla', exact: true }).click();
  await expect(page.getByRole('img', { name: /Curva de talla de Luna/ }).locator('circle')).toHaveCount(4);
});

test.describe('Alarmas dentro de la app', () => {
  const REMINDER = { id: 'r1', title: 'Vitamina D', category: 'vitamina_bebe', date: '2026-12-11', time: '09:00:00', repeatRule: 'diaria', notify: true, completed: false, closedAt: null, lastDoneDate: null };
  const open = async (page, now, fixtures, path = '/soporte') => {
    await page.clock.setFixedTime(new Date(now));
    await loginAs(page, USER, { ...LOTE3, '/medicamentos': { items: [] }, '/controles': { items: [] }, ...fixtures });
    await page.goto(path);
  };

  test('un recordatorio diario vuelve a sonar cada día y "completado" atiende esa repetición', async ({ page }) => {
    await open(page, '2026-12-14T09:01:00-05:00', { '/recordatorios': { items: [REMINDER] } });
    await expect(page.getByRole('heading', { name: 'Vitamina D' })).toBeVisible();
    const request = page.waitForRequest(/recordatorios\/r1\/completar/);
    await page.getByRole('button', { name: /Marcar como completado/ }).click();
    expect((await request).postDataJSON()).toEqual({ date: '2026-12-14' });
  });

  test('no suena si ya se atendió o si se apagó el aviso', async ({ page }) => {
    await open(page, '2026-12-14T09:01:00-05:00', { '/recordatorios': { items: [{ ...REMINDER, lastDoneDate: '2026-12-14' }, { ...REMINDER, id: 'r2', title: 'Silenciado', notify: false }] } });
    await expect(page.getByRole('button', { name: /notificaciones: 1 aviso nuevo/ })).toBeVisible();
    await expect(page.getByText('¡Alarma Cumplida!')).toHaveCount(0);
  });

  test('un medicamento cada 8 horas suena en la segunda toma', async ({ page }) => {
    await open(page, '2026-12-14T14:02:00-05:00', { '/medicamentos': { items: [{ id: 'med1', name: 'Hierro', dose: '1 tableta', time: '06:00:00', intervalHours: 8 }] } });
    await expect(page.getByRole('heading', { name: 'Tomar Hierro' })).toBeVisible();
    await expect(page.getByText('⏰ 14:00')).toBeVisible();
  });

  test('un evento de las 23:58 suena pasada la medianoche', async ({ page }) => {
    await open(page, '2026-12-15T00:01:00-05:00', { '/recordatorios': { items: [{ ...REMINDER, title: 'Última toma', date: '2026-12-14', time: '23:58:00', repeatRule: 'ninguna' }] } });
    await expect(page.getByRole('heading', { name: 'Última toma' })).toBeVisible();
  });

  test('un control de hoy suena aunque tenga próxima cita', async ({ page }) => {
    await open(page, '2026-12-14T10:01:00-05:00', { '/controles': { items: [{ id: 'k1', date: '2026-12-14', time: '10:00:00', nextAppointment: '2027-01-11', doctorName: 'Dra. Prueba' }] } });
    await expect(page.getByRole('heading', { name: 'Control Médico Prenatal' })).toBeVisible();
  });

  test('silenciar el aviso anticipado no apaga la alarma de la hora', async ({ page }) => {
    await open(page, '2026-12-14T08:50:00-05:00', { '/recordatorios': { items: [REMINDER] } });
    await expect(page.getByText(/En 10 minutos/)).toBeVisible();
    await page.getByRole('button', { name: /Silenciar/ }).click();
    await expect(page.getByText(/En 10 minutos/)).toHaveCount(0);
    await page.clock.setFixedTime(new Date('2026-12-14T09:00:30-05:00'));
    await page.reload();
    await expect(page.getByText('¡Alarma Cumplida!')).toBeVisible();
  });

  test('la lista muestra la próxima repetición', async ({ page }) => {
    await open(page, '2026-12-14T15:00:00-05:00', { '/recordatorios': { items: [{ ...REMINDER, lastDoneDate: '2026-12-14' }] } }, '/recordatorios');
    await expect(page.getByText(/Próximo:\s*15 de dic de 2026, 09:00/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hecho' })).toHaveCount(0);
  });

  test('medicamentos: elegir cada 8 horas muestra y envía las tomas', async ({ page }) => {
    await open(page, '2026-12-14T15:00:00-05:00', {}, '/medicamentos');
    await page.getByRole('button', { name: 'Agregar medicamento' }).click();
    await page.getByLabel('Nombre').fill('Hierro');
    await page.getByLabel('Primera toma').fill('06:00');
    await page.getByLabel('Avisarme').selectOption('8');
    await expect(page.getByText('Sonará a las 06:00, 14:00, 22:00.')).toBeVisible();
    await audit(page);
    const request = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/medicamentos'));
    await page.getByRole('button', { name: 'Guardar medicamento' }).click();
    expect((await request).postDataJSON()).toMatchObject({ name: 'Hierro', intervalHours: 8 });
  });
});

test.describe('Panel de administración', () => {
  const openTab = async (page, name) => {
    if (page.viewportSize().width < 768) await page.getByRole('button', { name: 'Abrir menú' }).click();
    await page.getByRole('navigation', { name: 'Administración' }).getByRole('button', { name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(name);
  };

  test('menú agrupado: todas las secciones abren sin errores', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await loginAs(page, ADMIN, ADMIN_FIXTURES);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Para revisar hoy' })).toBeVisible();
    await audit(page);
    for (const name of ['Métricas avanzadas', 'Actividad en la app', 'Cuentas y carnet', 'Ganancias', 'Comprobantes de pago', 'Alimentos', 'Videos de ejercicios', 'Recuerdos del álbum', 'Correos', 'Mi cuenta']) {
      await openTab(page, name);
      await settle(page);
      expect(await horizontalOverflow(page), name).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });

  test('alimentos: crear y publicar', async ({ page }) => {
    await loginAs(page, ADMIN, ADMIN_FIXTURES);
    await page.goto('/admin');
    await openTab(page, 'Alimentos');
    await expect(page.getByText('2 publicados y 1 borrador')).toBeVisible();
    await audit(page);
    const publish = page.waitForRequest((r) => r.method() === 'PUT');
    await page.getByRole('button', { name: 'Publicar Agua durante el día' }).click();
    expect((await publish).postDataJSON()).toEqual({ isPublished: true });
    await page.getByRole('button', { name: 'Agregar alimento' }).click();
    const dialog = page.getByRole('dialog', { name: 'Agregar alimento' });
    await dialog.getByLabel('Nombre').pressSequentially('Aguacate');
    await audit(page);
    const create = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/admin/alimentos'));
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    expect((await create).postDataJSON()).toMatchObject({ title: 'Aguacate', audience: 'bebe', isPublished: false });
    await expect(dialog).toHaveCount(0);
  });

  test('recetas: crear, editar y exigir los pasos', async ({ page }) => {
    await loginAs(page, ADMIN, { ...ADMIN_FIXTURES, '/admin/alimentos': { items: [...FOODS, RECIPE] } });
    await page.goto('/admin');
    await openTab(page, 'Alimentos');
    await page.getByRole('button', { name: 'Agregar receta' }).click();
    const dialog = page.getByRole('dialog', { name: 'Agregar receta' });
    await dialog.getByLabel('Nombre').fill('Crema');
    await dialog.getByLabel('Ingredientes (uno por línea)').fill('Papa\nAgua');
    await expect(dialog.getByLabel('Preparación (un paso por línea)')).toHaveAttribute('required', '');
    await dialog.getByLabel('Preparación (un paso por línea)').fill('Hervir\nServir');
    await dialog.getByLabel('Minutos').fill('20');
    await audit(page);
    const create = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/admin/alimentos'));
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    expect((await create).postDataJSON()).toMatchObject({ kind: 'receta', title: 'Crema', ingredients: 'Papa\nAgua', steps: 'Hervir\nServir', prepMinutes: '20' });
    await expect(page.getByText('Receta guardada como borrador.')).toBeVisible();
    await page.getByRole('button', { name: 'Editar Puré de prueba' }).click();
    await expect(page.getByRole('dialog', { name: 'Editar receta' }).getByLabel('Ingredientes (uno por línea)')).toHaveValue('1 papa\n1 zanahoria');
  });

  test('recuerdos: vista previa, momentos y guardar', async ({ page }) => {
    await loginAs(page, ADMIN, ADMIN_FIXTURES);
    await page.goto('/admin');
    await openTab(page, 'Recuerdos del álbum');
    await expect(page.getByText('Hoy hace 8 días subiste este recuerdo: “La primera ecografía”')).toBeVisible();
    await page.getByRole('button', { name: 'Quitar 8 días' }).click();
    await page.getByLabel('Número de días').fill('15');
    await page.getByRole('button', { name: 'Agregar', exact: true }).click();
    await expect(page.getByText(/Hoy hace 15 días/)).toBeVisible();
    await audit(page);
    const put = page.waitForRequest((r) => r.method() === 'PUT');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    expect((await put).postDataJSON().days).toEqual([15, 30, 90, 180]);
    await expect(page.getByText('Cambios guardados.')).toBeVisible();
  });
});
