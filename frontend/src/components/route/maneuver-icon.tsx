import {
  ArrowDownLeft,
  ArrowDownRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  Merge,
  Navigation,
  RotateCcw,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import type { ManeuverKind } from '@locavia/shared';

const ICONS: Record<ManeuverKind, LucideIcon> = {
  depart: Navigation,
  arrive: Flag,
  straight: ArrowUp,
  'slight-left': ArrowUpLeft,
  left: CornerUpLeft,
  'sharp-left': ArrowDownLeft,
  'slight-right': ArrowUpRight,
  right: CornerUpRight,
  'sharp-right': ArrowDownRight,
  uturn: Undo2,
  // Việt Nam đi bên phải → vòng xuyến chạy ngược chiều kim đồng hồ
  roundabout: RotateCcw,
  merge: Merge,
};

export function ManeuverIcon({ kind, className }: { kind?: ManeuverKind; className?: string }) {
  const Icon = ICONS[kind ?? 'straight'] ?? ArrowUp;
  return <Icon className={className} aria-hidden="true" strokeWidth={2.6} />;
}
