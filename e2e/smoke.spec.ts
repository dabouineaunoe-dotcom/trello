import { expect, test, type Page } from '@playwright/test';

/**
 * Fumée : l'application démarre (mode autonome, base vide), affiche quelque chose, ne produit
 * aucune erreur console et n'appelle aucun hôte externe hormis Google Fonts (SPEC §1).
 */

const ALLOWED_HOSTS = new Set(['localhost', '127.0.0.1', 'fonts.googleapis.com', 'fonts.gstatic.com']);

function watch(page: Page): { errors: string[]; external: string[] } {
  const errors: string[] = [];
  const external: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.protocol.startsWith('http') && !ALLOWED_HOSTS.has(url.hostname)) external.push(req.url());
  });
  return { errors, external };
}

test.beforeEach(async ({ page }) => {
  // Polices servies vides : le test ne dépend pas du réseau.
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
});

test('l’application démarre sans erreur console', async ({ page }) => {
  const seen = watch(page);
  await page.goto('./');
  await expect(page.locator('#root > *').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('body')).toContainText(/Flowboard|tableau/i, { timeout: 15_000 });
  await page.waitForTimeout(500);
  expect(seen.errors, seen.errors.join('\n')).toEqual([]);
  expect(seen.external).toEqual([]);
});

test('le routage par hash ne casse pas le démarrage', async ({ page }) => {
  const seen = watch(page);
  await page.goto('./#planner');
  await expect(page.locator('#root > *').first()).toBeVisible({ timeout: 15_000 });
  await page.goto('./#b-inexistant00');
  await expect(page.locator('#root > *').first()).toBeVisible();
  expect(seen.errors, seen.errors.join('\n')).toEqual([]);
});
