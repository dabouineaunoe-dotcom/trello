import { Link2 } from 'lucide-react';
import { CardSearchList } from '../attachments/SearchLists';
import { actions, useCard } from '@/store';
import { Button, Popover, toast, usePopover } from '@/ui';

/**
 * « Lier une carte » dans une checklist : choisit une carte existante (sélecteur de cartes) et
 * l'ajoute comme élément-carte ; le store crée aussi le lien bidirectionnel entre les cartes.
 */
export function LinkCardButton({ cardId, checklistId }: { cardId: string; checklistId: string }) {
  const card = useCard(cardId);
  const pop = usePopover();
  if (!card) return null;
  const present = card.checklists.find((cl) => cl.id === checklistId)?.items.flatMap((it) => (it.cardId ? [it.cardId] : [])) ?? [];
  return (
    <>
      <Button {...pop.triggerProps} size="sm" variant="subtle" iconLeft={<Link2 />}>
        Lier une carte
      </Button>
      <Popover open={pop.open} onClose={pop.close} anchorRef={pop.anchorRef} title="Lier une carte">
        <CardSearchList
          boardId={card.boardId}
          excludeIds={[card.id, ...present]}
          onPick={(id) => {
            if (actions.addCardCheckItem(cardId, checklistId, id)) pop.close();
            else toast.error('Cette carte ne peut pas être liée.');
          }}
        />
      </Popover>
    </>
  );
}
