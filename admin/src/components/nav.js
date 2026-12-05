import {
  SquaresFour, ChartLine, ShieldCheck, MapPin, Confetti, Flag, HandPalm, Mountains, QrCode, IdentificationBadge, Eye,
  FileText, ChatCircle, WarningCircle, Storefront, Gift, UsersThree, GearSix,
} from '@phosphor-icons/react';
import { features } from '../config/features';

export const PUBLISH_PERMS = ['locations:publish', 'festivals:publish', 'quests:publish', 'experiences:publish', 'nature:publish'];

/** Sidebar — shown only when the permission exists (B3). */
export const NAV = [
  { group: 'general' },
  { to: '/', key: 'home', icon: SquaresFour, end: true },
  { to: '/analytics', key: 'analytics', icon: ChartLine, perm: 'analytics:read' },
  { to: '/reports', key: 'reports', icon: FileText, perm: 'analytics:read' },
  { group: 'content' },
  { to: '/locations', key: 'locations', icon: MapPin, perm: 'locations:read' },
  { to: '/festivals', key: 'festivals', icon: Confetti, perm: 'festivals:read' },
  { to: '/quests', key: 'quests', icon: Flag, perm: 'quests:read' },
  { to: '/qr', key: 'qr', icon: QrCode, perm: 'qr:manage' },
  { to: '/experiences', key: 'experiences', icon: HandPalm, perm: 'experiences:read' },
  { to: '/nature', key: 'nature', icon: Mountains, perm: 'nature:read' },
  { group: 'operations' },
  { to: '/moderation', key: 'moderation', icon: ShieldCheck, anyPerm: PUBLISH_PERMS, badge: 'moderation' },
  { to: '/inquiries', key: 'inquiries', icon: ChatCircle, perm: 'inquiries:read', badge: 'inquiries' },
  { to: '/complaints', key: 'complaints', icon: WarningCircle, perm: 'feedback:read', badge: 'complaints' },
  { group: 'partners' },
  { to: '/partners', key: 'partners', icon: Storefront, perm: 'applications:read' },
  { to: '/applications', key: 'applications', icon: IdentificationBadge, perm: 'applications:read', badge: 'applications' },
  { to: '/bonuses', key: 'bonuses', icon: Gift, perm: 'rewards:read' },
  { group: 'system' },
  { to: '/staff', key: 'staff', icon: UsersThree, perm: 'staff:manage' },
  { to: '/audit', key: 'audit', icon: Eye, perm: 'audit:read' },
  { to: '/settings', key: 'settings', icon: GearSix, perm: 'staff:manage' },
];

export function visibleNav(can) {
  const allowed = (i) => (!i.feature || features[i.feature]) && ((!i.perm && !i.anyPerm) || (i.perm && can(i.perm)) || (i.anyPerm && i.anyPerm.some(can)));
  const items = NAV.filter((i) => i.group || allowed(i));
  // drop group headers without items after them
  return items.filter((i, idx) => !i.group || (items[idx + 1] && !items[idx + 1].group));
}
