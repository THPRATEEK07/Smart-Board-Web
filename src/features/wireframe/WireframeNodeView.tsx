import { Lock } from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import type { WireframeAnchor, WireframeNode } from '../../core/model';
import { cn } from '../../shared/utils/cn';
import { WIREFRAME_ANCHORS } from './wireframeGeometry';
import { WireframeNodeContent } from './WireframeNodeContent';

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface WireframeNodeViewProps {
  node: WireframeNode;
  selected: boolean;
  showSingleHandles: boolean;
  showConnectorPorts: boolean;
  isEditing: boolean;
  isConnectSource: boolean;
  scale: number;
  onStartDrag: (event: React.PointerEvent, node: WireframeNode) => void;
  onStartResize: (event: React.PointerEvent, node: WireframeNode, handle: ResizeHandle) => void;
  onStartConnect: (event: React.PointerEvent, node: WireframeNode, anchor: WireframeAnchor) => void;
  onFinishConnect: (node: WireframeNode, anchor: WireframeAnchor) => void;
  onRequestEdit: (nodeId: string) => void;
  onCommitEdit: (nodeId: string, nextText: string) => void;
  onCancelEdit: () => void;
}

const ANCHOR_POS: Record<WireframeAnchor, string> = {
  top: 'left-1/2 -top-2 -translate-x-1/2',
  right: '-right-2 top-1/2 -translate-y-1/2',
  bottom: 'left-1/2 -bottom-2 -translate-x-1/2',
  left: '-left-2 top-1/2 -translate-y-1/2',
};

const HANDLE_POS: { id: ResizeHandle; cls: string; cursor: string }[] = [
  { id: 'nw', cls: '-left-1.5 -top-1.5', cursor: 'nwse-resize' },
  { id: 'n', cls: 'left-1/2 -top-1.5 -translate-x-1/2', cursor: 'ns-resize' },
  { id: 'ne', cls: '-right-1.5 -top-1.5', cursor: 'nesw-resize' },
  { id: 'e', cls: '-right-1.5 top-1/2 -translate-y-1/2', cursor: 'ew-resize' },
  { id: 'se', cls: '-right-1.5 -bottom-1.5', cursor: 'nwse-resize' },
  { id: 's', cls: 'left-1/2 -bottom-1.5 -translate-x-1/2', cursor: 'ns-resize' },
  { id: 'sw', cls: '-left-1.5 -bottom-1.5', cursor: 'nesw-resize' },
  { id: 'w', cls: '-left-1.5 top-1/2 -translate-y-1/2', cursor: 'ew-resize' },
];

export const WireframeNodeView = memo(function WireframeNodeView({
  node,
  selected,
  showSingleHandles,
  showConnectorPorts,
  isEditing,
  isConnectSource,
  scale,
  onStartDrag,
  onStartResize,
  onStartConnect,
  onFinishConnect,
  onRequestEdit,
  onCommitEdit,
  onCancelEdit,
}: WireframeNodeViewProps) {
  const [draft, setDraft] = useState(node.text);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (isEditing) {
      setDraft(node.text);
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [isEditing, node.text]);

  if (node.hidden) return null;

  const invScale = Math.max(0.5, Math.min(2.2, 1 / Math.max(0.25, scale)));
  const canEditLabel = node.kind !== 'icon';

  return (
    <div
      data-testid={`wf-node-${node.id}`}
      data-node-id={node.id}
      data-node-kind={node.kind}
      onPointerDown={(e) => onStartDrag(e, node)}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (!node.locked && canEditLabel) onRequestEdit(node.id);
      }}
      className={cn(
        'group absolute select-none',
        node.locked ? 'cursor-not-allowed' : 'cursor-move',
        node.kind === 'frame' ? 'z-0' : selected ? 'z-20' : 'z-10',
      )}
      style={{
        left: node.x,
        top: node.y,
        width: node.width,
        height: node.height,
        outline:
          selected || isConnectSource
            ? `${Math.max(1.5, 2 * invScale)}px solid ${node.locked ? '#92400E' : '#1D5CD7'}`
            : undefined,
        outlineOffset: 1,
        borderRadius: node.borderRadius,
      }}
    >
      <WireframeNodeContent node={node} editing={isEditing} />

      {node.locked && selected ? (
        <div
          className="pointer-events-none absolute -top-6 right-0 flex items-center gap-1 rounded bg-amber-800 px-1.5 py-0.5 text-[11px] font-bold text-white"
          style={{ transform: `scale(${invScale})`, transformOrigin: 'bottom right' }}
        >
          <Lock className="h-3 w-3" aria-hidden="true" />
          <span>Locked</span>
        </div>
      ) : null}

      {isEditing ? (
        <textarea
          ref={inputRef}
          data-testid="wf-inline-editor"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onPointerDown={(e) => e.stopPropagation()}
          onBlur={() => onCommitEdit(node.id, draft)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              onCancelEdit();
            } else if (
              e.key === 'Enter' &&
              !e.shiftKey &&
              node.kind !== 'sticky' &&
              node.kind !== 'text-block'
            ) {
              e.preventDefault();
              onCommitEdit(node.id, draft);
            }
          }}
          className="absolute inset-0 z-30 resize-none rounded border-2 border-accent bg-white/95 p-1.5 text-sm text-ink shadow-md outline-none"
          style={{
            fontSize: Math.max(12, Math.min(28, node.fontSize)),
            textAlign: node.textAlign,
            top: node.kind === 'frame' ? -28 : 0,
            height: node.kind === 'frame' ? 26 : '100%',
            padding: node.kind === 'frame' ? '2px 6px' : undefined,
          }}
        />
      ) : null}

      {showSingleHandles && !node.locked && !isEditing
        ? HANDLE_POS.map((h) => (
            <button
              key={h.id}
              type="button"
              aria-label={`Resize ${h.id}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onStartResize(e, node, h.id);
              }}
              className={cn(
                'absolute z-30 h-3 w-3 rounded-sm border-2 border-accent bg-white shadow-xs',
                h.cls,
              )}
              style={{
                cursor: h.cursor,
                transform: `scale(${invScale})`,
              }}
            />
          ))
        : null}

      {WIREFRAME_ANCHORS.map((anchor) => (
        <button
          key={anchor}
          type="button"
          data-testid={`wf-port-${node.id}-${anchor}`}
          aria-label={`Connect from ${anchor}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartConnect(e, node, anchor);
          }}
          onPointerUp={(e) => {
            if (showConnectorPorts) {
              e.stopPropagation();
              onFinishConnect(node, anchor);
            }
          }}
          className={cn(
            'absolute z-30 h-3.5 w-3.5 cursor-crosshair rounded-full border-2 border-accent bg-white shadow-sm transition-opacity',
            ANCHOR_POS[anchor],
            showConnectorPorts || selected
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100',
          )}
          style={{
            transform: `scale(${invScale})`,
          }}
        />
      ))}
    </div>
  );
});
