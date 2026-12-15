import { RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import s from './sections.module.css';
import { usePerms } from '../usePerms';
import { formatRelative } from '@/lib/dates';
import { foldText } from '@/lib/filters';
import { actions, useArchivedCards, useArchivedLists, useStore } from '@/store';
import type { Board, ID } from '@/types';
import { Button, ConfirmDialog, IconButton, Input, Tabs } from '@/ui';

type Kind = 'cards' | 'lists';

/** Éléments archivés : restaurer ou supprimer définitivement (confirmation) cartes et listes. */
export function ArchivedSection({ board }: { board: Board }) {
  const { editBoard, editCards } = usePerms(board.id);
  const cards = useArchivedCards(board.id);
  const lists = useArchivedLists(board.id);
  const listTitles = useStore((st) => st.lists);
  const [kind, setKind] = useState<Kind>('cards');
  const [query, setQuery] = useState('');
  const [doomed, setDoomed] = useState<{ kind: Kind; id: ID; title: string } | null>(null);
  const canEdit = kind === 'cards' ? editCards : editBoard;
  const q = foldText(query.trim());
  const items =
    kind === 'cards'
      ? cards.map((c) => ({ id: c.id, title: c.title, meta: `${listTitles[c.listId]?.title ?? 'Liste inconnue'} · ${formatRelative(c.updatedAt)}` }))
      : lists.map((l) => ({ id: l.id, title: l.title, meta: 'Liste' }));
  const visible = q ? items.filter((i) => foldText(i.title).includes(q)) : items;

  return (
    <div className={s.section}>
      <Tabs
        variant="segmented"
        fullWidth
        ariaLabel="Type d’élément archivé"
        value={kind}
        onChange={setKind}
        items={[
          { id: 'cards', label: 'Cartes', count: cards.length },
          { id: 'lists', label: 'Listes', count: lists.length },
        ]}
      />
      {items.length > 6 ? <Input aria-label="Rechercher dans les archives" placeholder="Rechercher…" value={query} onChange={(e) => setQuery(e.target.value)} /> : null}
      {visible.length === 0 ? (
        <p className={s.empty}>{q ? 'Aucun élément ne correspond.' : kind === 'cards' ? 'Aucune carte archivée.' : 'Aucune liste archivée.'}</p>
      ) : (
        <ul className={s.list} role="tabpanel" aria-label={kind === 'cards' ? 'Cartes archivées' : 'Listes archivées'}>
          {visible.map((item) => (
            <li key={item.id} className={s.item}>
              <span className={s.itemTitle}>
                {item.title}
                <br />
                <span className={s.itemMeta}>{item.meta}</span>
              </span>
              {canEdit ? (
                <>
                  <Button size="sm" variant="subtle" iconLeft={<RotateCcw />} onClick={() => (kind === 'cards' ? actions.restoreCard(item.id) : actions.restoreList(item.id))}>
                    Restaurer
                  </Button>
                  <IconButton size="sm" icon={<Trash2 />} label={`Supprimer définitivement ${item.title}`} onClick={() => setDoomed({ kind, id: item.id, title: item.title })} />
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={doomed !== null}
        tone="danger"
        title={doomed?.kind === 'lists' ? 'Supprimer cette liste ?' : 'Supprimer cette carte ?'}
        message={
          doomed?.kind === 'lists'
            ? `La liste « ${doomed.title} » et toutes ses cartes seront supprimées définitivement.`
            : `La carte « ${doomed?.title ?? ''} », ses commentaires et ses pièces jointes seront supprimés définitivement.`
        }
        confirmLabel="Supprimer définitivement"
        onCancel={() => setDoomed(null)}
        onConfirm={() => {
          if (doomed?.kind === 'cards') actions.deleteCard(doomed.id);
          else if (doomed) actions.deleteList(doomed.id);
          setDoomed(null);
        }}
      />
    </div>
  );
}
