import type { Page } from '@playwright/test';

/** Hôtes autorisés : la page elle-même et Google Fonts (SPEC §1). */
export const ALLOWED_HOSTS = new Set(['localhost', '127.0.0.1', 'fonts.googleapis.com', 'fonts.gstatic.com']);

/** Collecte les erreurs console / exceptions et les requêtes vers un hôte externe non autorisé. */
export function watchPage(page: Page): { errors: string[]; external: string[] } {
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

/** Polices servies vides : les tests ne dépendent pas du réseau. */
export async function stubFonts(page: Page): Promise<void> {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
}
