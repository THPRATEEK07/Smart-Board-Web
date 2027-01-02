import { describe, expect, it } from 'vitest';
import {
  createDefaultProject,
  createEmptyWireframeScene,
  parseProjectDocument,
} from '../../core/model';
import { createWireframeNode } from './wireframeCatalog';
import { buildWireframeSvg, generateReactTailwindCode } from './wireframeExports';
import { buildStarterScreen } from './wireframeTemplates';

describe('Wireframe Stage 3: prototype links, SVG export & starter React + Tailwind handoff', () => {
  it('validates and preserves linkToFrameId in saved wireframe projects', () => {
    const login = buildStarterScreen('login', 0, 0);
    const dash = buildStarterScreen('dashboard', 500, 0);
    const dashFrame = dash[0];
    const signInBtn = login.find((n) => n.kind === 'button-primary');
    expect(dashFrame && signInBtn).toBeTruthy();
    if (dashFrame && signInBtn) {
      signInBtn.linkToFrameId = dashFrame.id;
    }

    const doc = createDefaultProject('Clickable app', 'wireframe');
    if (doc.slides[0]) {
      doc.slides[0].wireframe = {
        ...createEmptyWireframeScene(),
        nodes: [...login, ...dash],
      };
    }
    const parsed = parseProjectDocument(doc);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const savedBtn = parsed.data.slides[0]?.wireframe?.nodes.find(
      (n) => n.id === signInBtn?.id,
    );
    expect(savedBtn?.linkToFrameId).toBe(dashFrame?.id);
  });

  it('builds safe standalone SVG including Hindi text, XML escaping, and connectors', () => {
    const frame = createWireframeNode('frame', 0, 0, {
      width: 390,
      height: 844,
      text: 'Home <Main> & "Test"',
      name: 'Home',
    });
    const btn = createWireframeNode('button-primary', 40, 120, {
      parentId: frame.id,
      text: 'जारी रखें <now>',
    });
    const note = createWireframeNode('sticky', 480, 120, { text: 'Check & review' });
    const scene = {
      ...createEmptyWireframeScene(),
      nodes: [frame, btn, note],
      connectors: [
        {
          id: 'c1',
          fromId: btn.id,
          fromAnchor: 'right' as const,
          toId: note.id,
          toAnchor: 'left' as const,
          color: '#334155',
          strokeWidth: 2,
          style: 'orthogonal' as const,
          arrowEnd: true,
        },
      ],
    };

    const all = buildWireframeSvg(scene, null);
    expect(all.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(all.svg).toContain('जारी रखें &lt;now&gt;');
    expect(all.svg).toContain('Home &lt;Main&gt; &amp; &quot;Test&quot;');
    expect(all.svg).not.toContain('<now>');
    expect(all.svg).toContain('<path ');

    const single = buildWireframeSvg(scene, frame.id);
    expect(single.svg).toContain('जारी रखें &lt;now&gt;');
    expect(single.svg).not.toContain('Check &amp; review');
  });

  it('generates starter React + Tailwind code clearly labelled as a starting point', () => {
    const login = buildStarterScreen('login', 0, 0);
    const frame = login[0];
    expect(frame).toBeDefined();
    if (!frame) return;

    const code = generateReactTailwindCode(
      { ...createEmptyWireframeScene(), nodes: login },
      frame.id,
    );
    expect(code).toContain('STARTING POINT ONLY');
    expect(code).toContain('export function LoginScreenScreen()');
    expect(code).toContain('<button ');
    expect(code).toContain('<input ');
    expect(code).toContain('"Sign in"');
  });
});
