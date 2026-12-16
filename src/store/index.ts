/**
 * Point d'entrée du store (voir ARCHITECTURE.md § Store). Les composants importent d'ici :
 * `import { actions, useCard, useCan, can } from '@/store';`
 */
export { actions } from './actions';
export type * from './actions';
export { ATTACHMENT_MIME_TYPES } from './actions';
export * from './hooks';
export { searchPeople, useMembers } from './members';
export * from './selectors';
export * from './selectorsExtra';
export type { AppState, Data, LoadStatus, SyncState } from './state';
export { beginLoading, flushWrites, initStore, useStore } from './store';
export { startApp } from './bootstrap';
// v2 (SPEC §8 à §12) — voir ARCHITECTURE.md § 11
export * from './v2/hooksV2';
export * from './v2/selectorsV2';
export { rememberPeople } from './v2/peopleCache';
export { audienceOf } from './v2/notify';
