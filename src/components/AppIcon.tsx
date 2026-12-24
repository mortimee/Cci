import {
  Camera,
  Calendar,
  Clock,
  Cloud,
  FileText,
  Gamepad2,
  Globe,
  HeartPulse,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageSquare,
  Music2,
  Phone,
  Play,
  Radio,
  Settings,
  Shield,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import type { AppActivity, AppIconKey } from '../types/activity';

const ICON_MAP: Record<AppIconKey, typeof Camera> = {
  camera: Camera,
  video: Play,
  music: Music2,
  message: MessageSquare,
  mail: Mail,
  map: MapPin,
  globe: Globe,
  wallet: Wallet,
  bag: ShoppingBag,
  heart: HeartPulse,
  gamepad: Gamepad2,
  calendar: Calendar,
  cloud: Cloud,
  phone: Phone,
  clock: Clock,
  radio: Radio,
  shield: Shield,
  file: FileText,
  image: ImageIcon,
  settings: Settings,
};

const TONE_MAP: Record<AppActivity['accentTone'], string> = {
  blue: 'bg-blue-50 text-blue-700 border-blue-200/70 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/60',
  emerald:
    'bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
  amber:
    'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
  rose: 'bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
  indigo:
    'bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60',
  slate:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200/70 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800/60',
  orange:
    'bg-orange-50 text-orange-700 border-orange-200/70 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/60',
};

interface AppIconProps {
  icon: AppIconKey;
  tone: AppActivity['accentTone'];
  size?: 'sm' | 'md' | 'lg';
}

export function AppIcon({ icon, tone, size = 'md' }: AppIconProps) {
  const Icon = ICON_MAP[icon] ?? Globe;
  const sizeClass =
    size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-xl' : 'h-9 w-9 rounded-[10px]';
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-[18px] w-[18px]';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center border ${sizeClass} ${TONE_MAP[tone]}`}
    >
      <Icon className={iconSize} strokeWidth={1.9} />
    </span>
  );
}
