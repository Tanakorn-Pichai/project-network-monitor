import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Bell,
  RefreshCw,
  Sun,
  Moon,
  Globe,
  User,
  LogOut,
  ChevronDown,
  Shield,
  Menu,
  ExternalLink,
  Check,
} from 'lucide-react';
import { SeverityBadge } from '../common/SeverityBadge';

interface HeaderProps {
  onToggleMobileSidebar: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleMobileSidebar }) => {
  const {
    currentView,
    setCurrentView,
    currentUser,
    isAdmin,
    logout,
    notifications,
    unreadAlertCount,
    markAlertAsRead,
    markAllAlertsAsRead,
    setSelectedDeviceId,
    isDarkMode,
    toggleDarkMode,
    language,
    toggleLanguage,
    refreshMockData,
    isRefreshing,
    openIncidentDiagnosis,
  } = useApp();

  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (alertRef.current && !alertRef.current.contains(event.target as Node)) {
        setIsAlertOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getViewTitle = () => {
    switch (currentView) {
      case 'dashboard':
        return language === 'th' ? 'ภาพรวมระบบเครือข่าย' : 'Network Dashboard';
      case 'devices':
        return language === 'th' ? 'รายการอุปกรณ์และ Access Points' : 'Device & AP Management';
      case 'device-detail':
        return language === 'th' ? 'รายละเอียดอุปกรณ์' : 'Device Telemetry Details';
      case 'wifi':
        return language === 'th' ? 'แปลนอาคารและ Wi-Fi Heat Map' : 'Wi-Fi Heat Map & Floor Plan';
      case 'topology':
        return language === 'th' ? 'แผนผังเครือข่าย (Network Topology)' : 'Network Topology Map';
      case 'alerts':
        return language === 'th' ? 'การแจ้งเตือนและเหตุการณ์' : 'Alerts & Incidents';
      case 'logs':
        return language === 'th' ? 'ประวัติการทำงานและการตรวจสอบ (Audit Logs)' : 'Audit & Event Logs';
      case 'reports':
        return language === 'th' ? 'จัดทำและส่งออกรายงานเครือข่าย (Reports & Export)' : 'Network Reports & Export';
      case 'users':
        return language === 'th' ? 'การจัดการผู้ใช้งานและสิทธิ์' : 'User & Permission Management';
      case 'settings':
        return language === 'th' ? 'การตั้งค่าระบบ' : 'System Settings';
      default:
        return 'Network Monitor';
    }
  };

  const handleAlertClick = (alert: (typeof notifications)[0]) => {
    markAlertAsRead(alert.id);
    openIncidentDiagnosis(alert);
    setIsAlertOpen(false);
  };

  return (
    <header className="print:hidden sticky top-0 z-30 flex h-16 lg:h-20 w-full items-center justify-between border-b border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 sm:px-8 transition-colors shrink-0">
      {/* Left side: Hamburger Toggle on Mobile & Desktop Title at the top */}
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        <button
          id="btn-mobile-sidebar-toggle"
          onClick={onToggleMobileSidebar}
          className="lg:hidden p-2 text-zinc-500 hover:text-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 shrink-0 cursor-pointer transition-colors"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-5 h-5" strokeWidth={1.75} />
        </button>

        {/* Desktop Header Title: อยู่ที่ข้างบนเมื่ออยู่ในคอมพิวเตอร์ */}
        <div className="hidden lg:flex flex-col justify-center min-w-0">
          <h1 className="text-lg sm:text-xl lg:text-2xl font-bold tracking-tight text-[#18181B] dark:text-white truncate">
            {getViewTitle()}
          </h1>
        </div>
      </div>

      {/* Right side: Connection Status, Tools, Alerts, Profile */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Connection Stable Indicator */}
        <div className="h-9 px-3.5 border border-[#A7F3D0]/80 dark:border-emerald-800/60 hidden md:flex items-center gap-2 text-xs font-semibold text-[#059669] dark:text-[#10B981] bg-[#ECFDF5] dark:bg-emerald-950/40 rounded-full">
          <div className="w-2 h-2 rounded-full bg-[#10B981]"></div>
          <span className="font-semibold text-xs">{language === 'th' ? 'เชื่อมต่อปกติ' : 'Connected'}</span>
        </div>

        {/* Refresh Live Telemetry Button */}
        <button
          id="btn-header-refresh"
          onClick={refreshMockData}
          title={language === 'th' ? 'อัปเดตข้อมูลสด' : 'Refresh Telemetry'}
          className="h-10 w-10 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-[#18181B] dark:hover:text-white rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#84CC16]' : ''}`} strokeWidth={1.75} />
        </button>

        {/* Language Switch */}
        <button
          id="btn-header-language-toggle"
          onClick={toggleLanguage}
          title={language === 'th' ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย'}
          className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-zinc-200 rounded-xl hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 cursor-pointer active:scale-95 select-none transition-colors"
        >
          <Globe className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
          <span>{language === 'th' ? 'TH' : 'EN'}</span>
        </button>

        {/* Dark / Light Mode Toggle */}
        <button
          id="btn-header-theme-toggle"
          onClick={toggleDarkMode}
          title={isDarkMode ? (language === 'th' ? 'เปลี่ยนเป็นโหมดสว่าง (Light Mode)' : 'Switch to Light Mode') : (language === 'th' ? 'เปลี่ยนเป็นโหมดมืด (Dark Mode)' : 'Switch to Dark Mode')}
          className="h-10 w-10 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-[#18181B] dark:hover:text-amber-400 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 cursor-pointer active:scale-95 select-none transition-colors"
        >
          {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" strokeWidth={1.75} /> : <Moon className="w-4 h-4 text-[#18181B]" strokeWidth={1.75} />}
        </button>

        {/* Notifications Dropdown */}
        <div className="relative" ref={alertRef}>
          <button
            id="btn-header-notifications"
            onClick={() => setIsAlertOpen(!isAlertOpen)}
            className="h-10 w-10 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-[#18181B] dark:hover:text-white rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 relative transition-colors cursor-pointer"
            aria-label="View notifications"
          >
            <Bell className="w-4 h-4" strokeWidth={1.75} />
            {unreadAlertCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-semibold tabular-nums text-white ring-2 ring-white dark:ring-zinc-900">
                {unreadAlertCount}
              </span>
            )}
          </button>

          {isAlertOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg overflow-hidden z-50">
              <div className="flex items-center justify-between border-b border-[#E4E4E7] dark:border-zinc-800 px-4 py-3.5 bg-[#FAFAFA] dark:bg-zinc-800/60">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'การแจ้งเตือน' : 'System Alerts'}
                  </h3>
                  <span className="rounded-full bg-[#FEE2E2] dark:bg-rose-950/60 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#DC2626] dark:text-rose-400">
                    {unreadAlertCount}
                  </span>
                </div>
                {unreadAlertCount > 0 && (
                  <button
                    onClick={markAllAlertsAsRead}
                    className="text-xs text-[#18181B] dark:text-[#84CC16] hover:underline font-semibold cursor-pointer"
                  >
                    {language === 'th' ? 'อ่านทั้งหมด' : 'Mark all read'}
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {language === 'th' ? 'ไม่มีการแจ้งเตือนในขณะนี้' : 'No active alerts'}
                  </div>
                ) : (
                  notifications.slice(0, 5).map(alert => (
                    <div
                      key={alert.id}
                      onClick={() => handleAlertClick(alert)}
                      className={`p-3.5 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800/60 cursor-pointer transition-colors ${
                        alert.status === 'unread' ? 'bg-[#ECFCCB]/35 dark:bg-lime-950/15' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-[#18181B] dark:text-zinc-100 truncate">
                          {alert.deviceName}
                        </span>
                        <SeverityBadge severity={alert.severity} size="sm" />
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2 leading-relaxed">
                        {alert.message}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-zinc-400 mt-2 tabular-nums">
                        <span>{alert.location}</span>
                        <span>{new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="border-t border-[#E4E4E7] dark:border-zinc-800 p-3 bg-[#FAFAFA] dark:bg-zinc-800/50 text-center">
                <button
                  onClick={() => {
                    setCurrentView('alerts');
                    setIsAlertOpen(false);
                  }}
                  className="text-xs font-semibold text-[#18181B] dark:text-[#84CC16] hover:opacity-75 flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
                >
                  <span>{language === 'th' ? 'ดูการแจ้งเตือนทั้งหมด' : 'View all alerts'}</span>
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Avatar */}
        <div className="relative" ref={userMenuRef}>
          <button
            id="btn-header-user-profile"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-xl hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 bg-[#18181B] dark:bg-zinc-700 flex items-center justify-center text-white font-semibold text-xs rounded-full">
              {currentUser?.name ? currentUser.name.slice(0, 2).toUpperCase() : 'JD'}
            </div>
            <div className="hidden xl:flex flex-col items-start text-left max-w-[130px]">
              <span className="text-xs font-semibold text-[#18181B] dark:text-white truncate w-full leading-tight">
                {currentUser?.name || 'Admin'}
              </span>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate w-full leading-tight">
                {currentUser?.email || 'admin@fba.kmutnb.ac.th'}
              </span>
            </div>
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg py-2 z-50">
              <div className="px-4 py-2.5 border-b border-[#E4E4E7] dark:border-zinc-800">
                <p className="text-xs font-semibold text-[#18181B] dark:text-zinc-100 truncate">
                  {currentUser?.name}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {currentUser?.email}
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 text-[11px] font-semibold text-[#059669] dark:text-[#10B981]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                    <span>
                      {currentUser?.role === 'Admin' ? 'Admin' : 'User'}
                    </span>
                  </span>
                  {currentUser?.authProvider === 'telegram' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#3F6212] dark:text-[#A3E635] border border-[#84CC16]/30">
                      Telegram
                    </span>
                  )}
                </div>
              </div>

              {isAdmin && (
                <div className="p-1.5 space-y-0.5">
                  <button
                    onClick={() => {
                      setCurrentView('users');
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    <Shield className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
                    <span>{language === 'th' ? 'การจัดการผู้ใช้งาน & สิทธิ์' : 'User Management'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setCurrentView('settings');
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    <User className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
                    <span>{language === 'th' ? 'ตั้งค่าระบบส่วนกลาง' : 'System Settings'}</span>
                  </button>
                </div>
              )}

              <div className="border-t border-[#E4E4E7] dark:border-zinc-800 p-1.5 mt-1">
                <button
                  id="btn-user-logout"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#EF4444] dark:text-rose-400 hover:bg-[#FEF2F2] dark:hover:bg-rose-950/40 transition-colors font-semibold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.75} />
                  <span>{language === 'th' ? 'ออกจากระบบ' : 'Sign Out'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
