import React from 'react';
import { SeverityLevel } from '../../types';
import { AlertOctagon, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

interface SeverityBadgeProps {
  severity: SeverityLevel;
  size?: 'sm' | 'md';
}

export const SeverityBadge: React.FC<SeverityBadgeProps> = ({ severity, size = 'md' }) => {
  const getConfig = () => {
    switch (severity) {
      case 'critical':
      case 'disaster':
      case 'high':
        return {
          label: 'Critical',
          bg: 'bg-[#FEF2F2] dark:bg-rose-950/50',
          text: 'text-[#DC2626] dark:text-[#EF4444] font-semibold',
          border: 'border-[#FECACA]/80 dark:border-rose-800/70',
          icon: AlertOctagon,
        };
      case 'warning':
      case 'average':
        return {
          label: 'Warning',
          bg: 'bg-[#FFFBEB] dark:bg-amber-950/40',
          text: 'text-[#D97706] dark:text-[#F59E0B] font-semibold',
          border: 'border-[#FDE68A]/80 dark:border-amber-800/60',
          icon: AlertTriangle,
        };
      case 'recovery':
        return {
          label: 'Recovery',
          bg: 'bg-[#ECFDF5] dark:bg-emerald-950/40',
          text: 'text-[#059669] dark:text-[#10B981] font-semibold',
          border: 'border-[#A7F3D0]/80 dark:border-emerald-800/70',
          icon: CheckCircle2,
        };
      case 'info':
      default:
        return {
          label: 'Info',
          bg: 'bg-[#F4F4F5] dark:bg-zinc-800',
          text: 'text-[#52525B] dark:text-zinc-300 font-semibold',
          border: 'border-[#E4E4E7] dark:border-zinc-700',
          icon: Info,
        };
    }
  };

  const config = getConfig();
  const Icon = config.icon;

  const sizeClasses =
    size === 'sm'
      ? 'px-2.5 py-0.5 text-[11px] gap-1 font-semibold'
      : 'px-3 py-1 text-xs gap-1.5 font-semibold';

  return (
    <span
      className={`inline-flex items-center rounded-full border whitespace-nowrap ${config.bg} ${config.text} ${config.border} ${sizeClasses}`}
    >
      <Icon className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} strokeWidth={1.75} />
      <span>{config.label}</span>
    </span>
  );
};
