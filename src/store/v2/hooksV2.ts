/** Hooks v2 (SPEC §8 à §11) : lecture mémoïsée, références stables. */
import { useMemo } from 'react';
import { selectBoard, selectBoardCards, selectBoardLists } from '../selectors';
import { selectBoardActivity } from '../selectorsExtra';
import { useStore } from '../store';
import { useMembers } from '../members';
import {
  selectBoardAutomations,
  selectCardNotifications,
  selectCardRef,
  selectEmailSubscription,
  selectGithubConfig,
  selectIsWatchingBoard,
  selectIsWatchingList,
  selectMyCardRows,
  selectNotificationGroups,
  selectNotifications,
  selectUnreadCount,
  selectWatchSource,
  selectWorkspaceRows,
  type NotificationGroup,
} from './selectorsV2';
import { buildDashboard, buildTimeline, type DashboardData, type TimelineData, type TimelineGroupBy } from '@/lib/insights';
import type { MentionCandidate } from '@/lib/mentions';
import { filterRows, groupMyCards, groupRows, type DueBucket, type RowGroup, type WorkspaceFilter, type WorkspaceGroupBy, type WorkspaceRow } from '@/lib/workspace';
import type { AppNotification, Automation, EmailSubscription, GitHubBoardConfig, ID } from '@/types';

/** « Maintenant » à la minute près : les regroupements par échéance ne sont recalculés qu'au besoin. */
function useToday(): Date {
  const minute = Math.floor(Date.now() / 60_000);
  return useMemo(() => new Date(minute * 60_000), [minute]);
}

// ---------------------------------------------------------------------------- notifications
export const useNotifications = (): readonly AppNotification[] => useStore(selectNotifications);
export const useUnreadCount = (): number => useStore(selectUnreadCount);
export const useCardNotifications = (cardId: ID): readonly AppNotification[] => useStore((s) => selectCardNotifications(s, cardId));
export const useNotificationGroups = (unreadOnly = false): readonly NotificationGroup[] => useStore((s) => selectNotificationGroups(s, unreadOnly));
export const useEmailSubscription = (): EmailSubscription | undefined => useStore(selectEmailSubscription);

// ------------------------------------------------------------------------------------- suivi
export const useWatchingList = (listId: ID): boolean => useStore((s) => selectIsWatchingList(s, listId));
export const useWatchingBoard = (boardId: ID): boolean => useStore((s) => selectIsWatchingBoard(s, boardId));
/** `'card' | 'list' | 'board' | null` : par quoi la carte est suivie. */
export const useWatchSource = (cardId: ID): 'card' | 'list' | 'board' | null => useStore((s) => selectWatchSource(s, cardId));

// ---------------------------------------------------------------------- automatisations, GitHub
export const useBoardAutomations = (boardId: ID): readonly Automation[] => useStore((s) => selectBoardAutomations(s, boardId));
export const useGithubConfig = (boardId: ID | undefined): GitHubBoardConfig | undefined => useStore((s) => selectGithubConfig(s, boardId));
/** Référence `KEY-12` d'une carte, `undefined` si inconnue. */
export const useCardRef = (cardId: ID | undefined): string | undefined => useStore((s) => selectCardRef(s, cardId));

// ------------------------------------------------------------------------------- mentions
/** Membres du tableau avec leur nom (pour l'autocomplétion `@`, voir `lib/mentions`). */
export function useMentionCandidates(boardId: ID): MentionCandidate[] {
  const board = useStore((s) => selectBoard(s, boardId));
  const people = useMembers(board?.memberIds ?? []);
  return useMemo(() => Object.values(people).filter((p) => p.name).map((p) => ({ id: p.id, name: p.name })), [people]);
}

// ------------------------------------------------------------------------ espace de travail
export const useWorkspaceRows = (): readonly WorkspaceRow[] => useStore(selectWorkspaceRows);

/** Lignes filtrées et regroupées de l'Espace de travail (Table / Calendrier multi-tableaux). */
export function useWorkspace(filter: WorkspaceFilter, groupBy: WorkspaceGroupBy = 'none'): { rows: WorkspaceRow[]; groups: RowGroup[] } {
  const rows = useStore(selectWorkspaceRows);
  const me = useStore((s) => s.me.id);
  const today = useToday();
  return useMemo(() => {
    const filtered = filterRows(rows, filter, me, today);
    return { rows: filtered, groups: groupRows(filtered, groupBy, today) };
  }, [rows, filter, me, groupBy, today]);
}

/** Page « Mes cartes » : groupes en retard / aujourd'hui / cette semaine / plus tard / sans date. */
export function useMyCardGroups(options: { includeComplete?: boolean } = {}): { bucket: DueBucket; label: string; rows: WorkspaceRow[] }[] {
  const rows = useStore(selectMyCardRows);
  const today = useToday();
  const includeComplete = options.includeComplete ?? false;
  return useMemo(() => groupMyCards(rows, today, { includeComplete }), [rows, today, includeComplete]);
}

// ------------------------------------------------------------------ chronologie, tableau de bord
/** Chronologie d'un tableau (cartes non archivées des listes visibles). `null` si tableau invisible. */
export function useTimeline(boardId: ID, groupBy: TimelineGroupBy = 'list'): TimelineData | null {
  const board = useStore((s) => selectBoard(s, boardId));
  const lists = useStore((s) => selectBoardLists(s, boardId));
  const cards = useStore((s) => selectBoardCards(s, boardId));
  return useMemo(() => (board ? buildTimeline(cards, board, lists, groupBy) : null), [board, lists, cards, groupBy]);
}

/** Agrégats du tableau de bord d'un tableau. `null` si tableau invisible. */
export function useDashboard(boardId: ID, weeks = 8): DashboardData | null {
  const board = useStore((s) => selectBoard(s, boardId));
  const lists = useStore((s) => selectBoardLists(s, boardId));
  const cards = useStore((s) => selectBoardCards(s, boardId));
  const activity = useStore((s) => selectBoardActivity(s, boardId));
  const today = useToday();
  return useMemo(() => (board ? buildDashboard(cards, board, lists, activity, today, weeks) : null), [board, lists, cards, activity, today, weeks]);
}

