import { expect, test, type Locator, type Page } from '@playwright/test';
import { stubFonts, watchPage } from './helpers';

/**
 * Parcours complet SPEC §7, à 1280 px (projet « bureau ») et 390 px (projet « mobile ») :
 * créer un tableau → 3 listes → cartes → glisser une carte → ouvrir la carte → remplir chaque
 * champ → lier deux cartes → filtrer → vue Table → vue Calendrier → archiver/restaurer →
 * recharger : tout est conservé. Aucune erreur console ; aucun défilement horizontal parasite.
 */

test.beforeEach(async ({ page }) => {
  await stubFonts(page);
});

const BOARD = 'Projet E2E';

function list(page: Page, title: string): Locator {
  return page.getByRole('region', { name: new RegExp(`^Liste ${title},`) });
}

function cardTile(page: Page, title: string): Locator {
  return page.locator('[data-card-id]').filter({ has: page.getByRole('link', { name: title, exact: true }) });
}

function cardDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: /^Carte :/ });
}

/** La fenêtre de carte (dialogue principal) et le popover ouvert par-dessus. */
function popover(page: Page, name: string | RegExp): Locator {
  return page.getByRole('dialog', { name });
}

/** Aucun défilement horizontal du document (les listes défilent dans leur propre conteneur). */
async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'défilement horizontal du document').toBeLessThanOrEqual(0);
}

/** Coche une case maison (champ natif visuellement masqué) au clavier, comme au lecteur d'écran. */
async function check(page: Page, box: Locator): Promise<void> {
  if (await box.isChecked()) return;
  await box.focus();
  await page.keyboard.press('Space');
  await expect(box).toBeChecked();
}

async function sidebarAction(page: Page, name: string): Promise<void> {
  await cardDialog(page).getByRole('complementary', { name: 'Actions de la carte' }).getByRole('button', { name, exact: true }).click();
}

/** Glisse `source` vers `target` à la souris (dnd-kit : seuil de 5 px, puis mouvements progressifs). */
async function mouseDrag(page: Page, source: Locator, target: Locator): Promise<void> {
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  if (!from) throw new Error('source invisible');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 12, { steps: 4 });
  const to = await target.boundingBox();
  if (!to) throw new Error('cible invisible');
  await page.mouse.move(to.x + to.width / 2, to.y + to.height - 24, { steps: 20 });
  await page.waitForTimeout(150);
  await page.mouse.up();
}

/** Déplacement de carte au clavier (Espace, flèches, Espace) : chemin accessible, utilisé au toucher. */
async function keyboardMoveRight(page: Page, title: string): Promise<void> {
  const link = cardTile(page, title).getByRole('link', { name: title, exact: true });
  await link.focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  await page.keyboard.press('Space');
  await page.waitForTimeout(250);
}

test('parcours complet : du tableau vide au rechargement', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const mobile = testInfo.project.name === 'mobile';
  const seen = watchPage(page);

  // ---------------------------------------------------------------- 1. créer un tableau
  await page.goto('./');
  await page.getByRole('main').getByRole('button', { name: 'Créer un tableau' }).click();
  await page.getByLabel('Titre du tableau').fill(BOARD);
  await page.getByRole('button', { name: 'Créer le tableau' }).click();
  await expect(page).toHaveURL(/#b-[A-Za-z0-9]{12}$/);
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(BOARD) })).toBeVisible();

  // --------------------------------------------------------------------- 2. trois listes
  await page.getByRole('button', { name: 'Ajouter une première liste' }).click();
  const listInput = page.getByLabel('Titre de la nouvelle liste');
  for (const title of ['À faire', 'En cours', 'Terminé']) {
    await listInput.fill(title);
    await listInput.press('Enter');
  }
  await listInput.press('Escape');
  for (const title of ['À faire', 'En cours', 'Terminé']) await expect(list(page, title)).toHaveCount(1);

  // --------------------------------------------------------------------------- 3. cartes
  const composer = page.getByLabel('Titre de la nouvelle carte');
  await list(page, 'À faire').getByRole('button', { name: 'Ajouter une carte' }).click();
  for (const title of ['Rédiger le brief', 'Préparer la démo']) {
    await composer.fill(title);
    await composer.press('Enter');
  }
  await composer.press('Escape');
  await list(page, 'En cours').getByRole('button', { name: 'Ajouter une carte' }).click();
  await composer.fill('Relecture');
  await composer.press('Enter');
  await composer.press('Escape');
  await expect(list(page, 'À faire')).toHaveAccessibleName(/2 cartes/);
  await expectNoHorizontalScroll(page);

  // ------------------------------------------------------------------ 4. glisser une carte
  if (mobile) await keyboardMoveRight(page, 'Préparer la démo');
  else await mouseDrag(page, cardTile(page, 'Préparer la démo'), list(page, 'En cours'));
  await expect(list(page, 'En cours').getByRole('link', { name: 'Préparer la démo', exact: true })).toBeVisible();
  await expect(list(page, 'À faire')).toHaveAccessibleName(/1 carte$/);

  // ------------------------------------------------------- 5. un champ personnalisé (menu)
  await page.getByRole('button', { name: /^Menu/ }).first().click();
  await page.getByRole('button', { name: 'Champs personnalisés' }).click();
  await page.getByRole('button', { name: 'Nouveau champ' }).click();
  await page.getByLabel('Nom du champ').fill('Client');
  const menuPanel = page.getByRole('complementary', { name: 'Champs personnalisés' });
  await menuPanel.getByRole('button', { name: 'Créer le champ' }).click();
  await expect(menuPanel.getByRole('button', { name: 'Modifier le champ Client' })).toBeVisible();
  await page.getByRole('button', { name: 'Fermer le menu' }).click();
  await expect(page.getByRole('complementary', { name: /Champs personnalisés|Menu/ })).toHaveCount(0);

  // ------------------------------------------------------------------ 6. ouvrir la carte
  await cardTile(page, 'Rédiger le brief').getByRole('link', { name: 'Rédiger le brief', exact: true }).click();
  await expect(page).toHaveURL(/#c-[A-Za-z0-9]{12}$/);
  const dialog = cardDialog(page);
  await expect(dialog).toBeVisible();
  const cardUrl = page.url();

  // Étiquette
  await sidebarAction(page, 'Étiquettes');
  await check(page, popover(page, 'Étiquettes').getByRole('checkbox').first());
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('group', { name: 'Étiquettes' })).toBeVisible();

  // Membre (soi-même)
  await sidebarAction(page, 'Membres');
  await popover(page, 'Membres').getByRole('button', { name: /\(vous\)/ }).click();
  await page.keyboard.press('Escape').catch(() => undefined);
  await expect(dialog.getByRole('group', { name: 'Membres' })).toBeVisible();

  // Dates : échéance
  await sidebarAction(page, 'Dates');
  const dates = popover(page, 'Dates');
  await check(page, dates.getByRole('checkbox', { name: 'Activer : Échéance' }));
  await dates.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog.getByRole('group', { name: /Échéance|Dates/ })).toBeVisible();

  // Description (Markdown)
  await dialog.getByRole('button', { name: 'Ajouter une description plus détaillée…' }).click();
  await dialog.getByRole('textbox', { name: /Description/ }).fill('Objectif : **lancer** la démo.');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog.locator('strong', { hasText: 'lancer' })).toBeVisible();

  // Checklist + un élément
  await sidebarAction(page, 'Checklist');
  await popover(page, 'Ajouter une checklist').getByRole('button', { name: 'Ajouter la checklist' }).click();
  // Le formulaire du premier élément s'ouvre seul, focus dedans.
  const item = dialog.getByRole('textbox', { name: 'Nouvel élément' });
  await expect(item).toBeFocused();
  await item.fill('Valider le plan');
  await item.press('Enter');
  await item.press('Escape');
  await expect(dialog.getByRole('checkbox', { name: 'Valider le plan' })).toBeVisible();

  // Pièce jointe : lien
  await sidebarAction(page, 'Pièce jointe');
  const attach = popover(page, 'Joindre');
  await attach.getByLabel('Adresse').fill('https://exemple.fr/cahier-des-charges');
  await attach.getByLabel('Libellé (facultatif)').fill('Cahier des charges');
  await attach.getByRole('button', { name: 'Joindre' }).click();
  await expect(dialog.getByRole('link', { name: /Cahier des charges/ })).toBeVisible();

  // Champ personnalisé
  await dialog.getByRole('textbox', { name: 'Client' }).fill('ACME');
  await dialog.getByRole('textbox', { name: 'Client' }).press('Enter');

  // Commentaire
  await dialog.getByRole('button', { name: 'Écrire un commentaire…' }).click();
  await dialog.getByRole('textbox', { name: /commentaire/i }).fill('Premier jet prêt.');
  await dialog.getByRole('button', { name: 'Publier' }).click();
  await expect(dialog.getByText('Premier jet prêt.')).toBeVisible();

  // ---------------------------------------------------------- 7. lier deux cartes
  await sidebarAction(page, 'Pièce jointe');
  await popover(page, 'Joindre').getByRole('tab', { name: 'Carte' }).click();
  await popover(page, 'Joindre').getByLabel('Rechercher une carte').fill('Relecture');
  await popover(page, 'Joindre').getByRole('button', { name: /Relecture/ }).first().click();
  await expect(dialog.getByRole('link', { name: /Ouvrir la carte Relecture/ }).first()).toBeVisible();
  await expectNoHorizontalScroll(page);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/#b-/);

  // Le lien est visible depuis l'autre carte.
  await cardTile(page, 'Relecture').getByRole('link', { name: 'Relecture', exact: true }).click();
  await expect(cardDialog(page).getByRole('link', { name: /Ouvrir la carte Rédiger le brief/ }).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(cardDialog(page)).toHaveCount(0);

  // ------------------------------------------------------------------------ 8. filtrer
  await page.getByRole('button', { name: 'Filtrer les cartes' }).click();
  const filter = popover(page, 'Filtrer les cartes');
  await filter.getByRole('searchbox', { name: 'Mot-clé' }).fill('brief');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-card-id]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Filtrer : 1 carte sur 3/ })).toBeVisible();
  await page.getByRole('button', { name: 'Effacer les filtres' }).click();
  await expect(page.locator('[data-card-id]')).toHaveCount(3);

  // ------------------------------------------------------------------- 9. vue Table
  await page.getByRole('tab', { name: 'Table', exact: true }).click();
  await expect(page.getByRole('table')).toBeVisible();
  for (const title of ['Rédiger le brief', 'Préparer la démo', 'Relecture']) await expect(page.getByRole('table').getByText(title, { exact: true })).toBeVisible();
  await expect(page.getByRole('table').getByText('ACME')).toBeVisible();

  // --------------------------------------------------------------- 10. vue Calendrier
  await page.getByRole('tab', { name: 'Calendrier', exact: true }).click();
  if (mobile) {
    // < 640 px : chaque jour résume ses cartes (points + nombre) ; le détail s'ouvre en feuille basse.
    const grid = page.getByRole('grid', { name: 'Cartes du mois' });
    await grid.getByRole('button', { name: '1 carte', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('link', { name: /Rédiger le brief/ })).toBeVisible();
    await page.keyboard.press('Escape');
  } else {
    await expect(page.getByText('Rédiger le brief').first()).toBeVisible();
  }
  await expectNoHorizontalScroll(page);
  await page.getByRole('tab', { name: 'Tableau', exact: true }).click();

  // ---------------------------------------------------------- 11. archiver / restaurer
  await cardTile(page, 'Préparer la démo').getByRole('link', { name: 'Préparer la démo', exact: true }).click();
  await sidebarAction(page, 'Archiver');
  await expect(cardDialog(page).getByText(/archivée/i).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(cardTile(page, 'Préparer la démo')).toHaveCount(0);
  await page.getByRole('button', { name: /^Menu/ }).first().click();
  await page.getByRole('button', { name: 'Éléments archivés' }).click();
  await page.getByRole('complementary', { name: 'Éléments archivés' }).getByRole('button', { name: /Restaurer/ }).first().click();
  await page.getByRole('button', { name: 'Fermer le menu' }).click();
  await expect(cardTile(page, 'Préparer la démo')).toHaveCount(1);

  // ----------------------------------------------------------------- 12. recharger
  await page.waitForTimeout(600); // regroupement des écritures (300 ms)
  await page.goto(cardUrl);
  await page.reload();
  const again = cardDialog(page);
  await expect(again).toBeVisible({ timeout: 15_000 });
  await expect(again.getByRole('heading', { name: /Rédiger le brief/ })).toBeVisible();
  await expect(again.locator('strong', { hasText: 'lancer' })).toBeVisible();
  await expect(again.getByRole('checkbox', { name: 'Valider le plan' })).toBeVisible();
  await expect(again.getByRole('link', { name: /Cahier des charges/ })).toBeVisible();
  await expect(again.getByRole('textbox', { name: 'Client' })).toHaveValue('ACME');
  await expect(again.getByText('Premier jet prêt.')).toBeVisible();
  await expect(again.getByRole('link', { name: /Ouvrir la carte Relecture/ }).first()).toBeVisible();
  await expect(again.getByRole('group', { name: 'Étiquettes' })).toBeVisible();
  await expect(again.getByRole('group', { name: 'Membres' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list(page, 'En cours').getByRole('link', { name: 'Préparer la démo', exact: true })).toBeVisible();
  await expect(list(page, 'À faire')).toHaveAccessibleName(/1 carte$/);
  await expectNoHorizontalScroll(page);

  expect(seen.errors, seen.errors.join('\n')).toEqual([]);
  expect(seen.external, seen.external.join('\n')).toEqual([]);
});
