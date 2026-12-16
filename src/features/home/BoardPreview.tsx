import { useMemo } from 'react';
import styles from './CreateBoardDialog.module.css';
import { stillBackgroundCss } from '@/features/backgrounds';
import { getTemplate } from '@/lib/templates';
import type { BoardBackground } from '@/types';

const BLANK = [
  { title: '', cards: 2 },
  { title: '', cards: 3 },
  { title: '', cards: 1 },
];

/** Aperçu miniature en direct : fond, titre et listes du modèle choisi. */
export function BoardPreview({ title, background, templateId }: { title: string; background: BoardBackground; templateId: string }) {
  const lists = useMemo(() => {
    const template = getTemplate(templateId);
    if (!template) return BLANK;
    const bundle = template.build({ ownerId: 'apercu' });
    return bundle.lists
      .sort((a, b) => a.pos - b.pos)
      .slice(0, 4)
      .map((l) => ({ title: l.title, cards: Math.max(1, Math.min(3, bundle.cards.filter((c) => c.listId === l.id).length)) }));
  }, [templateId]);

  return (
    <div className={styles.preview} style={{ background: stillBackgroundCss(background) }} aria-hidden>
      <span className={styles.previewTitle}>{title.trim() || 'Nouveau tableau'}</span>
      <div className={styles.previewLists}>
        {lists.map((list, i) => (
          <div key={i} className={styles.previewList}>
            {list.title ? <span className={styles.previewListTitle}>{list.title}</span> : <span className={styles.previewBar} />}
            {Array.from({ length: list.cards }, (_, j) => (
              <span key={j} className={styles.previewCard} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
