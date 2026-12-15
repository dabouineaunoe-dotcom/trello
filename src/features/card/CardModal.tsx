import styles from './CardModal.module.css';
import { ActivityFeed } from './activity/ActivityFeed';
import { Attachments } from './attachments/Attachments';
import { LinkedCards } from './attachments/LinkedCards';
import { Checklists } from './checklists/Checklists';
import { Description } from './description/Description';
import { CardBanners } from './parts/CardBanners';
import { CardCover } from './parts/CardCover';
import { CardHeader } from './parts/CardHeader';
import { CardMeta } from './parts/CardMeta';
import { CardSidebar } from './parts/CardSidebar';
import { CustomFields } from './parts/CustomFields';
import { useCan, useCard } from '@/store';
import { Modal } from '@/ui';

/**
 * Fenêtre de carte (SPEC §5.3, DESIGN § 7.3). Montée par l'AppShell quand le hash vaut
 * `#c-<id>` ; `onClose` revient au tableau. Droits (§5.7) : sans `card.edit` (observateur,
 * page en lecture seule), la carte est en lecture seule, mais on peut commenter et suivre.
 */
export function CardModal({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const card = useCard(cardId);
  const canEdit = useCan(card?.boardId, 'card.edit');
  const canComment = useCan(card?.boardId, 'comment');
  if (!card) return null;

  return (
    <Modal open onClose={onClose} ariaLabel={`Carte : ${card.title}`} size="lg" align="top" padded={false}>
      {/* Focus initial sur le corps de la carte (et non sur le premier bouton). */}
      <div className={styles.focusRoot} tabIndex={-1} data-autofocus>
        <CardCover card={card} canEdit={canEdit} />
        <div className={styles.card}>
          <CardBanners card={card} canEdit={canEdit} onDeleted={onClose} />
          <CardHeader card={card} canEdit={canEdit} />
          <div className={styles.layout}>
            <div className={styles.content}>
              <CardMeta card={card} canEdit={canEdit} />
              <div className={styles.sections}>
                <Description card={card} canEdit={canEdit} />
                <CustomFields card={card} canEdit={canEdit} />
                <Attachments card={card} canEdit={canEdit} />
                <LinkedCards card={card} canEdit={canEdit} />
                <Checklists card={card} canEdit={canEdit} />
              </div>
            </div>
            <div className={styles.side}>
              <CardSidebar card={card} canEdit={canEdit} canComment={canComment} />
            </div>
            <div className={styles.activity}>
              <ActivityFeed card={card} canComment={canComment} />
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
