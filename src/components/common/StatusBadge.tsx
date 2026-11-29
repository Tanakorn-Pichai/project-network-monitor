import React from 'react';
import { DeviceStatus } from '../../types';
import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

interface StatusBadgeProps {
  status: DeviceStatus;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  pulse?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'md',
  showLabel = true,
  pulse = true,
}) => {
  const getStatusConfig = () => {
    switch (status) {
      case 'up':
        return {
          label: 'Online / Up',
          labelTh: 'ออนไลน์ ปกติ',
          bg: 'bg-[#ECFDF5] dark:bg-emerald-950/40',
          text: 'text-[#059669] dark:text-[#10B981]',
          border: 'border-[#A7F3D0]/80 dark:border-emerald-800/60',
          dot: 'bg-[#10B981]',
          icon: CheckCircle2,
        };
      case 'down':
        return {
          label: 'Offline / Down',
          labelTh: 'ออฟไลน์ ขัดข้อง',
          bg: 'bg-[#FEF2F2] dark:bg-rose-950/40',
          text: 'text-[#DC2626] dark:text-[#EF4444]',
          border: 'border-[#FECACA]/80 dark:border-rose-800/60',
          dot: 'bg-[#EF4444]',
          icon: XCircle,
        };
      case 'warning':
        return {
          label: 'Warning / Degraded',
          labelTh: 'เตือน / ล่าช้า',
          bg: 'bg-[#FFFBEB] dark:bg-amber-950/40',
          text: 'text-[#D97706] dark:text-[#F59E0B]',
          border: 'border-[#FDE68A]/80 dark:border-amber-800/60',
          dot: 'bg-[#F59E0B]',
          icon: AlertTriangle,
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;

  const sizeClasses = {
    sm: 'px-2.5 py-0.5 text-[11px] gap-1.5 font-semibold',
    md: 'px-3 py-1 text-xs font-semibold gap-1.5',
    lg: 'px-3.5 py-1.5 text-xs font-semibold gap-2',
  }[size];

  return (
    <span
      className={`inline-flex items-center rounded-full border ${config.bg} ${config.text} ${config.border} ${sizeClasses}`}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        {pulse && status === 'up' && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-60"></span>
        )}
        {pulse && status === 'down' && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-60"></span>
        )}
        <span className={`relative inline-flex rounded-full h-2 w-2 ${config.dot}`}></span>
      </span>
      {showLabel && (
        <span className="whitespace-nowrap flex items-center gap-1">
          <Icon className="w-3 h-3 opacity-85" strokeWidth={1.75} />
          {config.label}
        </span>
      )}
    </span>
  );
};
