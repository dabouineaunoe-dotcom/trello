import { describe, expect, it } from 'vitest';
import { activityText } from './activityText';
import { resolveItemDrop } from './checklistDrop';
import { attachErrorMessage, checkFile, formatBytes, hostOf } from './files';
import { applyMarkdown } from './markdownEdit';
import type { Checklist } from '@/types';

describe('applyMarkdown', () => {
  it('entoure la sélection et sait retirer la mise en forme', () => {
    const bold = applyMarkdown({ value: 'un mot ici', start: 3, end: 6 }, 'bold');
    expect(bold).toEqual({ value: 'un **mot** ici', start: 5, end: 8 });
    expect(applyMarkdown(bold, 'bold')).toEqual({ value: 'un mot ici', start: 3, end: 6 });
  });

  it('insère un texte d’exemple sélectionné quand rien n’est sélectionné', () => {
    const r = applyMarkdown({ value: '', start: 0, end: 0 }, 'italic');
    expect(r.value).toBe('_texte en italique_');
    expect(r.value.slice(r.start, r.end)).toBe('texte en italique');
  });

  it('préfixe chaque ligne sélectionnée (listes numérotées) et bascule', () => {
    const value = 'a\nb\nc';
    const r = applyMarkdown({ value, start: 0, end: value.length }, 'numbered');
    expect(r.value).toBe('1. a\n2. b\n3. c');
    expect(applyMarkdown({ value: r.value, start: 0, end: r.value.length }, 'numbered').value).toBe(value);
    expect(applyMarkdown({ value: 'x', start: 1, end: 1 }, 'task').value).toBe('- [ ] x');
  });

  it('crée un lien en sélectionnant l’adresse', () => {
    const r = applyMarkdown({ value: 'voir doc', start: 5, end: 8 }, 'link');
    expect(r.value).toBe('voir [doc](https://)');
    expect(r.value.slice(r.start, r.end)).toBe('https://');
  });
});

describe('resolveItemDrop', () => {
  const lists: Checklist[] = [
    { id: 'A', title: 'A', hideCompleted: false, items: [{ id: 'a1', text: '', done: false }, { id: 'a2', text: '', done: false }] },
    { id: 'B', title: 'B', hideCompleted: false, items: [{ id: 'b1', text: '', done: false }] },
  ];
  it('prend la place de l’item survolé, dans la même liste ou une autre', () => {
    expect(resolveItemDrop(lists, 'a1', 'a2')).toEqual({ checklistId: 'A', index: 1 });
    expect(resolveItemDrop(lists, 'a2', 'b1')).toEqual({ checklistId: 'B', index: 0 });
  });
  it('dépôt sur une checklist = en fin de liste ; rien sur soi-même', () => {
    expect(resolveItemDrop(lists, 'a1', 'checklist:B')).toEqual({ checklistId: 'B', index: 1 });
    expect(resolveItemDrop(lists, 'a1', 'checklist:A')).toBeNull();
    expect(resolveItemDrop(lists, 'a1', 'a1')).toBeNull();
    expect(resolveItemDrop(lists, 'a1', null)).toBeNull();
  });
});

describe('fichiers et pièces jointes', () => {
  it('formate les tailles en français', () => {
    expect(formatBytes(512)).toBe('512 o');
    expect(formatBytes(150_000)).toBe('146 Ko');
    expect(formatBytes(1_572_864)).toBe('1,5 Mo');
  });
  it('refuse les types et tailles non admis', () => {
    expect(checkFile({ type: 'image/png', size: 1000 }, 300_000)).toBeNull();
    expect(checkFile({ type: 'text/html', size: 10 }, 300_000)).toMatch(/images/);
    expect(checkFile({ type: 'application/pdf', size: 400_000 }, 300_000)).toMatch(/limite/);
  });
  it('traduit les refus et extrait l’hôte', () => {
    expect(attachErrorMessage({ ok: true, id: 'x' })).toBeNull();
    expect(attachErrorMessage({ ok: false, reason: 'bad_url' })).toMatch(/https/);
    expect(attachErrorMessage(undefined)).toMatch(/lecture seule/);
    expect(hostOf('https://www.exemple.fr/a')).toBe('exemple.fr');
    expect(hostOf('pas une url')).toBe('');
  });
});

describe('activityText', () => {
  const name = (id: string) => (id === 'b' ? 'Bob' : 'Quelqu’un');
  it('décrit les entrées connues et inconnues', () => {
    expect(activityText({ type: 'card.move', actorId: 'a', data: { from: 'À faire', to: 'Fait' } }, name)).toBe('a déplacé cette carte de « À faire » vers « Fait »');
    expect(activityText({ type: 'card.member.add', actorId: 'a', data: { member: 'b' } }, name)).toBe('a ajouté Bob à cette carte');
    expect(activityText({ type: 'card.member.add', actorId: 'b', data: { member: 'b' } }, name)).toBe('a rejoint cette carte');
    expect(activityText({ type: 'inconnu', actorId: 'a', data: {} }, name)).toBe('a modifié cette carte');
  });
});
