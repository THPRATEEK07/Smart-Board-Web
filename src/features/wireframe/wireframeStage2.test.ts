import { describe, expect, it } from 'vitest';
import {
  createDefaultProject,
  createEmptyWireframeScene,
  parseProjectDocument,
} from '../../core/model';
import { createWireframeNode } from './wireframeCatalog';
import {
  adaptFrameToSize,
  alignNodes,
  applyFrameAutoLayout,
  buildRepeatNodes,
  distributeNodes,
  extractNodeStyle,
  findAndReplaceInNodes,
  matchNodeSizes,
  syncComponentCopies,
  tidyUpNodes,
} from './wireframeLayoutOps';
import { buildStarterScreen, STARTER_SCREENS } from './wireframeTemplates';

describe('Wireframe Stage 2: starter screens, repeat, align/tidy, components, styles & auto layout', () => {
  it('builds valid editable starter screens for all 7 required screen types', () => {
    expect(STARTER_SCREENS.map((s) => s.id)).toEqual([
      'login',
      'signup',
      'dashboard',
      'list',
      'form',
      'settings',
      'checkout',
    ]);

    for (const sc of STARTER_SCREENS) {
      const nodes = buildStarterScreen(sc.id, 0, 0);
      const frame = nodes[0];
      expect(frame?.kind).toBe('frame');
      expect(nodes.length).toBeGreaterThanOrEqual(7);
      // Every child references the generated frame ID
      for (const child of nodes.slice(1)) {
        expect(child.parentId).toBe(frame?.id);
      }

      const doc = createDefaultProject(sc.label, 'wireframe');
      if (doc.slides[0]) {
        doc.slides[0].wireframe = { ...createEmptyWireframeScene(), nodes };
      }
      expect(parseProjectDocument(doc).ok).toBe(true);
    }
  });

  it('repeats a node in a grid with editable sample labels', () => {
    const src = createWireframeNode('card', 40, 60, { width: 180, height: 100, text: 'Card 1' });
    const copies = buildRepeatNodes(src, 3, 2, 20, 16, 'Alpha\nBeta\nGamma\nDelta\nEpsilon\nZeta');
    expect(copies).toHaveLength(5);
    expect(copies[0]?.x).toBe(240);
    expect(copies[0]?.y).toBe(60);
    expect(copies[0]?.text).toBe('Beta');
    expect(copies[4]?.x).toBe(440);
    expect(copies[4]?.y).toBe(176);
    expect(copies[4]?.text).toBe('Zeta');
  });

  it('aligns, spaces evenly, matches sizes, and tidies up multi-selected nodes', () => {
    const a = createWireframeNode('button-primary', 100, 120, { width: 100, height: 40 });
    const b = createWireframeNode('button-primary', 210, 150, { width: 140, height: 50 });
    const c = createWireframeNode('button-primary', 420, 100, { width: 120, height: 40 });
    const ids = new Set([a.id, b.id, c.id]);

    const alignedLeft = alignNodes([a, b, c], ids, 'left');
    expect(alignedLeft.map((n) => n.x)).toEqual([100, 100, 100]);

    const spaced = distributeNodes([a, b, c], ids, 'horizontal');
    const gap1 = (spaced[1]?.x ?? 0) - ((spaced[0]?.x ?? 0) + (spaced[0]?.width ?? 0));
    const gap2 = (spaced[2]?.x ?? 0) - ((spaced[1]?.x ?? 0) + (spaced[1]?.width ?? 0));
    expect(Math.abs(gap1 - gap2)).toBeLessThanOrEqual(1);

    const matched = matchNodeSizes([a, b, c], ids, 'both');
    expect(matched.every((n) => n.width === 140 && n.height === 50)).toBe(true);

    const tidied = tidyUpNodes([a, b, c], ids, 20);
    const ordered = [...tidied].sort((n1, n2) => n1.x - n2.x);
    expect(ordered[0]?.y).toBe(ordered[1]?.y);
    expect(ordered[1]?.x).toBe((ordered[0]?.x ?? 0) + 140 + 20);
    expect(ordered[2]?.x).toBe((ordered[1]?.x ?? 0) + 140 + 20);
  });

  it('syncs linked reusable component copies while keeping each copy position intact', () => {
    const compId = 'comp-cta';
    const master = createWireframeNode('button-primary', 50, 50, {
      componentId: compId,
      text: 'Buy now',
      fillColor: '#16A34A',
    });
    const copy = createWireframeNode('button-primary', 400, 220, {
      componentId: compId,
      parentId: 'frame-2',
      text: 'Old label',
      fillColor: '#1D5CD7',
    });
    const unrelated = createWireframeNode('button-primary', 700, 220, {
      text: 'Keep me',
    });

    const synced = syncComponentCopies([master, copy, unrelated], compId, master);
    expect(synced[1]?.text).toBe('Buy now');
    expect(synced[1]?.fillColor).toBe('#16A34A');
    expect(synced[1]?.x).toBe(400);
    expect(synced[1]?.y).toBe(220);
    expect(synced[1]?.parentId).toBe('frame-2');
    expect(synced[2]?.text).toBe('Keep me');
  });

  it('supports find/replace, copy style, auto layout reflow, and adapt screen to device size', () => {
    const n1 = createWireframeNode('button-primary', 10, 20, { text: 'Submit order', fillColor: '#16A34A' });
    const n2 = createWireframeNode('heading', 10, 80, { text: 'Order summary' });

    const replaced = findAndReplaceInNodes([n1, n2], 'order', 'booking', false);
    expect(replaced.count).toBe(2);
    expect(replaced.nodes[0]?.text).toBe('Submit booking');
    expect(replaced.nodes[1]?.text).toBe('booking summary');

    const style = extractNodeStyle(n1);
    expect(style.fillColor).toBe('#16A34A');
    expect('x' in style).toBe(false);
    expect('text' in style).toBe(false);

    const frame = createWireframeNode('frame', 0, 0, {
      width: 390,
      height: 844,
      devicePreset: 'phone',
    });
    const c1 = createWireframeNode('input', 20, 40, { parentId: frame.id, width: 200, height: 60 });
    const c2 = createWireframeNode('button-primary', 20, 200, { parentId: frame.id, width: 160, height: 48 });

    const laidOut = applyFrameAutoLayout([frame, c1, c2], frame.id, {
      enabled: true,
      direction: 'vertical',
      padding: 24,
      gap: 16,
      align: 'stretch',
    });
    expect(laidOut[1]?.width).toBe(390 - 48);
    expect(laidOut[2]?.y).toBe((laidOut[1]?.y ?? 0) + 60 + 16);

    const adapted = adaptFrameToSize(laidOut, frame.id, 1280, 800, 'laptop');
    expect(adapted[0]?.width).toBe(1280);
    expect(adapted[0]?.devicePreset).toBe('laptop');
    expect((adapted[1]?.width ?? 0)).toBeGreaterThan(laidOut[1]?.width ?? 0);
  });
});
