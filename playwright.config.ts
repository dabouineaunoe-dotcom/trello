import { defineConfig, devices } from '@playwright/test';

/**
 * Parcours e2e (SPEC §7) : 1280 px et 390 px, sur le build de production servi par
 * `vite preview` (chemins relatifs, comme en artifact), et sous un sous-chemin quelconque par
 * `e2e/static-server.mjs`. Navigateur préinstallé : ne jamais lancer `playwright install` ; `PLAYWRIGHT_CHROMIUM` permet d'imposer un exécutable.
 */
const PORT = 4173;
const SUBPATH_PORT = 4174;
const executablePath = process.env.PLAYWRIGHT_CHROMIUM;

export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.artifacts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list']],
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${PORT}/`,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure',
    actionTimeout: 10_000,
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [
    { name: 'bureau', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: [
    {
      command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // Le même build servi sous un sous-chemin quelconque (SPEC §7.4) : `e2e/artifact.spec.ts`.
      // Lancé après le premier (qui construit `dist/`) ; les fichiers sont lus à chaque requête.
      command: `node e2e/static-server.mjs ${SUBPATH_PORT} un/sous-chemin/quelconque`,
      url: `http://localhost:${SUBPATH_PORT}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
});
