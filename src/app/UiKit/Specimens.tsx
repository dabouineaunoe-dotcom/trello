import { AlignLeft, CheckSquare, Clock, Eye, Link2, MessageSquare, MoreHorizontal, Paperclip, Pencil, Plus } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import s from './specimen.module.css';
import { AvatarStack, Badge, IconButton, LabelChip, cx, type AvatarPerson, type LabelChipColor } from '@/ui';

export interface SpecimenCardProps {
  title: string;
  labels?: { color: LabelChipColor; name: string }[];
  /** Étiquettes en pastilles (repliées) plutôt qu'en libellés. */
  pills?: boolean;
  cover?: string;
  due?: { text: string; tone: 'neutral' | 'warning' | 'danger' | 'success' };
  badges?: ReactNode;
  people?: AvatarPerson[];
  done?: boolean;
  state?: 'hover' | 'focus' | 'dragging' | 'ghost';
}

/** Recto de carte de référence (statique). */
export function SpecimenCard({ title, labels, pills, cover, due, badges, people, done, state }: SpecimenCardProps) {
  const stateClass = state === 'hover' ? s.cardHover : state === 'focus' ? s.cardFocus : state === 'dragging' ? s.cardDragging : state === 'ghost' ? s.cardGhost : undefined;
  return (
    <div className={cx(s.card, done && s.cardDone, stateClass)}>
      {cover ? <div className={s.cardCover} style={{ background: cover }} /> : null}
      <div className={s.cardBody}>
        {labels?.length ? (
          <div className={s.cardLabels}>
            {labels.map((l) => (
              <LabelChip key={l.name} color={l.color} name={l.name} size="sm" variant={pills ? 'pill' : 'full'} />
            ))}
          </div>
        ) : null}
        <div className={s.cardTitle}>{title}</div>
        {due || badges || people?.length ? (
          <div className={s.cardMeta}>
            <div className={s.cardBadges}>
              {due ? (
                <Badge size="sm" tone={due.tone} variant={due.tone === 'neutral' ? 'plain' : 'soft'} icon={<Clock />}>
                  {due.text}
                </Badge>
              ) : null}
              {badges}
            </div>
            {people?.length ? <AvatarStack people={people} size="sm" max={3} /> : null}
          </div>
        ) : null}
      </div>
      <IconButton className={s.cardQuick} size="sm" label="Édition rapide" icon={<Pencil />} tooltip={false} tabIndex={-1} />
    </div>
  );
}

export interface SpecimenListProps {
  title: string;
  count?: number;
  accent?: string;
  state?: 'dropTarget' | 'dragging' | 'ghost';
  children?: ReactNode;
}

/** Liste de référence (statique). */
export function SpecimenList({ title, count, accent, state, children }: SpecimenListProps) {
  const stateClass = state === 'dropTarget' ? s.listDropTarget : state === 'dragging' ? s.listDragging : state === 'ghost' ? s.listGhost : undefined;
  return (
    <section className={cx(s.list, accent && s.listColored, stateClass)} style={accent ? ({ '--list-accent': accent } as CSSProperties) : undefined} data-surface="solid">
      <header className={s.listHeader}>
        <h3 className={s.listTitle}>{title}</h3>
        {count !== undefined ? <span className={s.listCount}>{count}</span> : null}
        <IconButton size="sm" label={`Actions de la liste ${title}`} icon={<MoreHorizontal />} tooltip={false} />
      </header>
      <div className={s.cards}>{children}</div>
      <footer className={s.listFooter}>
        <button type="button" className={s.addCard}>
          <Plus aria-hidden /> Ajouter une carte
        </button>
      </footer>
    </section>
  );
}

const PEOPLE: AvatarPerson[] = [
  { id: 'a', name: 'Camille Durand', color: '#d6497f' },
  { id: 'b', name: 'Noé Martin', color: '#1f8f6b' },
  { id: 'c', name: 'Inès Leroy', color: '#2f74d0' },
  { id: 'd', name: 'Sacha Petit', color: '#c7641a' },
];

/** Tableau de démonstration : listes, cartes et états de glisser-déposer. */
export function BoardSpecimen() {
  const plain = (icon: ReactNode, text?: string) => (
    <Badge size="sm" variant="plain" icon={icon}>
      {text}
    </Badge>
  );
  return (
    <div className={s.canvas} data-surface="glass">
      <SpecimenList title="À faire" count={3}>
        <SpecimenCard
          title="Cadrer la refonte de la page d’accueil"
          labels={[
            { color: 'purple', name: 'Design' },
            { color: 'sky', name: 'Web' },
          ]}
          due={{ text: '18 déc.', tone: 'neutral' }}
          badges={
            <>
              {plain(<AlignLeft />)}
              {plain(<MessageSquare />, '4')}
              {plain(<CheckSquare />, '2/5')}
            </>
          }
          people={PEOPLE.slice(0, 2)}
        />
        <SpecimenCard title="Lister les contenus à migrer" labels={[{ color: 'green', name: 'Contenu' }, { color: 'orange', name: 'Priorité' }]} pills state="hover" badges={plain(<Paperclip />, '2')} />
        <SpecimenCard title="Emplacement de dépôt" state="ghost" />
      </SpecimenList>

      <SpecimenList title="En cours" count={2} accent="var(--label-yellow-base)" state="dropTarget">
        <SpecimenCard
          cover="var(--board-gradient-dusk)"
          title="Maquettes mobiles du tunnel d’inscription"
          labels={[{ color: 'pink', name: 'Mobile' }]}
          due={{ text: 'Demain 10:00', tone: 'warning' }}
          badges={
            <>
              {plain(<Eye />)}
              {plain(<Link2 />, '1')}
            </>
          }
          people={PEOPLE}
        />
        <SpecimenCard title="Corriger le contraste des boutons secondaires" labels={[{ color: 'red', name: 'Correctif' }]} due={{ text: '12 déc.', tone: 'danger' }} state="focus" />
      </SpecimenList>

      <SpecimenList title="Terminé" count={1}>
        <SpecimenCard title="Choisir la typographie" done due={{ text: '9 déc.', tone: 'success' }} people={PEOPLE.slice(2, 3)} />
        <SpecimenCard title="Carte en cours de déplacement" labels={[{ color: 'blue', name: 'Tech' }]} state="dragging" />
      </SpecimenList>

      <button type="button" className={s.addList}>
        <Plus aria-hidden /> Ajouter une liste
      </button>
    </div>
  );
}
