import type { TextFontId } from './types';

export type WireframeAnchor = 'top' | 'right' | 'bottom' | 'left';
export type WireframeDevicePreset = 'phone' | 'tablet' | 'laptop' | 'custom';
export type WireframeConnectorStyle = 'orthogonal' | 'curved' | 'straight';

export type WireframeNodeKind =
  | 'frame'
  // Controls
  | 'button-primary'
  | 'button-secondary'
  | 'input'
  | 'search-bar'
  | 'textarea'
  | 'dropdown'
  | 'checkbox'
  | 'toggle'
  | 'radio'
  // Navigation & layout
  | 'navbar'
  | 'bottom-nav'
  | 'sidebar'
  | 'tabs'
  | 'card'
  | 'popup'
  // Content & data
  | 'table'
  | 'list'
  | 'icon'
  | 'image-placeholder'
  | 'heading'
  | 'text-block'
  | 'badge'
  // Charts
  | 'bar-chart'
  | 'line-chart'
  | 'pie-chart'
  // Flowchart & notes
  | 'flow-process'
  | 'flow-decision'
  | 'flow-terminal'
  | 'flow-database'
  | 'flow-io'
  | 'sticky';

export interface WireframeNode {
  id: string;
  kind: WireframeNodeKind;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  parentId?: string;
  groupId?: string;
  locked?: boolean;
  hidden?: boolean;
  text: string;
  /** Secondary body, subtitle, or newline-separated options/items/rows. */
  secondaryText?: string;
  checked?: boolean;
  iconName?: string;
  devicePreset?: WireframeDevicePreset;
  fillColor: string;
  textColor: string;
  borderColor: string;
  borderWidth: number;
  borderStyle: 'solid' | 'dashed';
  borderRadius: number;
  fontFamily: TextFontId;
  fontSize: number;
  fontWeight: 'normal' | 'bold';
  textAlign: 'left' | 'center' | 'right';
  padding: number;
  gap: number;
}

export interface WireframeConnector {
  id: string;
  fromId: string;
  fromAnchor: WireframeAnchor;
  toId: string;
  toAnchor: WireframeAnchor;
  color: string;
  strokeWidth: number;
  style: WireframeConnectorStyle;
  arrowEnd: boolean;
  label?: string;
}

export interface WireframeScene {
  nodes: WireframeNode[];
  connectors: WireframeConnector[];
  snapToGrid: boolean;
  gridSize: number;
}

export function createEmptyWireframeScene(): WireframeScene {
  return {
    nodes: [],
    connectors: [],
    snapToGrid: true,
    gridSize: 8,
  };
}
