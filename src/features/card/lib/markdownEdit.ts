/**
 * Mise en forme Markdown de la barre d'outils de l'éditeur (fonctions pures, testées).
 * Chaque commande reçoit le texte et la sélection, et renvoie le nouveau texte et la sélection.
 */

export type MarkdownCommand = 'bold' | 'italic' | 'strike' | 'code' | 'heading' | 'quote' | 'bullet' | 'numbered' | 'task' | 'link';

export interface EditState {
  value: string;
  start: number;
  end: number;
}

const WRAPS: Partial<Record<MarkdownCommand, [string, string, string]>> = {
  bold: ['**', '**', 'texte en gras'],
  italic: ['_', '_', 'texte en italique'],
  strike: ['~~', '~~', 'texte barré'],
  code: ['`', '`', 'code'],
};

const PREFIXES: Partial<Record<MarkdownCommand, (index: number) => string>> = {
  heading: () => '## ',
  quote: () => '> ',
  bullet: () => '- ',
  numbered: (i) => `${i + 1}. `,
  task: () => '- [ ] ',
};

function wrap(state: EditState, before: string, after: string, placeholder: string): EditState {
  const { value, start, end } = state;
  const selected = value.slice(start, end);
  // Déjà entouré : on retire la mise en forme (bascule).
  if (selected && value.slice(start - before.length, start) === before && value.slice(end, end + after.length) === after) {
    return {
      value: value.slice(0, start - before.length) + selected + value.slice(end + after.length),
      start: start - before.length,
      end: end - before.length,
    };
  }
  const inner = selected || placeholder;
  return {
    value: value.slice(0, start) + before + inner + after + value.slice(end),
    start: start + before.length,
    end: start + before.length + inner.length,
  };
}

function prefixLines(state: EditState, prefix: (index: number) => string): EditState {
  const { value, start, end } = state;
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const nextBreak = value.indexOf('\n', end);
  const lineEnd = nextBreak === -1 ? value.length : nextBreak;
  const lines = value.slice(lineStart, lineEnd).split('\n');
  const first = prefix(0);
  const already = lines.every((line, i) => line.startsWith(prefix(i)));
  const next = lines.map((line, i) => (already ? line.slice(prefix(i).length) : prefix(i) + line)).join('\n');
  const delta = next.length - (lineEnd - lineStart);
  const shift = already ? -first.length : first.length;
  return {
    value: value.slice(0, lineStart) + next + value.slice(lineEnd),
    start: Math.max(lineStart, start + shift),
    end: end + delta,
  };
}

function link(state: EditState): EditState {
  const { value, start, end } = state;
  const text = value.slice(start, end) || 'libellé';
  const inserted = `[${text}](https://)`;
  const urlStart = start + text.length + 3;
  return { value: value.slice(0, start) + inserted + value.slice(end), start: urlStart, end: urlStart + 'https://'.length };
}

export function applyMarkdown(state: EditState, command: MarkdownCommand): EditState {
  if (command === 'link') return link(state);
  const w = WRAPS[command];
  if (w) return wrap(state, w[0], w[1], w[2]);
  const p = PREFIXES[command];
  return p ? prefixLines(state, p) : state;
}

/** Raccourcis clavier de l'éditeur (Ctrl/⌘ + touche). */
export const MARKDOWN_SHORTCUTS: Record<string, MarkdownCommand> = { b: 'bold', i: 'italic', k: 'link', e: 'code' };
