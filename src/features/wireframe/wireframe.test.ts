import { describe, expect, it } from 'vitest';
import {
  createDefaultProject,
  createEmptyWireframeScene,
  parseProjectDocument,
} from '../../core/model';
import { createWireframeNode, WIREFRAME_CATALOG } from './wireframeCatalog';
import {
  computeConnectorPath,
  computeSmartGuides,
  findContainingFrame,
  getAnchorPoint,
  snapValue,
} from './wireframeGeometry';

describe('Wireframe Stage 1 core model, catalog, snapping & connectors', () => {
  it('validates and preserves wireframe boardType and scene in backups while keeping legacy boards valid', () => {
    const legacy = createDefaultProject('Old lesson');
    delete legacy.project.boardType;
    expect(parseProjectDocument(legacy).ok).toBe(true);

    const wf = createDefaultProject('App design', 'wireframe');
    const slide = wf.slides[0];
    expect(slide).toBeDefined();
    if (!slide) return;
    const frame = createWireframeNode('frame', 0, 0, {
      width: 390,
      height: 844,
      devicePreset: 'phone',
      text: 'Login',
      name: 'Login',
    });
    const btn = createWireframeNode('button-primary', 40, 200, {
      parentId: frame.id,
      text: 'लॉग इन करें',
    });
    const note = createWireframeNode('sticky', 480, 120, { text: 'Check contrast' });
    slide.wireframe = {
      ...createEmptyWireframeScene(),
      nodes: [frame, btn, note],
      connectors: [
        {
          id: 'c1',
          fromId: btn.id,
          fromAnchor: 'right',
          toId: note.id,
          toAnchor: 'left',
          color: '#334155',
          strokeWidth: 2,
          style: 'orthogonal',
          arrowEnd: true,
          label: 'opens note',
        },
      ],
    };
    const parsed = parseProjectDocument(wf);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.project.boardType).toBe('wireframe');
    expect(parsed.data.slides[0]?.wireframe?.nodes).toHaveLength(3);
    expect(parsed.data.slides[0]?.wireframe?.connectors).toHaveLength(1);
  });

  it('includes all required Stage 1 component families in the searchable catalog', () => {
    const kinds = new Set(WIREFRAME_CATALOG.map((c) => c.kind));
    for (const required of [
      'frame',
      'button-primary',
      'input',
      'dropdown',
      'checkbox',
      'navbar',
      'bottom-nav',
      'sidebar',
      'card',
      'table',
      'list',
      'popup',
      'tabs',
      'icon',
      'image-placeholder',
      'text-block',
      'bar-chart',
      'line-chart',
      'pie-chart',
      'flow-process',
      'flow-decision',
      'sticky',
    ] as const) {
      expect(kinds.has(required)).toBe(true);
    }
  });

  it('snaps to grid, emits alignment guides & spacing measurements, and keeps connectors attached', () => {
    expect(snapValue(19, 8, true)).toBe(16);
    expect(snapValue(19, 8, false)).toBe(19);

    const a = { x: 100, y: 100, width: 120, height: 60 };
    const b = { x: 260, y: 102, width: 120, height: 60 };
    const smart = computeSmartGuides(b, [a], 6);
    expect(smart.snapDy).toBe(-2);
    expect(smart.guides.some((g) => g.axis === 'y' && g.pos === 100)).toBe(true);
    expect(smart.spacings.some((s) => s.axis === 'x' && s.distance === 40)).toBe(true);

    // Connector endpoints dynamically follow node positions
    const p1 = getAnchorPoint(a, 'right');
    const p2 = getAnchorPoint({ ...b, x: 420 }, 'left');
    expect(p1).toEqual({ x: 220, y: 130 });
    expect(p2).toEqual({ x: 420, y: 132 });
    const ortho = computeConnectorPath(p1, 'right', p2, 'left', 'orthogonal');
    expect(ortho.d.startsWith('M 220 130')).toBe(true);
    expect(ortho.d.endsWith('420 132')).toBe(true);
  });

  it('attaches nodes dropped inside a frame as children of the smallest containing frame', () => {
    const outer = createWireframeNode('frame', 0, 0, { width: 800, height: 600 });
    const inner = createWireframeNode('frame', 40, 40, { width: 390, height: 500 });
    const btn = createWireframeNode('button-primary', 80, 120);
    const host = findContainingFrame(btn, [outer, inner, btn], new Set([btn.id]));
    expect(host?.id).toBe(inner.id);
  });
});
