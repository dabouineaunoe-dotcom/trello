import type { ClientRect, DroppableContainer, KeyboardCoordinateGetter } from '@dnd-kit/core';
import { describe, expect, it } from 'vitest';
import { boardKeyboardCoordinates } from './keyboard';

type Args = Parameters<KeyboardCoordinateGetter>[1];

const rect = (left: number, top: number, width = 256, height = 60): ClientRect => ({ left, top, width, height, right: left + width, bottom: top + height });

function container(id: string, containerId: string): DroppableContainer {
  const node = document.createElement('div');
  document.body.appendChild(node);
  return {
    id,
    key: id,
    disabled: false,
    node: { current: node },
    rect: { current: null },
    data: { current: { sortable: { containerId, index: 0, items: [] } } },
  };
}

function context(): Args {
  const entries = [container('active', 'A'), container('sameList', 'A'), container('otherList', 'B')];
  const map = new Map(entries.map((e) => [e.id, e]));
  const droppableContainers = Object.assign(map, { getEnabled: () => entries.filter((e) => !e.disabled), getNodeFor: (id: string) => map.get(id)?.node.current });
  const droppableRects = new Map<string | number, ClientRect>([
    ['active', rect(12, 20)],
    ['sameList', rect(12, 100)],
    ['otherList', rect(300, 20)],
  ]);
  return {
    active: 'active',
    currentCoordinates: { x: 10, y: 18 },
    // Aperçu incliné : boîte englobante un peu plus large et décalée à gauche.
    context: { active: { id: 'active' }, collisionRect: rect(8, 16, 264, 68), droppableRects, droppableContainers, over: { id: 'active' }, scrollableAncestors: [] },
  } as unknown as Args;
}

describe('déplacement de carte au clavier', () => {
  it('→ vise la liste voisine, pas la carte suivante de la même liste (aperçu incliné)', () => {
    const event = new KeyboardEvent('keydown', { code: 'ArrowRight' });
    const next = boardKeyboardCoordinates(event, context());
    expect(next?.x).toBe(300);
  });

  it('← sans liste à gauche : aucun déplacement', () => {
    const event = new KeyboardEvent('keydown', { code: 'ArrowLeft' });
    expect(boardKeyboardCoordinates(event, context())).toBeUndefined();
  });
});
