import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { NotificationAlert } from '../../types';
import {
  Bell,
  Search,
  CheckCheck,
  Trash2,
  ExternalLink,
  MapPin,
  Clock,
  ShieldAlert,
  Check,
  Send,
  Info,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  WifiOff,
  Wifi,
} from 'lucide-react';
import { SeverityBadge } from '../common/SeverityBadge';
import { DeviceDetailModal } from '../devices/DeviceDetailModal';
import { TelegramAlertGuideModal } from '../common/TelegramAlertGuideModal';
import { AlertStatusGuideModal } from './AlertStatusGuideModal';

const normalizeAlertGroup = (alert: NotificationAlert): 'critical' | 'warning' | 'recovery' | 'info' => {
  if (alert.severity === 'recovery' || alert.alertType === 'recovery') return 'recovery';
  if (alert.severity === 'critical' || alert.severity === 'disaster' || alert.severity === 'high') return 'critical';
  if (alert.severity === 'warning' || alert.severity === 'average') return 'warning';
  return 'info';
};

export const AlertsView: React.FC = () => {
  const {
    notifications,
    devices,
    markAlertAsRead,
    markAllAlertsAsRead,
    deleteAlert,
    language,
    openIncidentDiagnosis,
  } = useApp();

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All'); // All, unread, read
  const [buildingFilter, setBuildingFilter] = useState<string>('All');

  // Selected for inspection
  const [inspectedAlert, setInspectedAlert] = useState<NotificationAlert | null>(null);
  const [inspectedDeviceModal, setInspectedDeviceModal] = useState<boolean>(false);
  const [telegramGuideOpen, setTelegramGuideOpen] = useState(false);
  const [isStatusGuideOpen, setIsStatusGuideOpen] = useState(false);

  // Summary counts by standardized level (Critical / Warning / Recovery)
  const alertCounts = useMemo(() => {
    let critical = 0;
    let warning = 0;
    let recovery = 0;
    notifications.forEach(alert => {
      const group = normalizeAlertGroup(alert);
      if (group === 'critical') critical += 1;
      else if (group === 'warning') warning += 1;
      else if (group === 'recovery') recovery += 1;
    });
    return {
      total: notifications.length,
      critical,
      warning,
      recovery,
    };
  }, [notifications]);

  // Filtered Notifications
  const filteredNotifications = useMemo(() => {
    return notifications.filter(alert => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchDev = alert.deviceName.toLowerCase().includes(q);
        const matchIp = alert.ipAddress.toLowerCase().includes(q);
        const matchMsg = alert.message.toLowerCase().includes(q);
        const matchLoc = alert.location.toLowerCase().includes(q);
        if (!matchDev && !matchIp && !matchMsg && !matchLoc) return false;
      }

      // Severity filter (normalized into Critical / Warning / Recovery / Info)
      if (severityFilter !== 'All') {
        const group = normalizeAlertGroup(alert);
        if (group !== severityFilter) return false;
      }

      // Status filter
      if (statusFilter === 'unread' && alert.status !== 'unread') return false;
      if (statusFilter === 'read' && alert.status !== 'read') return false;

      // Building filter
      if (buildingFilter !== 'All' && !alert.building.includes(buildingFilter)) return false;

      return true;
    });
  }, [notifications, searchQuery, severityFilter, statusFilter, buildingFilter]);

  const unreadCount = notifications.filter(n => n.status === 'unread').length;

  const handleOpenDevice = (alert: NotificationAlert) => {
    setInspectedAlert(alert);
    setInspectedDeviceModal(true);
  };

  const matchedDevice = inspectedAlert
    ? devices.find(d => d.id === inspectedAlert.deviceId || d.name === inspectedAlert.deviceName) || null
    : null;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-zinc-100 tracking-tight">
            {language === 'th' ? 'การแจ้งเตือนและเหตุการณ์เครือข่าย' : 'Network Alerts & Incidents'}
          </h2>

          {/* Info Button 'i': คำอธิบายสถานะและการแจ้งเตือน */}
          <button
            type="button"
            onClick={() => setIsStatusGuideOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 text-[#18181B] dark:text-zinc-200 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title={language === 'th' ? 'คลิกดูคำอธิบายสถานะและความหมาย' : 'View Status and Severity Explanations'}
          >
            <Info className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#84CC16] shrink-0" strokeWidth={1.75} />
            <span>{language === 'th' ? 'คำอธิบายสถานะ' : 'Status Guide'}</span>
          </button>

          {unreadCount > 0 && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#18181B] dark:bg-[#EF4444] text-white tabular-nums">
              {unreadCount} {language === 'th' ? 'ค้างอยู่' : 'new'}
            </span>
          )}
        </div>

        {/* Global Action */}
        {unreadCount > 0 && (
          <button
            id="btn-mark-all-read"
            onClick={markAllAlertsAsRead}
            className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors self-start sm:self-auto cursor-pointer ml-auto sm:ml-0 whitespace-nowrap shrink-0"
          >
            <CheckCheck className="w-4 h-4" strokeWidth={1.75} />
            <span>{language === 'th' ? 'อ่านแล้วทั้งหมด' : 'Mark All as Read'}</span>
          </button>
        )}
      </div>

      {/* Severity & Recovery Summary Cards (Quick Filter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setSeverityFilter('All')}
          className={`p-4 text-left rounded-2xl border transition-colors cursor-pointer ${
            severityFilter === 'All'
              ? 'border-[#18181B] dark:border-[#84CC16] bg-white dark:bg-zinc-900 ring-1 ring-[#18181B]/10 dark:ring-[#84CC16]/30'
              : 'border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9]/70 dark:hover:bg-zinc-800/60'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {language === 'th' ? 'เหตุการณ์ทั้งหมด' : 'All Alerts'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800 flex items-center justify-center">
              <Bell className="w-4 h-4 text-[#18181B] dark:text-zinc-200" strokeWidth={1.75} />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#18181B] dark:text-zinc-100">
            {alertCounts.total}
          </div>
          <p className="text-[11px] text-zinc-500 mt-1">
            {language === 'th' ? 'รวมแจ้งเตือน Down และ Recovery' : 'All outage & recovery events'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSeverityFilter(prev => (prev === 'critical' ? 'All' : 'critical'))}
          className={`p-4 text-left rounded-2xl border transition-colors cursor-pointer ${
            severityFilter === 'critical'
              ? 'border-[#EF4444] bg-[#FEF2F2]/60 dark:bg-red-950/30'
              : 'border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#FEF2F2]/40 dark:hover:bg-red-950/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#DC2626] dark:text-red-400">
              CRITICAL ({language === 'th' ? 'วิกฤต / DOWN' : 'DOWN'})
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FEF2F2] dark:bg-red-950/60 flex items-center justify-center">
              <AlertOctagon className="w-4 h-4 text-[#EF4444]" strokeWidth={1.75} />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#DC2626] dark:text-red-400">
            {alertCounts.critical}
          </div>
          <p className="text-[11px] text-zinc-500 mt-1">
            {language === 'th' ? 'อุปกรณ์ล่ม / ขาดการเชื่อมต่อ' : 'Offline / critical failures'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSeverityFilter(prev => (prev === 'warning' ? 'All' : 'warning'))}
          className={`p-4 text-left rounded-2xl border transition-colors cursor-pointer ${
            severityFilter === 'warning'
              ? 'border-[#F59E0B] bg-[#FFFBEB]/70 dark:bg-amber-950/30'
              : 'border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#FFFBEB]/40 dark:hover:bg-amber-950/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#D97706] dark:text-amber-400">
              WARNING ({language === 'th' ? 'เตือนภัย' : 'WARN'})
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FFFBEB] dark:bg-amber-950/60 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.75} />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#D97706] dark:text-amber-400">
            {alertCounts.warning}
          </div>
          <p className="text-[11px] text-zinc-500 mt-1">
            {language === 'th' ? 'Latency / CPU / โหลดสูงผิดปกติ' : 'High latency, CPU, or load'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSeverityFilter(prev => (prev === 'recovery' ? 'All' : 'recovery'))}
          className={`p-4 text-left rounded-2xl border transition-colors cursor-pointer ${
            severityFilter === 'recovery'
              ? 'border-[#10B981] bg-[#ECFDF5]/70 dark:bg-emerald-950/30'
              : 'border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#ECFDF5]/40 dark:hover:bg-emerald-950/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#059669] dark:text-emerald-400">
              RECOVERY ({language === 'th' ? 'กลับมาปกติ' : 'ONLINE'})
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/60 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-[#10B981]" strokeWidth={1.75} />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#059669] dark:text-emerald-400">
            {alertCounts.recovery}
          </div>
          <p className="text-[11px] text-zinc-500 mt-1">
            {language === 'th' ? 'แจ้งเตือนเมื่ออุปกรณ์กลับมา UP' : 'Device back online alerts'}
          </p>
        </button>
      </div>

      {/* Telegram Notification Banner for Users */}
      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#ECFCCB] dark:bg-lime-950/60 text-[#3F6212] dark:text-[#84CC16] rounded-xl flex items-center justify-center shrink-0">
            <Send className="w-5 h-5 -ml-0.5" strokeWidth={1.75} />
          </div>
          <div>
            <span className="font-semibold text-[#18181B] dark:text-zinc-100 block">
              {language === 'th' ? 'รับการแจ้งเตือนเหตุการณ์ผ่าน Telegram บนโทรศัพท์มือถือ' : 'Receive incident alerts via Telegram on mobile'}
            </span>
          </div>
        </div>

        <button
          onClick={() => setTelegramGuideOpen(true)}
          className="px-4 py-2 bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] font-semibold text-xs rounded-xl self-start sm:self-auto shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>{language === 'th' ? 'ดูวิธีรับแจ้งเตือน Telegram' : 'How to receive Telegram alerts'}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search bar */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" strokeWidth={1.75} />
            <input
              type="text"
              placeholder={language === 'th' ? 'ค้นหาการแจ้งเตือน, อุปกรณ์, IP...' : 'Search alerts, device, IP...'}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/80 text-[#18181B] dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-[#18181B] dark:focus:border-[#84CC16] transition-colors"
            />
          </div>

          {/* Severity Filter */}
          <div>
            <select
              value={severityFilter}
              onChange={e => setSeverityFilter(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/80 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] font-medium"
            >
              <option value="All">{language === 'th' ? 'ทุกระดับความรุนแรง (All Severity)' : 'All Severities'}</option>
              <option value="critical">{language === 'th' ? 'Critical (วิกฤต / อุปกรณ์ Down)' : 'Critical (Down / Outage)'}</option>
              <option value="warning">{language === 'th' ? 'Warning (เตือนภัย)' : 'Warning'}</option>
              <option value="recovery">{language === 'th' ? 'Recovery Alert (กลับมาเชื่อมต่อปกติ)' : 'Recovery Alert (Back Online)'}</option>
              <option value="info">{language === 'th' ? 'Info (ข้อมูลทั่วไป)' : 'Information'}</option>
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/80 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] font-medium"
            >
              <option value="All">{language === 'th' ? 'สถานะทั้งหมด' : 'All Status'}</option>
              <option value="unread">{language === 'th' ? 'ยังไม่ได้อ่าน (Unread Only)' : 'Unread Only'}</option>
              <option value="read">{language === 'th' ? 'อ่านแล้ว (Read Only)' : 'Read Only'}</option>
            </select>
          </div>

          {/* Building Filter */}
          <div>
            <select
              value={buildingFilter}
              onChange={e => setBuildingFilter(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/80 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] font-medium"
            >
              <option value="All">{language === 'th' ? 'ทุกอาคาร (All Buildings)' : 'All Buildings'}</option>
              <option value="Building A">อาคาร A (Academic Hall)</option>
              <option value="Building B">อาคาร B (Labs & Innovation)</option>
              <option value="Building C">อาคาร C (Auditorium & Library)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between text-xs text-zinc-500 pt-2.5 border-t border-[#E4E4E7] dark:border-zinc-800 gap-2">
          <div className="flex items-center gap-3">
            <span className="tabular-nums">
              {language === 'th' ? 'แสดง' : 'Showing'} <b className="text-[#18181B] dark:text-zinc-100">{filteredNotifications.length}</b> {language === 'th' ? 'รายการ' : 'incidents'}
            </span>
            <button
              type="button"
              onClick={() => setIsStatusGuideOpen(true)}
              className="text-[#3F6212] dark:text-[#84CC16] hover:underline flex items-center gap-1 font-medium cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{language === 'th' ? 'ดูความหมายสถานะและระดับความรุนแรง' : 'Status & Severity meanings'}</span>
            </button>
          </div>
          {(searchQuery || severityFilter !== 'All' || statusFilter !== 'All' || buildingFilter !== 'All') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSeverityFilter('All');
                setStatusFilter('All');
                setBuildingFilter('All');
              }}
              className="text-[#18181B] dark:text-[#84CC16] hover:underline font-semibold cursor-pointer"
            >
              {language === 'th' ? 'ล้างตัวกรอง' : 'Clear Filters'}
            </button>
          )}
        </div>
      </div>

      {/* Alert List */}
      <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 divide-y divide-[#E4E4E7] dark:divide-zinc-800 overflow-hidden">
        {filteredNotifications.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="w-10 h-10 text-zinc-300 dark:text-zinc-600 mx-auto mb-3" strokeWidth={1.5} />
            <h3 className="text-base font-semibold text-[#18181B] dark:text-zinc-200">
              {language === 'th' ? 'ไม่พบการแจ้งเตือน' : 'No alerts found'}
            </h3>
            <p className="text-xs text-zinc-500 mt-1">
              {language === 'th' ? 'ไม่มีเหตุการณ์ที่ตรงกับเงื่อนไขการค้นหาในปัจจุบัน' : 'No incidents match your current filter criteria'}
            </p>
          </div>
        ) : (
          filteredNotifications.map(alert => {
            const group = normalizeAlertGroup(alert);
            const isRecovery = group === 'recovery';
            const isDownAlert = alert.alertType === 'down' || (group === 'critical' && !isRecovery);
            const rowBgClass =
              alert.status === 'unread'
                ? isRecovery
                  ? 'bg-[#ECFDF5]/40 dark:bg-emerald-950/15'
                  : group === 'critical'
                  ? 'bg-[#FEF2F2]/45 dark:bg-red-950/15'
                  : group === 'warning'
                  ? 'bg-[#FFFBEB]/45 dark:bg-amber-950/15'
                  : 'bg-[#F6F7F9]/70 dark:bg-zinc-800/30'
                : 'hover:bg-[#F6F7F9]/60 dark:hover:bg-zinc-800/40';

            return (
              <div
                key={alert.id}
                className={`p-4 sm:p-5 transition-colors flex flex-col sm:flex-row items-start justify-between gap-4 ${rowBgClass}`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="text-sm font-semibold text-[#18181B] dark:text-zinc-100">
                      {alert.deviceName}
                    </span>
                    <span className="text-xs font-mono text-zinc-500">
                      ({alert.ipAddress})
                    </span>
                    <SeverityBadge severity={alert.severity} size="sm" />
                    {isRecovery && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60">
                        <Wifi className="w-3 h-3" strokeWidth={1.75} />
                        {language === 'th' ? 'RECOVERY • ONLINE' : 'RECOVERY • UP'}
                      </span>
                    )}
                    {isDownAlert && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#FEF2F2] dark:bg-red-950/60 text-[#DC2626] dark:text-red-300 border border-red-200/70 dark:border-red-800/60">
                        <WifiOff className="w-3 h-3" strokeWidth={1.75} />
                        {language === 'th' ? 'OUTAGE • DOWN' : 'OUTAGE • DOWN'}
                      </span>
                    )}
                    {alert.status === 'unread' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#18181B] dark:bg-[#84CC16] text-white dark:text-[#18181B]">
                        {language === 'th' ? 'ใหม่' : 'NEW'}
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 font-medium leading-relaxed">
                    {alert.message}
                  </p>

                  {alert.details && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 font-mono bg-[#F6F7F9] dark:bg-zinc-800/60 p-2.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-800">
                      {alert.details}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400 mt-2.5 tabular-nums">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                      {alert.building} • {alert.location}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                      {new Date(alert.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {/* 1. ปุ่มหลัก: ดูว่าวันนั้นเกิดอะไรขึ้น และทำไมระบบถึงขึ้นแจ้งเตือน */}
                  <button
                    onClick={() => openIncidentDiagnosis(alert)}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title={language === 'th' ? 'ดูว่าวันนั้นเกิดอะไรขึ้น และทำไมระบบถึงขึ้นแจ้งเตือน (Incident Diagnostic)' : 'Inspect what happened on that day and why alerted'}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{isRecovery ? (language === 'th' ? 'สรุปการกู้คืน' : 'Recovery Details') : (language === 'th' ? 'สาเหตุแจ้งเตือน' : 'Why Alerted?')}</span>
                  </button>

                  {alert.status === 'unread' && (
                    <button
                      onClick={() => markAlertAsRead(alert.id)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#ECFCCB] dark:bg-lime-950/60 text-[#3F6212] dark:text-[#84CC16] border border-lime-300/70 dark:border-lime-800/60 hover:bg-lime-200/70 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      title="Mark as Read"
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{language === 'th' ? 'อ่านแล้ว' : 'Mark Read'}</span>
                    </button>
                  )}

                  <button
                    onClick={() => handleOpenDevice(alert)}
                    className="px-3 py-1.5 text-xs font-medium rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-[#18181B] dark:text-zinc-200 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title={language === 'th' ? 'ดูข้อมูลฮาร์ดแวร์และพอร์ตของอุปกรณ์' : 'Inspect device ports & telemetry'}
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                    <span>{language === 'th' ? 'อุปกรณ์' : 'Device'}</span>
                  </button>

                  <button
                    onClick={() => deleteAlert(alert.id)}
                    className="p-2 text-zinc-400 hover:text-[#DC2626] dark:hover:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-950/40 rounded-xl border border-transparent hover:border-red-200 dark:hover:border-red-900/60 transition-colors cursor-pointer"
                    title="Dismiss notification"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Inspect device modal */}
      {inspectedDeviceModal && matchedDevice && (
        <DeviceDetailModal
          device={matchedDevice}
          isOpen={inspectedDeviceModal}
          onClose={() => setInspectedDeviceModal(false)}
        />
      )}

      {/* Telegram Alert Guide Modal */}
      <TelegramAlertGuideModal
        isOpen={telegramGuideOpen}
        onClose={() => setTelegramGuideOpen(false)}
      />

      {/* Alert Status Guide Modal */}
      <AlertStatusGuideModal
        isOpen={isStatusGuideOpen}
        onClose={() => setIsStatusGuideOpen(false)}
      />
    </div>
  );
};
