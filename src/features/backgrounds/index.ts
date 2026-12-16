/**
 * Fonds de tableau animés et photo (SPEC §12). Guide : DESIGN.md § « Fonds animés ».
 *   import { BackgroundPicker, BoardBackdrop, BackgroundMotionSetting } from '@/features/backgrounds';
 */
export { AnimatedScene, type AnimatedSceneProps } from './AnimatedScene';
export { BackgroundMotionSetting, type BackgroundMotionSettingProps } from './BackgroundMotionSetting';
export { BackgroundPicker, type BackgroundPickerProps, type BackgroundTab } from './BackgroundPicker';
export { BoardBackdrop, type BoardBackdropProps } from './BoardBackdrop';
export { MOTION_OPTIONS, motionPlan, resolveSceneMotion, useSceneMotion, type MotionOption, type MotionPlan, type SceneMotion } from './motion';
export {
  ANIMATED_BACKGROUNDS,
  DEFAULT_ANIMATED_ID,
  animatedName,
  animatedStillCss,
  getAnimatedBackground,
  isKnownAnimatedId,
  needsBackdrop,
  stillBackgroundCss,
  type AnimatedBackgroundDef,
} from './registry';
