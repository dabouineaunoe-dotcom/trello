import s from './sections.module.css';
import { BackgroundPicker } from '@/features/backgrounds';
import { actions } from '@/store';
import type { Board } from '@/types';

/** « Changer le fond » : dégradés, couleurs, fonds animés et photo (admin). */
export function BackgroundSection({ board }: { board: Board }) {
  return (
    <div className={s.section}>
      <BackgroundPicker value={board.background} onChange={(background) => actions.updateBoard(board.id, { background })} />
    </div>
  );
}
