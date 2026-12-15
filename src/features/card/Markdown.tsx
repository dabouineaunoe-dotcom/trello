import { memo, useMemo } from 'react';
import styles from './Markdown.module.css';
import { renderMarkdown } from '@/lib/markdown';
import { cx } from '@/ui';

export interface MarkdownProps {
  /** Markdown non fiable (description, commentaire). */
  source: string;
  /** `sm` 13 px (commentaires compacts) · `md` 14 px (défaut). */
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Rendu Markdown sûr, dans le thème de la page. Seul point d'injection HTML autorisé : le HTML
 * vient de `renderMarkdown` (marked + DOMPurify, liens `https://` et `#b-`/`#c-` seulement,
 * aucune image distante). Utilisable par toutes les équipes :
 * `import { Markdown } from '@/features/card/Markdown'`.
 */
export const Markdown = memo(function Markdown({ source, size = 'md', className }: MarkdownProps) {
  const html = useMemo(() => renderMarkdown(source), [source]);
  if (!html) return null;
  // HTML assaini par DOMPurify (lib/markdown) : seul usage autorisé de dangerouslySetInnerHTML.
  return <div className={cx(styles.md, size === 'sm' && styles.sm, className)} dangerouslySetInnerHTML={{ __html: html }} />;
});
