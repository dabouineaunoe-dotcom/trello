import { Globe2, Lock, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { BoardVisibility } from '@/types';

export const VISIBILITY: Record<BoardVisibility, { label: string; description: string; icon: LucideIcon }> = {
  private: { label: 'Privé', description: 'Seuls les membres du tableau le voient.', icon: Lock },
  workspace: { label: 'Espace de travail', description: 'Toutes les personnes de la page le voient ; seuls ses membres le modifient.', icon: Users },
  public: { label: 'Public', description: 'Visible de tous ; seuls ses membres le modifient.', icon: Globe2 },
};

export const VISIBILITY_ORDER: BoardVisibility[] = ['private', 'workspace', 'public'];
