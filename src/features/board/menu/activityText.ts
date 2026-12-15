import type { Activity } from '@/types';

const q = (text: string | undefined): string => `« ${text ?? ''} »`;

/** Phrase décrivant une entrée du journal, sans l'auteur (« a créé la carte « X » »). */
export function activityText(a: Pick<Activity, 'type' | 'data'>): string {
  const d = a.data;
  switch (a.type) {
    case 'board.create':
      return `a créé ce tableau`;
    case 'board.update':
      return d.field === 'title' ? `a renommé le tableau en ${q(d.to)}` : 'a modifié le tableau';
    case 'board.close':
      return 'a fermé ce tableau';
    case 'board.reopen':
      return 'a rouvert ce tableau';
    case 'board.copy':
      return `a créé ce tableau en copiant ${q(d.from)}`;
    case 'board.import':
      return 'a importé ce tableau';
    case 'list.create':
      return `a ajouté la liste ${q(d.list)}`;
    case 'list.rename':
      return `a renommé la liste ${q(d.from)} en ${q(d.to)}`;
    case 'list.move':
      return `a déplacé la liste ${q(d.list)} depuis le tableau ${q(d.from)}`;
    case 'list.archive':
      return `a archivé la liste ${q(d.list)}`;
    case 'list.restore':
      return `a restauré la liste ${q(d.list)}`;
    case 'list.delete':
      return `a supprimé la liste ${q(d.list)}`;
    case 'list.copy':
      return `a copié la liste ${q(d.list)}`;
    case 'card.create':
      return `a ajouté la carte ${q(d.card)} à ${q(d.list)}`;
    case 'card.rename':
      return `a renommé la carte ${q(d.from)} en ${q(d.to)}`;
    case 'card.describe':
      return `a modifié la description de ${q(d.card)}`;
    case 'card.move':
      return `a déplacé ${q(d.card)} de ${q(d.from)} vers ${q(d.to)}`;
    case 'card.copy':
      return d.from ? `a copié ${q(d.from)} dans ${q(d.list)}` : `a copié la carte ${q(d.card)}`;
    case 'card.archive':
      return `a archivé la carte ${q(d.card)}`;
    case 'card.restore':
      return `a restauré la carte ${q(d.card)}`;
    case 'card.delete':
      return `a supprimé la carte ${q(d.card)}`;
    case 'card.dates':
      return `a modifié les dates de ${q(d.card)}`;
    case 'card.complete':
      return `a terminé ${q(d.card)}`;
    case 'card.uncomplete':
      return `a rouvert ${q(d.card)}`;
    case 'card.member.add':
      return `a ajouté un membre à ${q(d.card)}`;
    case 'card.member.remove':
      return `a retiré un membre de ${q(d.card)}`;
    case 'card.attach':
      return `a joint ${q(d.name)} à ${q(d.card)}`;
    case 'card.detach':
      return `a retiré ${q(d.name)} de ${q(d.card)}`;
    case 'card.link':
      return `a lié ${q(d.card)} à ${q(d.other)}`;
    case 'card.unlink':
      return `a délié ${q(d.card)} de ${q(d.other)}`;
    case 'card.checklist.add':
      return `a ajouté une checklist à ${q(d.card)}`;
    case 'card.checklist.remove':
      return `a supprimé une checklist de ${q(d.card)}`;
    case 'card.checkitem.done':
      return `a coché ${q(d.item)} dans ${q(d.card)}`;
    case 'card.checkitem.undone':
      return `a décoché ${q(d.item)} dans ${q(d.card)}`;
    case 'card.comment':
      return `a commenté ${q(d.card)}`;
    case 'card.template':
      return `a modifié le statut de modèle de ${q(d.card)}`;
    default:
      return d.card ? `a modifié ${q(d.card)}` : 'a modifié le tableau';
  }
}
