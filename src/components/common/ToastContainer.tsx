import React from 'react';
import { useApp } from '../../context/AppContext';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-md w-full pointer-events-none px-4 sm:px-0">
      {toasts.map(toast => {
        const getStyles = () => {
          switch (toast.type) {
            case 'success':
              return {
                bg: 'bg-white dark:bg-zinc-900',
                border: 'border-[#E4E4E7] dark:border-zinc-800',
                iconBg: 'bg-[#ECFDF5] dark:bg-emerald-950/50',
                icon: CheckCircle2,
                iconColor: 'text-[#10B981]',
                titleColor: 'text-[#18181B] dark:text-zinc-100',
              };
            case 'error':
              return {
                bg: 'bg-white dark:bg-zinc-900',
                border: 'border-[#E4E4E7] dark:border-zinc-800',
                iconBg: 'bg-[#FEF2F2] dark:bg-rose-950/50',
                icon: AlertCircle,
                iconColor: 'text-[#EF4444]',
                titleColor: 'text-[#18181B] dark:text-zinc-100',
              };
            case 'warning':
              return {
                bg: 'bg-white dark:bg-zinc-900',
                border: 'border-[#E4E4E7] dark:border-zinc-800',
                iconBg: 'bg-[#FFFBEB] dark:bg-amber-950/50',
                icon: AlertTriangle,
                iconColor: 'text-[#F59E0B]',
                titleColor: 'text-[#18181B] dark:text-zinc-100',
              };
            default:
              return {
                bg: 'bg-white dark:bg-zinc-900',
                border: 'border-[#E4E4E7] dark:border-zinc-800',
                iconBg: 'bg-[#ECFCCB] dark:bg-lime-950/50',
                icon: Info,
                iconColor: 'text-[#65A30D] dark:text-[#84CC16]',
                titleColor: 'text-[#18181B] dark:text-zinc-100',
              };
          }
        };

        const style = getStyles();
        const Icon = style.icon;

        return (
          <div
            key={toast.id}
            id={`toast-${toast.id}`}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border shadow-sm ${style.bg} ${style.border} transition-all transform duration-200 ease-out`}
          >
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${style.iconBg}`}>
              <Icon className={`w-4 h-4 ${style.iconColor}`} strokeWidth={1.75} />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className={`text-xs font-semibold ${style.titleColor}`}>
                {toast.title}
              </h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                {toast.message}
              </p>
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 p-1 rounded-xl hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
