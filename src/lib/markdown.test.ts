import { describe, expect, it } from 'vitest';
import { isSafeHttpsUrl, markdownToText, renderMarkdown } from './markdown';

describe('markdown sûr', () => {
  it('rend le Markdown courant', () => {
    const html = renderMarkdown('# Titre\n\n**gras** et *italique*\n\n- un\n- deux');
    expect(html).toContain('<h1>Titre</h1>');
    expect(html).toContain('<strong>gras</strong>');
    expect(html).toContain('<li>un</li>');
  });

  it('retire scripts, gestionnaires et styles', () => {
    const html = renderMarkdown('<script>alert(1)</script><img src=x onerror="alert(1)"><p style="color:red" onclick="x()">t</p>');
    expect(html).not.toMatch(/script|onerror|onclick|style=/i);
  });

  it('ne garde que les liens https et internes', () => {
    expect(renderMarkdown('[a](javascript:alert(1))')).not.toContain('href');
    expect(renderMarkdown('[a](http://exemple.fr)')).not.toContain('href');
    const ext = renderMarkdown('[a](https://exemple.fr)');
    expect(ext).toContain('href="https://exemple.fr"');
    expect(ext).toContain('rel="noopener noreferrer nofollow"');
    const internal = renderMarkdown('[carte](#c-abcdefABCDEF)');
    expect(internal).toContain('href="#c-abcdefABCDEF"');
    expect(internal).not.toContain('target');
  });

  it('retire les images distantes et les cases de formulaire', () => {
    expect(renderMarkdown('![x](https://exemple.fr/a.png)')).not.toContain('<img');
    const tasks = renderMarkdown('- [x] fait\n- [ ] à faire');
    expect(tasks).not.toContain('<input');
    expect(tasks).toContain('☑');
  });

  it('extrait le texte brut et valide les URL', () => {
    expect(markdownToText('**Bonjour** _monde_')).toBe('Bonjour monde');
    expect(isSafeHttpsUrl('https://a.fr')).toBe(true);
    expect(isSafeHttpsUrl('http://a.fr')).toBe(false);
    expect(isSafeHttpsUrl('data:text/html,x')).toBe(false);
  });
});
