// Pruebas visuales y de accesibilidad del rediseño v2.
// La API se simula en cada prueba (page.route): no se usa el backend ni ninguna base de datos.
import os from 'node:os';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

const PORT = 5179;

export default defineConfig({
  testDir: './e2e',
  // Resultados fuera del repositorio para no ensuciar git
  outputDir: path.join(os.tmpdir(), 'mibebe-e2e-results'),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  // Dos navegadores a la vez: con tres, el servidor de Vite se satura al cargar las imágenes del bebé
  workers: 2,
  // Un reintento: el reporte marca como 'flaky' lo que solo pasó al reintentar
  retries: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: 'chrome', // usa el Chrome instalado; no descarga navegadores
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
  },
  projects: [
    { name: 'movil-375', use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
    { name: 'tablet-768', use: { viewport: { width: 768, height: 1024 } } },
    { name: 'escritorio-1280', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `pnpm exec vite --host 127.0.0.1 --port ${PORT} --strictPort --bypass-lock`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
