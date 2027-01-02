import {
  Bell,
  Calendar,
  Camera,
  Check,
  FileText,
  Heart,
  Home,
  Lock,
  Mail,
  MapPin,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Star,
  User,
  type LucideIcon,
} from 'lucide-react';

/* eslint-disable react-refresh/only-export-components */
export const WIREFRAME_ICONS: readonly { id: string; label: string; Icon: LucideIcon }[] = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'search', label: 'Search', Icon: Search },
  { id: 'user', label: 'User', Icon: User },
  { id: 'settings', label: 'Settings', Icon: Settings },
  { id: 'bell', label: 'Bell', Icon: Bell },
  { id: 'heart', label: 'Heart', Icon: Heart },
  { id: 'star', label: 'Star', Icon: Star },
  { id: 'mail', label: 'Mail', Icon: Mail },
  { id: 'plus', label: 'Plus', Icon: Plus },
  { id: 'check', label: 'Check', Icon: Check },
  { id: 'lock', label: 'Lock', Icon: Lock },
  { id: 'cart', label: 'Cart', Icon: ShoppingCart },
  { id: 'calendar', label: 'Calendar', Icon: Calendar },
  { id: 'map', label: 'Map', Icon: MapPin },
  { id: 'file', label: 'File', Icon: FileText },
  { id: 'camera', label: 'Camera', Icon: Camera },
];

export function WireframeIconGlyph({
  name,
  className,
  color,
}: {
  name?: string;
  className?: string;
  color?: string;
}) {
  const entry = WIREFRAME_ICONS.find((item) => item.id === name) ?? WIREFRAME_ICONS[0];
  if (!entry) return null;
  const Icon = entry.Icon;
  return <Icon className={className} style={color ? { color } : undefined} aria-hidden="true" />;
}
