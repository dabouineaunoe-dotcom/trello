import s from './sections.module.css';
import { BackgroundPicker } from '@/features/home/BackgroundPicker';
import { actions } from '@/store';
import type { Board } from '@/types';

/** « Changer le fond » : dégradés et couleurs (admin). */
export function BackgroundSection({ board }: { board: Board }) {
  return (
    <div className={s.section}>
      <BackgroundPicker value={board.background} onChange={(background) => actions.updateBoard(board.id, { background })} />
    </div>
  );
}
