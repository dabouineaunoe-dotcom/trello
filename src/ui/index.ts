/**
 * Primitives d'interface de Flowboard. Tout s'importe d'ici :
 *   import { Button, Popover, usePopover } from '@/ui';
 * Guide d'usage : DESIGN.md. Démonstration : `npm run dev` puis `#ui-kit`.
 */
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from './Button/Button';
export { IconButton, type IconButtonProps } from './Button/IconButton';
export { Popover, type PopoverProps } from './Popover/Popover';
export type { Placement } from './Popover/position';
export { Menu, type MenuAction, type MenuItem, type MenuProps } from './Menu/Menu';
export { Modal, type ModalProps } from './Modal/Modal';
export { ConfirmDialog, type ConfirmDialogProps } from './Modal/ConfirmDialog';
export { Tooltip, type TooltipProps } from './Tooltip/Tooltip';
export { Avatar, AvatarStack, type AvatarPerson, type AvatarProps, type AvatarSize, type AvatarStackProps } from './Avatar/Avatar';
export { Field, type FieldProps } from './Field/Field';
export { Input, type InputProps } from './Field/Input';
export { Textarea, type TextareaProps } from './Field/Textarea';
export { Select, type SelectOption, type SelectProps } from './Field/Select';
export { Checkbox, Switch, type CheckboxProps, type SwitchProps } from './Checkbox/Checkbox';
export { InlineEdit, type InlineEditProps } from './InlineEdit/InlineEdit';
export { Toaster } from './Toast/Toaster';
export { toast, type ToastAction, type ToastItem, type ToastOptions, type ToastTone } from './Toast/toastStore';
export { DatePicker, type DatePickerProps } from './DatePicker/DatePicker';
export { ColorSwatch, type ColorSwatchProps } from './ColorSwatch/ColorSwatch';
export { Tabs, type TabItem, type TabsProps } from './Tabs/Tabs';
export { EmptyState, type EmptyStateProps } from './EmptyState/EmptyState';
export { Spinner, Skeleton, type SkeletonProps, type SpinnerProps } from './Spinner/Spinner';
export { Badge, Kbd, type BadgeProps, type BadgeTone, type KbdProps } from './Badge/Badge';
export { labelVars } from './LabelChip/labelVars';
export { LabelChip, type LabelChipColor, type LabelChipProps, type LabelChipShade } from './LabelChip/LabelChip';
export { Logo, type LogoProps } from './Logo/Logo';
export { cx } from './utils/cx';
export { usePopover, type PopoverControl } from './utils/usePopover';
export { BREAKPOINTS, useIsDesktop, useIsMobile, useMediaQuery } from './utils/useMediaQuery';
export { openLayerCount } from './utils/useLayer';
