/** Actions v2 : automatisations (SPEC §10), GitHub (SPEC §11), préfixe de tableau. Droit `board.admin` sauf mention. */
import type { Ctx, Data } from '../state';
import { allow, allowCard, log, touchCard } from '../logic/helpers';
import { parseGithubRepo, parseGithubUrl } from '@/lib/github';
import { newId } from '@/lib/ids';
import { isBoardKey } from '@/lib/numbering';
import { normalizeAction, normalizeCondition, normalizeTrigger } from '@/lib/normalizeV2';
import type { Automation, AutomationAction, AutomationCondition, AutomationTrigger, GitHubLink, GitHubRules, ID } from '@/types';

// ---------------------------------------------------------------------------- automatisations

export interface AutomationInput {
  name: string;
  trigger: AutomationTrigger;
  conditions?: AutomationCondition[];
  actions: AutomationAction[];
  enabled?: boolean;
}
export type AutomationPatch = Partial<AutomationInput>;

/** Assainit déclencheur / conditions / actions (mêmes règles qu'à la lecture). */
function clean(input: AutomationPatch): AutomationPatch | null {
  const out: AutomationPatch = {};
  if (input.name !== undefined) out.name = input.name.trim().slice(0, 200);
  if (input.trigger !== undefined) {
    const trigger = normalizeTrigger(input.trigger);
    if (!trigger) return null;
    out.trigger = trigger;
  }
  if (input.conditions !== undefined) {
    const conditions = input.conditions.map(normalizeCondition);
    if (conditions.some((c) => c === null)) return null;
    out.conditions = (conditions as AutomationCondition[]).slice(0, 20);
  }
  if (input.actions !== undefined) {
    const actions = input.actions.map(normalizeAction);
    if (actions.length === 0 || actions.some((a) => a === null)) return null;
    out.actions = (actions as AutomationAction[]).slice(0, 20);
  }
  if (input.enabled !== undefined) out.enabled = input.enabled;
  return out;
}

/** Crée une règle ; renvoie son id, ou `null` (droits, règle invalide, sans action). */
export function createAutomation(d: Data, ctx: Ctx, boardId: ID, input: AutomationInput): ID | null {
  if (!allow(d, ctx, boardId, 'board.admin')) return null;
  const c = clean({ conditions: [], enabled: true, ...input });
  if (!c?.trigger || !c.actions) return null;
  const id = newId();
  const rule: Automation = {
    id,
    boardId,
    enabled: c.enabled ?? true,
    name: c.name ?? '',
    trigger: c.trigger,
    conditions: c.conditions ?? [],
    actions: c.actions,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    createdBy: ctx.me,
  };
  d.automations[id] = rule;
  log(d, ctx, boardId, 'automation.create', { rule: rule.name });
  return id;
}

export function updateAutomation(d: Data, ctx: Ctx, automationId: ID, patch: AutomationPatch): boolean {
  const rule = d.automations[automationId];
  if (!rule || !allow(d, ctx, rule.boardId, 'board.admin')) return false;
  const c = clean(patch);
  if (!c) return false;
  Object.assign(rule, c, { updatedAt: ctx.now });
  log(d, ctx, rule.boardId, 'automation.update', { rule: rule.name });
  return true;
}

export function setAutomationEnabled(d: Data, ctx: Ctx, automationId: ID, enabled: boolean): void {
  updateAutomation(d, ctx, automationId, { enabled });
}

export function deleteAutomation(d: Data, ctx: Ctx, automationId: ID): void {
  const rule = d.automations[automationId];
  if (!rule || !allow(d, ctx, rule.boardId, 'board.admin')) return;
  delete d.automations[automationId];
  log(d, ctx, rule.boardId, 'automation.delete', { rule: rule.name });
}

// ------------------------------------------------------------------------------------- GitHub

export type GithubLinkResult = { ok: true; url: string } | { ok: false; reason: 'invalid' | 'duplicate' | 'forbidden' };

/**
 * Lie une PR / issue / branche / commit à une carte en collant son URL (`https://github.com/…`).
 * L'état réel (titre, état, revues, CI) est rempli par la tâche planifiée.
 */
export function linkGithubUrl(d: Data, ctx: Ctx, cardId: ID, url: string): GithubLinkResult {
  const parsed = parseGithubUrl(url);
  if (!parsed) return { ok: false, reason: 'invalid' };
  if (!allowCard(d, ctx, cardId)) return { ok: false, reason: 'forbidden' };
  const card = d.cards[cardId];
  if (!card) return { ok: false, reason: 'forbidden' };
  const links = card.github?.links ?? [];
  if (links.some((l) => l.url === parsed.url)) return { ok: false, reason: 'duplicate' };
  const link: GitHubLink = {
    kind: parsed.kind,
    url: parsed.url,
    repo: parsed.repo,
    title: '',
    state: 'unknown',
    updatedAt: ctx.now,
    source: 'manual',
    ...(parsed.number !== undefined ? { number: parsed.number } : {}),
    ...(parsed.ref !== undefined ? { ref: parsed.ref } : {}),
  };
  card.github = { links: [...links, link].slice(-50) };
  touchCard(card, ctx);
  log(d, ctx, card.boardId, 'card.github.link', { card: card.title, url: parsed.url }, cardId);
  return { ok: true, url: parsed.url };
}

export function unlinkGithub(d: Data, ctx: Ctx, cardId: ID, url: string): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  const links = card?.github?.links ?? [];
  if (!card || !links.some((l) => l.url === url)) return;
  const rest = links.filter((l) => l.url !== url);
  if (rest.length) card.github = { links: rest };
  else delete card.github;
  touchCard(card, ctx);
  log(d, ctx, card.boardId, 'card.github.unlink', { card: card.title, url }, cardId);
}

export interface GithubConfigPatch {
  /** `owner/repo` ou URL de dépôt ; les saisies invalides sont ignorées. */
  repos?: string[];
  /** Remplace les règles (`null` sur un champ = retirer). */
  rules?: { [K in keyof GitHubRules]?: GitHubRules[K] | null };
}

/** Réglages GitHub du tableau (document `github/{boardId}`, créé au premier réglage). */
export function setGithubConfig(d: Data, ctx: Ctx, boardId: ID, patch: GithubConfigPatch): void {
  if (!allow(d, ctx, boardId, 'board.admin')) return;
  const current = d.github[boardId];
  const cfg = current ?? { id: boardId, boardId, repos: [], rules: {}, updatedAt: ctx.now };
  if (patch.repos !== undefined) {
    cfg.repos = [...new Set(patch.repos.map(parseGithubRepo).filter((r): r is string => r !== null))].slice(0, 20);
  }
  if (patch.rules !== undefined) {
    const rules: GitHubRules = { ...cfg.rules };
    for (const [k, v] of Object.entries(patch.rules) as [keyof GitHubRules, unknown][]) {
      if (v === null || v === undefined) delete rules[k];
      else if (k === 'prMergedComplete' && typeof v === 'boolean') rules.prMergedComplete = v;
      else if (k !== 'prMergedComplete' && typeof v === 'string' && d.lists[v]?.boardId === boardId) rules[k] = v;
    }
    cfg.rules = rules;
  }
  cfg.updatedAt = ctx.now;
  if (!current) d.github[boardId] = cfg;
  log(d, ctx, boardId, 'board.github', { repos: cfg.repos.join(', ') });
}

/** Change le préfixe des références (`K4L`) ; refusé s'il est invalide ou déjà pris. */
export function setBoardKey(d: Data, ctx: Ctx, boardId: ID, key: string): boolean {
  const next = key.trim().toUpperCase();
  if (!isBoardKey(next) || !allow(d, ctx, boardId, 'board.admin')) return false;
  const board = d.boards[boardId];
  if (!board) return false;
  if (Object.values(d.boards).some((b) => b.id !== boardId && b.key === next)) return false;
  board.key = next;
  board.updatedAt = ctx.now;
  return true;
}
