import { describe, expect, it } from 'vitest';
import { filterMentionCandidates, insertMention, mentionQueryAt, parseMentions } from './mentions';

const people = [
  { id: 'alice', name: 'Alice Martin' },
  { id: 'al', name: 'Al' },
  { id: 'eloise', name: 'Éloïse' },
  { id: 'nobody', name: '' },
];

describe('mentions @nom', () => {
  it('reconnaît le nom le plus long, sans casse ni accents', () => {
    expect(parseMentions('Merci @alice martin et @Al !', people)).toEqual(['alice', 'al']);
    expect(parseMentions('cc @eloise, @Éloïse', people)).toEqual(['eloise']);
    expect(parseMentions('mail@alice martin', people)).toEqual([]);
    expect(parseMentions('@Alicette', people)).toEqual([]);
    expect(parseMentions('(@Al)', people)).toEqual(['al']);
  });

  it('autocomplétion', () => {
    const text = 'Voir avec @ali';
    const q = mentionQueryAt(text, text.length);
    expect(q).toEqual({ query: 'ali', start: 10 });
    expect(filterMentionCandidates(people, 'ali').map((c) => c.id)).toEqual(['alice']);
    expect(filterMentionCandidates(people, 'mar').map((c) => c.id)).toEqual(['alice']);
    expect(filterMentionCandidates(people, '').length).toBe(3);
    expect(insertMention(text, q!, text.length, 'Alice Martin')).toEqual({ text: 'Voir avec @Alice Martin ', caret: 24 });
    expect(mentionQueryAt('a@b', 3)).toBeNull();
    expect(mentionQueryAt('@a\nb', 4)).toBeNull();
  });
});
