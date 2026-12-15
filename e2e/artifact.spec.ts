import { expect, test } from '@playwright/test';
import { installFakeClaude } from './fakeClaude';
import { stubFonts, watchPage } from './helpers';

/**
 * Chemin artifact de bout en bout, sur le build de production servi depuis un SOUS-CHEMIN
 * quelconque (`e2e/static-server.mjs`, SPEC §7.4) : faux `window.claude` (db + user en mémoire,
 * conservés au rechargement) → démarrage sur base vide → création → rechargement → tout est là,
 * et rien n'a été écrit dans le stockage local (les données vont dans `db`).
 */
const SUBPATH_ORIGIN = 'http://localhost:4174';
const SUBPATH = '/un/sous-chemin/quelconque/';
const STORAGE_KEY = 'fake-claude-db';

test.beforeEach(async ({ page }) => {
  await stubFonts(page);
  await page.addInitScript(installFakeClaude, { storageKey: STORAGE_KEY, userId: 'alicePlateform', userName: 'Alice Artifact' });
});

test('artifact : démarrage, création et rechargement depuis un sous-chemin', async ({ page }) => {
  const seen = watchPage(page);
  const assets: string[] = [];
  page.on('response', (res) => {
    if (res.url().includes('/assets/')) assets.push(`${res.status()} ${new URL(res.url()).pathname}`);
  });

  await page.goto(`${SUBPATH_ORIGIN}${SUBPATH}`);
  // Base vide : écran d'accueil vide, rien n'est écrit au chargement.
  await expect(page.getByRole('main').getByRole('button', { name: 'Créer un tableau' })).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate((key) => sessionStorage.getItem(key), STORAGE_KEY)).toBeNull();
  // Tous les fichiers viennent du sous-chemin (chemins relatifs) et répondent.
  expect(assets.length).toBeGreaterThan(0);
  for (const line of assets) expect(line).toMatch(new RegExp(`^200 ${SUBPATH}assets/`));

  // Création : tableau, liste, carte.
  await page.getByRole('main').getByRole('button', { name: 'Créer un tableau' }).click();
  await page.getByLabel('Titre du tableau').fill('Tableau artifact');
  await page.getByRole('button', { name: 'Créer le tableau' }).click();
  await expect(page).toHaveURL(/#b-[A-Za-z0-9]{12}$/);
  await page.getByRole('button', { name: 'Ajouter une première liste' }).click();
  await page.getByLabel('Titre de la nouvelle liste').fill('À faire');
  await page.getByLabel('Titre de la nouvelle liste').press('Enter');
  await page.getByLabel('Titre de la nouvelle liste').press('Escape');
  await page.getByRole('region', { name: /^Liste À faire,/ }).getByRole('button', { name: 'Ajouter une carte' }).click();
  await page.getByLabel('Titre de la nouvelle carte').fill('Carte partagée');
  await page.getByLabel('Titre de la nouvelle carte').press('Enter');
  await page.getByLabel('Titre de la nouvelle carte').press('Escape');
  await expect(page.getByRole('link', { name: 'Carte partagée', exact: true })).toBeVisible();

  // Les écritures partent (regroupement 300 ms) vers `db`, document par entité.
  await expect
    .poll(async () => page.evaluate((key) => Object.keys(JSON.parse(sessionStorage.getItem(key) ?? '{}') as object).sort(), STORAGE_KEY))
    .toEqual(expect.arrayContaining([expect.stringMatching(/^boards\//), expect.stringMatching(/^lists\//), expect.stringMatching(/^cards\//), expect.stringMatching(/^data\/users\/alicePlateform\/prefs$/)]));
  const localKeys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('flowboard:v1:') && !k.includes('identity')));
  expect(localKeys).toEqual([]);

  // Rechargement simulé : le « serveur » (sessionStorage) garde les documents.
  await page.reload();
  await expect(page.getByRole('link', { name: 'Carte partagée', exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1, name: /Tableau artifact/ })).toBeVisible();
  // Le compte vient de la capacité `user`.
  await expect(page.getByRole('img', { name: 'Alice Artifact' }).first()).toBeVisible();

  // Route `#c-…` ouverte directement (lien partagé) : la carte s'ouvre sur son tableau.
  const href = await page.getByRole('link', { name: 'Carte partagée', exact: true }).getAttribute('href');
  await page.goto(`${SUBPATH_ORIGIN}${SUBPATH}${href ?? ''}`);
  await expect(page.getByRole('dialog', { name: 'Carte : Carte partagée' })).toBeVisible({ timeout: 15_000 });

  expect(seen.errors, seen.errors.join('\n')).toEqual([]);
  expect(seen.external, seen.external.join('\n')).toEqual([]);
});
