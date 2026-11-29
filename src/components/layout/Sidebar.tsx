import React from 'react';
import { useApp, AppView } from '../../context/AppContext';
import { AppLogo } from '../common/AppLogo';
import {
  LayoutDashboard,
  Server,
  Wifi,
  Network,
  Bell,
  FileText,
  FileBarChart2,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  Activity,
  X,
} from 'lucide-react';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { currentView, setCurrentView, unreadAlertCount, devices, language, isAdmin } = useApp();

  const navItems: Array<{
    id: AppView;
    labelTh: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    badge?: number;
  }> = [
    {
      id: 'dashboard',
      labelTh: 'แดชบอร์ดหลัก',
      labelEn: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'devices',
      labelTh: 'อุปกรณ์ & APs',
      labelEn: 'Devices & APs',
      icon: Server,
    },
    {
      id: 'wifi',
      labelTh: 'Wi-Fi Heat Map',
      labelEn: 'Wi-Fi Heat Map',
      icon: Wifi,
    },
    {
      id: 'topology',
      labelTh: 'ผังระบบเครือข่าย',
      labelEn: 'Network Topology',
      icon: Network,
    },
    {
      id: 'alerts',
      labelTh: 'การแจ้งเตือน',
      labelEn: 'Alerts & Incidents',
      icon: Bell,
      badge: unreadAlertCount,
    },
    {
      id: 'logs',
      labelTh: 'ประวัติการทำงาน (Logs)',
      labelEn: 'Audit & Logs',
      icon: FileText,
    },
    {
      id: 'reports',
      labelTh: 'รายงาน & ส่งออก',
      labelEn: 'Reports & Export',
      icon: FileBarChart2,
    },
    ...(isAdmin
      ? [
          {
            id: 'users' as AppView,
            labelTh: 'จัดการผู้ใช้ & สิทธิ์',
            labelEn: 'User Management',
            icon: Users,
          },
          {
            id: 'settings' as AppView,
            labelTh: 'การตั้งค่าระบบ',
            labelEn: 'Settings',
            icon: Settings,
          },
        ]
      : []),
  ];

  const onlineDevicesCount = devices.filter(d => d.status === 'up').length;
  const healthPercent = Math.round((onlineDevicesCount / Math.max(1, devices.length)) * 100);

  const handleNavClick = (viewId: AppView) => {
    setCurrentView(viewId);
    if (isMobileOpen) onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-zinc-950/40 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`print:hidden fixed lg:static inset-y-0 left-0 z-50 flex flex-col shrink-0 h-full border-r border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 transition-all duration-300 ease-in-out ${
          isCollapsed ? 'w-20' : 'w-64'
        } ${isMobileOpen ? 'translate-x-0 shadow-lg' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header with App Logo */}
        {isCollapsed ? (
          <div className="relative flex h-16 lg:h-20 items-center justify-center px-2 border-b border-[#E4E4E7] dark:border-zinc-800 shrink-0">
            <div
              className="cursor-pointer group flex items-center justify-center p-1 rounded-xl hover:opacity-85 transition-opacity"
              onClick={() => setCurrentView('dashboard')}
              title="Network Device & AP Monitor - FBA KMUTNB"
            >
              <AppLogo size="md" />
            </div>

            {/* Desktop Expand Toggle - positioned cleanly on right border line */}
            <button
              onClick={onToggleCollapse}
              className="hidden lg:flex absolute -right-3.5 top-1/2 -translate-y-1/2 z-50 w-7 h-7 items-center justify-center rounded-full bg-white dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:text-[#18181B] dark:hover:text-white hover:border-zinc-400 shadow-xs transition-all hover:scale-105 cursor-pointer"
              title={language === 'th' ? 'ขยายแถบเมนู' : 'Expand sidebar'}
              aria-label="Expand sidebar"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        ) : (
          <div className="flex h-16 lg:h-20 items-center justify-between px-4 border-b border-[#E4E4E7] dark:border-zinc-800 shrink-0">
            <div
              className="flex items-center gap-3 overflow-hidden cursor-pointer group min-w-0"
              onClick={() => setCurrentView('dashboard')}
              title="Network Device & AP Monitor - FBA KMUTNB"
            >
              <AppLogo size="md" />
              <div className="flex flex-col truncate">
                <span className="font-bold text-sm tracking-tight text-[#18181B] dark:text-white leading-tight">
                  Network Device
                  <span className="text-[#4D7C0F] dark:text-[#84CC16] block text-xs font-semibold">&amp; AP Monitor</span>
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  FBA • KMUTNB
                </span>
              </div>
            </div>

            {/* Desktop Collapse Toggle */}
            <button
              onClick={onToggleCollapse}
              className="hidden lg:flex p-1.5 rounded-xl text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent hover:border-[#E4E4E7] dark:hover:border-zinc-700 transition-colors cursor-pointer shrink-0"
              title={language === 'th' ? 'ย่อแถบเมนู' : 'Collapse sidebar'}
              aria-label="Collapse sidebar"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
            </button>

            {/* Mobile Close Button */}
            <button
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-xl text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent hover:border-[#E4E4E7] dark:hover:border-zinc-700 transition-colors cursor-pointer"
              title="Close menu"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {!isCollapsed && (
            <div className="text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 mb-2 px-3">
              {language === 'th' ? 'เมนูหลัก' : 'Main Menu'}
            </div>
          )}

          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = currentView === item.id;

            return (
              <button
                key={item.id}
                id={`nav-item-${item.id}`}
                onClick={() => handleNavClick(item.id)}
                title={isCollapsed ? (language === 'th' ? item.labelTh : item.labelEn) : undefined}
                className={`relative w-full group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#F4F4F5] dark:bg-zinc-800 text-[#18181B] dark:text-white font-semibold'
                    : 'text-zinc-500 dark:text-zinc-400 hover:bg-[#F4F4F5]/70 dark:hover:bg-zinc-800/60 hover:text-[#18181B] dark:hover:text-zinc-100 font-medium'
                } ${isCollapsed ? 'justify-center px-2.5' : ''}`}
              >
                {/* Dark vertical left indicator bar for active menu item */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[3.5px] h-5 rounded-full bg-[#18181B] dark:bg-[#84CC16]"
                  />
                )}

                {/* Thin Lucide Icon */}
                <Icon
                  className={`w-[19px] h-[19px] shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#18181B] dark:text-white'
                      : 'text-zinc-400 dark:text-zinc-500 group-hover:text-[#18181B] dark:group-hover:text-zinc-200'
                  }`}
                  strokeWidth={1.75}
                />

                {!isCollapsed && (
                  <span className="truncate flex-1 text-left">
                    {language === 'th' ? item.labelTh : item.labelEn}
                  </span>
                )}

                {!isCollapsed && typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-semibold tabular-nums rounded-full bg-[#18181B] dark:bg-[#84CC16] text-white dark:text-[#18181B] min-w-[22px] text-center">
                    {item.badge}
                  </span>
                )}

                {isCollapsed && typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#18181B] dark:bg-[#84CC16] ring-2 ring-white dark:ring-zinc-900" />
                )}
              </button>
            );
          })}
        </nav>

        {/* System Health Quick Card (Bottom) */}
        {!isCollapsed ? (
          <div className="p-4 border-t border-[#E4E4E7] dark:border-zinc-800">
            <div className="bg-[#F6F7F9] dark:bg-zinc-950 p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 text-[#18181B] dark:text-white transition-colors">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                  {language === 'th' ? 'ความพร้อมของระบบ' : 'System Health'}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFCCB] dark:bg-lime-950/60 text-[#4D7C0F] dark:text-[#84CC16] text-[11px] font-semibold">
                  {language === 'th' ? 'ปกติ' : 'Active'}
                </span>
              </div>
              <div className="text-2xl font-bold tabular-nums tracking-tight text-[#18181B] dark:text-white">
                {healthPercent}%
              </div>
              <div className="mt-2.5 h-2 bg-[#ECFCCB] dark:bg-zinc-800 w-full rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#84CC16] rounded-full transition-all duration-500"
                  style={{ width: `${healthPercent}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                <span>{language === 'th' ? `ออนไลน์ ${onlineDevicesCount}/${devices.length}` : `Online ${onlineDevicesCount}/${devices.length}`}</span>
                <span className="text-[#10B981] font-semibold">Online</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3 flex justify-center border-t border-[#E4E4E7] dark:border-zinc-800">
            <div
              className="p-2.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-white flex items-center justify-center cursor-pointer hover:bg-[#ECFCCB] dark:hover:bg-zinc-700 transition-colors"
              title={`Network Health: ${healthPercent}% (Online ${onlineDevicesCount}/${devices.length})`}
              onClick={onToggleCollapse}
            >
              <Activity className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
