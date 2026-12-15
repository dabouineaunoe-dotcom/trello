import { formatDue } from '@/lib/dates';
import type { Activity, MemberId } from '@/types';

/**
 * Phrase d'une entrée du journal, sans le nom de l'auteur (affiché à part) :
 * « a déplacé cette carte de « À faire » vers « En cours » ». Type inconnu : phrase neutre.
 */
export function activityText(a: Pick<Activity, 'type' | 'data' | 'actorId'>, nameOf: (id: MemberId) => string): string {
  const d = a.data;
  const q = (v: string | undefined): string => `« ${v ?? ''} »`;
  switch (a.type) {
    case 'card.create':
      return d.list ? `a ajouté cette carte à ${q(d.list)}` : 'a créé cette carte';
    case 'card.rename':
      return `a renommé cette carte (avant : ${q(d.from)})`;
    case 'card.describe':
      return 'a modifié la description';
    case 'card.move':
      return `a déplacé cette carte de ${q(d.from)} vers ${q(d.to)}`;
    case 'card.copy':
      return `a copié cette carte depuis ${q(d.from)}`;
    case 'card.archive':
      return 'a archivé cette carte';
    case 'card.restore':
      return 'a restauré cette carte';
    case 'card.dates':
      return d.due ? `a fixé l’échéance au ${formatDue(d.due)}` : d.start ? `a fixé le début au ${formatDue(d.start)}` : 'a retiré les dates';
    case 'card.complete':
      return 'a marqué cette carte comme terminée';
    case 'card.uncomplete':
      return 'a marqué cette carte comme non terminée';
    case 'card.member.add':
      return d.member === a.actorId ? 'a rejoint cette carte' : `a ajouté ${nameOf(d.member ?? '')} à cette carte`;
    case 'card.member.remove':
      return d.member === a.actorId ? 'a quitté cette carte' : `a retiré ${nameOf(d.member ?? '')} de cette carte`;
    case 'card.attach':
      return `a joint ${q(d.name)}`;
    case 'card.detach':
      return `a retiré la pièce jointe ${q(d.name)}`;
    case 'card.link':
      return `a lié cette carte à ${q(d.other)}`;
    case 'card.unlink':
      return `a délié cette carte de ${q(d.other)}`;
    case 'card.checklist.add':
      return `a ajouté la checklist ${q(d.checklist)}`;
    case 'card.checklist.remove':
      return `a supprimé la checklist ${q(d.checklist)}`;
    case 'card.checkitem.done':
      return `a coché ${q(d.item)}`;
    case 'card.checkitem.undone':
      return `a décoché ${q(d.item)}`;
    case 'card.comment':
      return 'a commenté cette carte';
    case 'card.template':
      return 'a fait de cette carte un modèle';
    default:
      return 'a modifié cette carte';
  }
}

/** Nom affichable d'une personne (non résolue : « Quelqu’un »). */
export function displayName(member: { name: string } | undefined): string {
  return member?.name || 'Quelqu’un';
}
