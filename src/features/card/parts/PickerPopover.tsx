import type { ReactNode } from 'react';
import { Popover, usePopover, type PopoverControl } from '@/ui';

export type CardPicker = (props: { cardId: string; onClose: () => void }) => ReactNode;

interface PickerPopoverProps {
  cardId: string;
  /** Titre du popover (nom accessible). */
  title: string;
  picker: CardPicker;
  width?: number;
  /** Rend le déclencheur à partir des props à étaler (`ref`, `onClick`, ARIA). */
  children: (pop: PopoverControl<HTMLButtonElement>) => ReactNode;
}

/** Un déclencheur + son sélecteur dans un `Popover` (feuille basse sur mobile). */
export function PickerPopover({ cardId, title, picker: Picker, width, children }: PickerPopoverProps) {
  const pop = usePopover();
  return (
    <>
      {children(pop)}
      <Popover open={pop.open} onClose={pop.close} anchorRef={pop.anchorRef} title={title} {...(width ? { width } : {})}>
        <Picker cardId={cardId} onClose={pop.close} />
      </Popover>
    </>
  );
}
