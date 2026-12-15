import DOMPurify from 'dompurify';
import { Marked } from 'marked';
import { isSafeHttpsUrl } from './urls';

/**
 * Markdown sûr : `marked` puis `DOMPurify` (SPEC §1). Seuls les liens `https://` (et les liens
 * internes `#b-…` / `#c-…`) survivent ; images distantes, styles, formulaires et scripts sont
 * retirés. Le HTML renvoyé est destiné à `<Markdown>` (`ui/Markdown`) — ne jamais contourner.
 */

const marked = new Marked({
  gfm: true,
  breaks: true,
  async: false,
  // Les contrôles de formulaire sont interdits : les cases des listes de tâches deviennent du texte.
  renderer: {
    checkbox({ checked }) {
      return checked ? '☑ ' : '☐ ';
    },
  },
});

const INTERNAL_LINK = /^#(?:b|c)-[A-Za-z0-9]{12}$/;
const DATA_IMAGE = /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;

// `isSafeHttpsUrl` vit dans `lib/urls` (sans dépendance) pour que le store n'embarque pas
// marked/DOMPurify dans le paquet principal ; ré-exporté ici pour compatibilité.
export { isSafeHttpsUrl };

const FORBID_TAGS = ['style', 'form', 'input', 'button', 'select', 'textarea', 'option', 'iframe', 'object', 'embed', 'svg', 'math', 'video', 'audio', 'source', 'link', 'meta', 'base'];
const FORBID_ATTR = ['style', 'color', 'bgcolor', 'class', 'id', 'name', 'srcset', 'background'];

let hooked = false;
function ensureHooks(): void {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') ?? '';
      if (INTERNAL_LINK.test(href)) {
        node.removeAttribute('target');
        node.removeAttribute('rel');
      } else if (isSafeHttpsUrl(href)) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer nofollow');
      } else {
        node.removeAttribute('href');
      }
    }
    if (node.tagName === 'IMG') {
      // Aucune ressource externe : seules les images embarquées sont affichées.
      const src = node.getAttribute('src') ?? '';
      if (!DATA_IMAGE.test(src)) node.remove();
    }
  });
}

/** Convertit du Markdown non fiable en HTML assaini. */
export function renderMarkdown(source: string): string {
  ensureHooks();
  if (!source.trim()) return '';
  const raw = marked.parse(source, { async: false });
  return DOMPurify.sanitize(raw, {
    USE_PROFILES: { html: true },
    FORBID_TAGS,
    FORBID_ATTR,
    ADD_DATA_URI_TAGS: ['img'],
    ALLOW_DATA_ATTR: false,
  });
}

/** Texte brut d'un Markdown (aperçus, recherche). */
export function markdownToText(source: string): string {
  const html = renderMarkdown(source);
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}
