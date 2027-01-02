import type { WireframeDevicePreset, WireframeNode } from '../../core/model';
import { createWireframeNode } from './wireframeCatalog';

export type StarterScreenId =
  | 'login'
  | 'signup'
  | 'dashboard'
  | 'list'
  | 'form'
  | 'settings'
  | 'checkout';

export interface StarterScreenMeta {
  id: StarterScreenId;
  label: string;
  description: string;
  defaultDevice: Exclude<WireframeDevicePreset, 'custom'>;
}

export const STARTER_SCREENS: readonly StarterScreenMeta[] = [
  { id: 'login', label: 'Login', description: 'Email, password & sign in', defaultDevice: 'phone' },
  { id: 'signup', label: 'Sign up', description: 'Create account form', defaultDevice: 'phone' },
  { id: 'dashboard', label: 'Dashboard', description: 'Sidebar, stats & charts', defaultDevice: 'laptop' },
  { id: 'list', label: 'List', description: 'Searchable items list', defaultDevice: 'phone' },
  { id: 'form', label: 'Form', description: 'Inputs, dropdown & save', defaultDevice: 'phone' },
  { id: 'settings', label: 'Settings', description: 'Toggles & preferences', defaultDevice: 'phone' },
  { id: 'checkout', label: 'Checkout', description: 'Order summary & pay', defaultDevice: 'phone' },
];

function makeFrame(
  label: string,
  x: number,
  y: number,
  width: number,
  height: number,
  preset: Exclude<WireframeDevicePreset, 'custom'>,
): WireframeNode {
  return createWireframeNode('frame', x, y, {
    width,
    height,
    devicePreset: preset,
    text: label,
    name: label,
    borderRadius: preset === 'phone' ? 28 : preset === 'tablet' ? 20 : 12,
  });
}

function child(
  frame: WireframeNode,
  kind: WireframeNode['kind'],
  dx: number,
  dy: number,
  overrides: Partial<WireframeNode>,
): WireframeNode {
  return createWireframeNode(kind, frame.x + dx, frame.y + dy, {
    ...overrides,
    parentId: frame.id,
  });
}

export function buildStarterScreen(
  id: StarterScreenId,
  originX: number,
  originY: number,
): WireframeNode[] {
  if (id === 'login') {
    const f = makeFrame('Login screen', originX, originY, 390, 844, 'phone');
    return [
      f,
      child(f, 'icon', 167, 88, { width: 56, height: 56, iconName: 'lock' }),
      child(f, 'heading', 32, 168, { width: 326, height: 48, text: 'Welcome back', textAlign: 'center' }),
      child(f, 'text-block', 32, 220, { width: 326, height: 44, text: 'Sign in to continue to your account.', textAlign: 'center' }),
      child(f, 'input', 32, 292, { width: 326, height: 68, text: 'Email address', secondaryText: 'you@example.com' }),
      child(f, 'input', 32, 378, { width: 326, height: 68, text: 'Password', secondaryText: '••••••••' }),
      child(f, 'checkbox', 32, 460, { width: 200, height: 34, text: 'Remember me', checked: true }),
      child(f, 'button-primary', 32, 520, { width: 326, height: 48, text: 'Sign in' }),
      child(f, 'button-secondary', 32, 584, { width: 326, height: 44, text: 'Create new account' }),
    ];
  }

  if (id === 'signup') {
    const f = makeFrame('Sign up screen', originX, originY, 390, 844, 'phone');
    return [
      f,
      child(f, 'navbar', 0, 20, { width: 390, height: 52, text: 'Create account', secondaryText: '' }),
      child(f, 'heading', 32, 98, { width: 326, height: 46, text: 'Get started' }),
      child(f, 'input', 32, 162, { width: 326, height: 68, text: 'Full name', secondaryText: 'Asha Sharma' }),
      child(f, 'input', 32, 246, { width: 326, height: 68, text: 'Email address', secondaryText: 'asha@example.com' }),
      child(f, 'input', 32, 330, { width: 326, height: 68, text: 'Password', secondaryText: 'At least 8 characters' }),
      child(f, 'dropdown', 32, 418, { width: 326, height: 48, text: 'Select your role', secondaryText: 'Developer\nDesigner\nProduct Manager' }),
      child(f, 'checkbox', 32, 486, { width: 326, height: 36, text: 'I agree to the terms of use', checked: false }),
      child(f, 'button-primary', 32, 548, { width: 326, height: 48, text: 'Create account' }),
      child(f, 'text-block', 32, 616, { width: 326, height: 36, text: 'Already have an account? Sign in', textAlign: 'center' }),
    ];
  }

  if (id === 'dashboard') {
    const f = makeFrame('Dashboard', originX, originY, 1280, 800, 'laptop');
    return [
      f,
      child(f, 'navbar', 0, 24, { width: 1280, height: 56, text: 'Acme App', secondaryText: 'Overview | Reports | Team' }),
      child(f, 'sidebar', 0, 80, { width: 224, height: 720, text: 'Menu', secondaryText: 'Dashboard\nProjects\nCustomers\nReports\nSettings' }),
      child(f, 'heading', 256, 108, { width: 420, height: 46, text: 'Overview' }),
      child(f, 'search-bar', 928, 108, { width: 320, height: 44, text: 'Search reports…' }),
      child(f, 'card', 256, 176, { width: 312, height: 128, text: 'Active users', secondaryText: '12,480  (+14% this month)' }),
      child(f, 'card', 596, 176, { width: 312, height: 128, text: 'Revenue', secondaryText: '$48,200  (+9% this month)' }),
      child(f, 'card', 936, 176, { width: 312, height: 128, text: 'Open tickets', secondaryText: '18 waiting for review' }),
      child(f, 'bar-chart', 256, 328, { width: 492, height: 220, text: 'Monthly sign-ups', secondaryText: '28, 42, 39, 64, 58, 76' }),
      child(f, 'line-chart', 772, 328, { width: 476, height: 220, text: 'Retention trend', secondaryText: '60, 64, 68, 71, 75, 82' }),
      child(f, 'table', 256, 572, {
        width: 992,
        height: 196,
        text: 'Customer | Plan | Status | Amount',
        secondaryText: 'Bright Labs | Pro | Paid | $240\nOrbit Studio | Team | Active | $120\nNorthwind | Starter | Pending | $49',
      }),
    ];
  }

  if (id === 'list') {
    const f = makeFrame('List screen', originX, originY, 390, 844, 'phone');
    return [
      f,
      child(f, 'navbar', 0, 20, { width: 390, height: 56, text: 'Items', secondaryText: 'Filter' }),
      child(f, 'search-bar', 20, 92, { width: 350, height: 44, text: 'Search items…' }),
      child(f, 'tabs', 20, 152, { width: 350, height: 40, text: 'All\nActive\nSaved' }),
      child(f, 'card', 20, 210, { width: 350, height: 96, text: 'First item title', secondaryText: 'Updated today · Tap to open details.' }),
      child(f, 'card', 20, 320, { width: 350, height: 96, text: 'Second item title', secondaryText: 'Updated yesterday · Ready for review.' }),
      child(f, 'card', 20, 430, { width: 350, height: 96, text: 'Third item title', secondaryText: '2 days ago · In progress.' }),
      child(f, 'list', 20, 544, { width: 350, height: 180, text: 'More items', secondaryText: 'Fourth entry\nFifth entry\nSixth entry' }),
      child(f, 'bottom-nav', 0, 780, { width: 390, height: 64, text: 'Home\nItems\nAlerts\nProfile' }),
    ];
  }

  if (id === 'form') {
    const f = makeFrame('Form screen', originX, originY, 390, 844, 'phone');
    return [
      f,
      child(f, 'navbar', 0, 20, { width: 390, height: 56, text: 'New request', secondaryText: 'Back' }),
      child(f, 'input', 24, 96, { width: 342, height: 68, text: 'Title', secondaryText: 'Add a short title' }),
      child(f, 'dropdown', 24, 184, { width: 342, height: 48, text: 'Category', secondaryText: 'Bug\nFeature\nQuestion' }),
      child(f, 'input', 24, 252, { width: 342, height: 68, text: 'Contact email', secondaryText: 'name@example.com' }),
      child(f, 'textarea', 24, 340, { width: 342, height: 148, text: 'Description', secondaryText: 'Explain what you need…' }),
      child(f, 'radio', 24, 512, { width: 200, height: 34, text: 'Normal priority', checked: true }),
      child(f, 'radio', 24, 550, { width: 200, height: 34, text: 'Urgent priority', checked: false }),
      child(f, 'button-secondary', 24, 620, { width: 162, height: 48, text: 'Cancel' }),
      child(f, 'button-primary', 204, 620, { width: 162, height: 48, text: 'Save' }),
    ];
  }

  if (id === 'settings') {
    const f = makeFrame('Settings', originX, originY, 390, 844, 'phone');
    return [
      f,
      child(f, 'navbar', 0, 20, { width: 390, height: 56, text: 'Settings', secondaryText: 'Done' }),
      child(f, 'heading', 24, 96, { width: 342, height: 40, text: 'Account', fontSize: 18 }),
      child(f, 'input', 24, 144, { width: 342, height: 68, text: 'Display name', secondaryText: 'Asha Sharma' }),
      child(f, 'heading', 24, 240, { width: 342, height: 40, text: 'Preferences', fontSize: 18 }),
      child(f, 'toggle', 24, 290, { width: 342, height: 40, text: 'Email notifications', checked: true }),
      child(f, 'toggle', 24, 342, { width: 342, height: 40, text: 'Auto-save drafts', checked: true }),
      child(f, 'toggle', 24, 394, { width: 342, height: 40, text: 'Weekly summary', checked: false }),
      child(f, 'dropdown', 24, 460, { width: 342, height: 48, text: 'Language: English', secondaryText: 'English\nहिन्दी' }),
      child(f, 'button-secondary', 24, 548, { width: 342, height: 46, text: 'Sign out' }),
      child(f, 'bottom-nav', 0, 780, { width: 390, height: 64, text: 'Home\nSearch\nAlerts\nSettings' }),
    ];
  }

  // Checkout
  const f = makeFrame('Checkout', originX, originY, 390, 844, 'phone');
  return [
    f,
    child(f, 'navbar', 0, 20, { width: 390, height: 56, text: 'Checkout', secondaryText: 'Cart' }),
    child(f, 'card', 24, 96, { width: 342, height: 112, text: 'Order summary', secondaryText: 'Pro Plan (Annual) · $99.00\nTax · $8.91' }),
    child(f, 'badge', 24, 224, { width: 140, height: 30, text: 'Total: $107.91' }),
    child(f, 'input', 24, 276, { width: 342, height: 68, text: 'Full name on card', secondaryText: 'Asha Sharma' }),
    child(f, 'input', 24, 360, { width: 342, height: 68, text: 'Card number', secondaryText: '4242 •••• •••• 4242' }),
    child(f, 'input', 24, 444, { width: 162, height: 68, text: 'Expiry', secondaryText: '08 / 29' }),
    child(f, 'input', 204, 444, { width: 162, height: 68, text: 'CVC', secondaryText: '123' }),
    child(f, 'checkbox', 24, 536, { width: 342, height: 36, text: 'Save card for next time', checked: false }),
    child(f, 'button-primary', 24, 608, { width: 342, height: 52, text: 'Pay $107.91' }),
  ];
}
