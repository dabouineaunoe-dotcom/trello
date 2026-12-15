import { Archive, CalendarClock, Copy, CreditCard, ExternalLink, MoveRight, Tag, Users } from 'lucide-react';
import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import styles from './QuickEdit.module.css';
import { boardUi, useBoardUi, type QuickEditScreen } from '../boardUi';
import { usePerms } from '../usePerms';
import { navigate } from '@/app/router';
import { CopyCardPicker } from '@/features/card/pickers/CopyCardPicker';
import { CoverPicker } from '@/features/card/pickers/CoverPicker';
import { DatesPicker } from '@/features/card/pickers/DatesPicker';
import { LabelsPicker } from '@/features/card/pickers/LabelsPicker';
import { MembersPicker } from '@/features/card/pickers/MembersPicker';
import { MoveCardPicker } from '@/features/card/pickers/MoveCardPicker';
import { actions, useCard } from '@/store';
import type { Card, ID } from '@/types';
import { Button, Kbd, Popover, Textarea } from '@/ui';

type PickerScreen = Exclude<QuickEditScreen, 'main'>;

const PICKERS: Record<PickerScreen, { title: string; icon: ReactNode; label: string; key?: string }> = {
  labels: { title: 'Étiquettes', label: 'Étiquettes', icon: <Tag />, key: 'L' },
  members: { title: 'Membres', label: 'Membres', icon: <Users />, key: 'M' },
  cover: { title: 'Couverture', label: 'Couverture', icon: <CreditCard /> },
  dates: { title: 'Dates', label: 'Dates', icon: <CalendarClock />, key: 'D' },
  move: { title: 'Déplacer la carte', label: 'Déplacer', icon: <MoveRight /> },
  copy: { title: 'Copier la carte', label: 'Copier', icon: <Copy /> },
};

function PickerBody({ screen, cardId, onClose }: { screen: PickerScreen; cardId: ID; onClose: () => void }) {
  switch (screen) {
    case 'labels':
      return <LabelsPicker cardId={cardId} onClose={onClose} />;
    case 'members':
      return <MembersPicker cardId={cardId} onClose={onClose} />;
    case 'cover':
      return <CoverPicker cardId={cardId} onClose={onClose} />;
    case 'dates':
      return <DatesPicker cardId={cardId} onClose={onClose} />;
    case 'move':
      return <MoveCardPicker cardId={cardId} onClose={onClose} />;
    case 'copy':
      return <CopyCardPicker cardId={cardId} onClose={onClose} />;
  }
}

function QuickEditMain({ card, onClose }: { card: Card; onClose: () => void }) {
  const [title, setTitle] = useState(card.title);
  const save = (event?: FormEvent) => {
    event?.preventDefault();
    if (title.trim() && title.trim() !== card.title) actions.updateCard(card.id, { title: title.trim() });
    onClose();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) save(event);
  };
  return (
    <form className={styles.main} onSubmit={save}>
      <Textarea data-autofocus aria-label="Titre de la carte" minRows={2} maxRows={6} value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={onKeyDown} />
      <Button type="submit" variant="primary" fullWidth>
        Enregistrer
      </Button>
      <div className={styles.actions} role="group" aria-label="Actions de la carte">
        <Button
          variant="subtle"
          size="sm"
          alignStart
          iconLeft={<ExternalLink />}
          onClick={() => {
            onClose();
            navigate({ name: 'card', cardId: card.id });
          }}
        >
          Ouvrir la carte
        </Button>
        {(Object.keys(PICKERS) as PickerScreen[]).map((screen) => (
          <Button key={screen} variant="subtle" size="sm" alignStart iconLeft={PICKERS[screen].icon} iconRight={PICKERS[screen].key ? <Kbd>{PICKERS[screen].key}</Kbd> : undefined} onClick={() => boardUi.setQuickEditScreen(screen)}>
            {PICKERS[screen].label}
          </Button>
        ))}
        <Button
          variant="subtle"
          size="sm"
          alignStart
          iconLeft={<Archive />}
          onClick={() => {
            actions.archiveCard(card.id);
            onClose();
          }}
        >
          Archiver
        </Button>
      </div>
    </form>
  );
}

/**
 * Édition rapide d'une carte (crayon au survol, clic droit, appui long, raccourcis e/l/d/m) :
 * titre et actions ; chaque action ouvre le sélecteur de l'équipe Carte dans le même popover.
 */
export function QuickEdit({ boardId }: { boardId: ID }) {
  const state = useBoardUi((s) => s.quickEdit);
  const card = useCard(state?.cardId);
  const { editCards } = usePerms(boardId);
  const open = state !== null && card !== undefined && card.boardId === boardId && !card.archived && editCards;
  const screen = state?.screen ?? 'main';
  return (
    <Popover
      key={screen}
      open={open}
      onClose={boardUi.closeQuickEdit}
      anchorPoint={state?.point ?? null}
      placement="bottom-start"
      width={screen === 'main' ? 288 : 304}
      title={screen === 'main' ? 'Édition rapide' : PICKERS[screen].title}
      {...(screen !== 'main' ? { onBack: () => boardUi.setQuickEditScreen('main') } : {})}
    >
      {card ? screen === 'main' ? <QuickEditMain key={card.id} card={card} onClose={boardUi.closeQuickEdit} /> : <PickerBody screen={screen} cardId={card.id} onClose={boardUi.closeQuickEdit} /> : null}
    </Popover>
  );
}
