import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { LogEntry, LogCategory, Device } from '../../types';
import { DeviceDetailModal } from '../devices/DeviceDetailModal';
import {
  FileText,
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Activity,
  ChevronRight as ChevronRightIcon,
  ShieldAlert,
  Bell,
  KeyRound,
  Layers,
  Send,
} from 'lucide-react';

type LogTab = 'event' | 'notification' | 'access' | 'all';

const resolveLogCategory = (entry: LogEntry): LogCategory => {
  if (entry.category) return entry.category;
  const combined = `${entry.actionType || ''} ${entry.description || ''}`.toLowerCase();
  if (
    combined.includes('notification') ||
    combined.includes('dispatch') ||
    combined.includes('telegram') ||
    combined.includes('email alert') ||
    combined.includes('recovery alert')
  ) {
    return 'notification';
  }
  if (
    combined.includes('login') ||
    combined.includes('logout') ||
    combined.includes('auth') ||
    combined.includes('user created') ||
    combined.includes('user updated') ||
    combined.includes('user deleted') ||
    combined.includes('user role') ||
    combined.includes('password')
  ) {
    return 'access';
  }
  return 'event';
};

export const LogsView: React.FC = () => {
  const {
    logs,
    devices,
    notifications,
    language,
    addToast,
    openIncidentDiagnosis,
    logRetentionDays,
  } = useApp();

  // Primary Category Tab (Event Logs / Notification Logs / User Access Logs / All)
  const [activeLogTab, setActiveLogTab] = useState<LogTab>('event');

  // Modal State for viewing Device Detail & Performance
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
  const [selectedLog, setSelectedLog] = useState<LogEntry | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Filters & Search for Audit Logs
  const [searchQuery, setSearchQuery] = useState('');
  const [actionTypeFilter, setActionTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateRangeFilter, setDateRangeFilter] = useState<'all' | 'today' | '7d' | '14d' | '30d'>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Enforce 30-day retention first & compute counts per category tab
  const retentionLogs = useMemo(() => {
    const now = Date.now();
    const maxRetentionCutoff = now - (logRetentionDays || 30) * 24 * 60 * 60 * 1000;
    return logs.filter(entry => {
      const entryTime = new Date(entry.timestamp).getTime();
      return isNaN(entryTime) || entryTime >= maxRetentionCutoff;
    });
  }, [logs, logRetentionDays]);

  const tabCounts = useMemo(() => {
    let event = 0;
    let notification = 0;
    let access = 0;
    retentionLogs.forEach(entry => {
      const cat = resolveLogCategory(entry);
      if (cat === 'event') event += 1;
      else if (cat === 'notification') notification += 1;
      else if (cat === 'access') access += 1;
    });
    return {
      all: retentionLogs.length,
      event,
      notification,
      access,
    };
  }, [retentionLogs]);

  // Filtered and sorted logs
  const filteredLogs = useMemo(() => {
    const now = Date.now();
    const maxRetentionCutoff = now - (logRetentionDays || 30) * 24 * 60 * 60 * 1000;

    return retentionLogs
      .filter(entry => {
        const entryTime = new Date(entry.timestamp).getTime();
        const entryCategory = resolveLogCategory(entry);

        // 0. Category Tab Filter
        if (activeLogTab !== 'all' && entryCategory !== activeLogTab) {
          return false;
        }

        // 1. Date Range Filter
        if (dateRangeFilter === 'today') {
          const entryDate = new Date(entry.timestamp).toDateString();
          const todayDate = new Date().toDateString();
          if (entryDate !== todayDate) return false;
        } else if (dateRangeFilter === '7d') {
          if (entryTime < now - 7 * 24 * 60 * 60 * 1000) return false;
        } else if (dateRangeFilter === '14d') {
          if (entryTime < now - 14 * 24 * 60 * 60 * 1000) return false;
        } else if (dateRangeFilter === '30d') {
          if (entryTime < maxRetentionCutoff) return false;
        }

        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchUser = entry.user.toLowerCase().includes(q);
          const matchDev = entry.deviceName ? entry.deviceName.toLowerCase().includes(q) : false;
          const matchIp = entry.ipAddress ? entry.ipAddress.toLowerCase().includes(q) : false;
          const matchDesc = entry.description.toLowerCase().includes(q);
          const matchAction = entry.actionType.toLowerCase().includes(q);
          const matchChannel = entry.channel ? entry.channel.toLowerCase().includes(q) : false;
          if (!matchUser && !matchDev && !matchIp && !matchDesc && !matchAction && !matchChannel) return false;
        }

        // Action type filter
        if (actionTypeFilter !== 'All') {
          const filterLower = actionTypeFilter.toLowerCase();
          const actionLower = entry.actionType.toLowerCase();
          const descLower = entry.description.toLowerCase();
          if (!actionLower.includes(filterLower) && !descLower.includes(filterLower)) {
            if (filterLower === 'alert' && (actionLower.includes('alarm') || actionLower.includes('down') || actionLower.includes('outage') || actionLower.includes('incident'))) {
              // matched
            } else if (filterLower === 'recovery' && (actionLower.includes('recover') || actionLower.includes('online'))) {
              // matched
            } else if (filterLower === 'port' && (actionLower.includes('interface') || actionLower.includes('port'))) {
              // matched
            } else if (filterLower === 'login' && (actionLower.includes('auth') || actionLower.includes('session') || actionLower.includes('logout'))) {
              // matched
            } else {
              return false;
            }
          }
        }

        // Status filter
        const entryStatus = (entry.status || entry.result || 'success').toLowerCase();
        if (statusFilter !== 'All') {
          if (statusFilter === 'pending' || statusFilter === 'in_progress') {
            if (entryStatus !== 'pending' && entryStatus !== 'in_progress') return false;
          } else if (entryStatus !== statusFilter) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        const timeA = new Date(a.timestamp).getTime();
        const timeB = new Date(b.timestamp).getTime();
        return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
      });
  }, [retentionLogs, activeLogTab, searchQuery, actionTypeFilter, statusFilter, dateRangeFilter, sortOrder, logRetentionDays]);

  // Paginated records
  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage) || 1;
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredLogs.slice(start, start + itemsPerPage);
  }, [filteredLogs, currentPage, itemsPerPage]);

  // Handle clicking on an individual log row to open device detail modal
  const handleOpenDeviceModal = (entry: LogEntry) => {
    let found = devices.find(
      d => (entry.deviceId && d.id === entry.deviceId) || d.name === entry.deviceName || d.ipAddress === entry.ipAddress
    );

    if (!found) {
      const devName = entry.deviceName || 'Network Device';
      found = {
        id: entry.deviceId || 'DEV-LOG',
        name: devName,
        type: devName.toLowerCase().includes('ap')
          ? 'Access Point'
          : devName.toLowerCase().includes('switch')
          ? 'Switch'
          : 'Router',
        ipAddress: entry.ipAddress || '192.168.1.1',
        macAddress: '00:1A:2B:3C:4D:5E',
        model: 'Enterprise Series',
        serialNumber: 'SN-FBA-LOG',
        firmware: 'v3.2.0',
        building: 'Building B',
        floor: 'FL2',
        location: 'Network Center',
        status: (entry.status === 'failed' || entry.result === 'failed') ? 'warning' : 'up',
        responseTime: 4.8,
        uptime: '99.95%',
        uptimeSeconds: 86400,
        lastChecked: new Date().toISOString(),
        traffic: { in: 125, out: 88 },
        cpuUsage: 35,
        memoryUsage: 48,
        storageUsage: 30,
        temperature: 38,
        ports: [
          { portNumber: 1, name: 'GigabitEthernet 1/0/1', status: 'up', speed: '1 Gbps', vlan: 10 },
          { portNumber: 2, name: 'GigabitEthernet 1/0/2', status: 'up', speed: '1 Gbps', vlan: 20 },
        ],
      };
    }

    setSelectedDevice(found);
    setSelectedLog(entry);
    setIsModalOpen(true);
  };

  // Open Incident Diagnosis Modal from Log entry
  const handleOpenDiagnosisFromLog = (entry: LogEntry) => {
    const match = notifications.find(
      n => (entry.deviceId && n.deviceId === entry.deviceId) ||
           (entry.deviceName && n.deviceName === entry.deviceName) ||
           (entry.ipAddress && n.ipAddress === entry.ipAddress)
    );

    if (match) {
      openIncidentDiagnosis(match);
    } else {
      const isFailed = entry.result === 'failed' || entry.status === 'failed';
      const isRecovery = entry.actionType.toLowerCase().includes('recover');
      openIncidentDiagnosis({
        id: 'ALT-' + entry.id,
        deviceId: entry.deviceId || 'DEV-LOG',
        deviceName: entry.deviceName || 'Network Device',
        deviceType: (entry.deviceName?.toLowerCase().includes('ap') ? 'Access Point' : 'Switch') as any,
        ipAddress: entry.ipAddress || '192.168.1.1',
        building: 'Building A (Academic Hall)',
        location: 'Central Network Operation',
        message: entry.description,
        severity: isRecovery ? 'recovery' : isFailed ? 'critical' : 'warning',
        alertType: isRecovery ? 'recovery' : isFailed ? 'down' : 'warning',
        status: 'unread',
        createdAt: entry.timestamp,
        details: `คำสั่ง: ${entry.actionType} | ผู้ดำเนินการ: ${entry.user} | ผลลัพธ์: ${entry.result.toUpperCase()}`,
        rootCause: `ตรวจพบบันทึกเหตุการณ์ ${entry.actionType} โดย ${entry.user}: ${entry.description}`,
        triggerMetric: {
          metricName: entry.actionType,
          actualValue: entry.result.toUpperCase(),
          threshold: 'Execution Policy Baseline',
          status: isRecovery ? 'normal' : isFailed ? 'critical' : 'warning',
        },
        incidentTimeline: [
          {
            time: new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            title: `บันทึกคำสั่ง ${entry.actionType}`,
            description: entry.description,
            type: isRecovery ? 'recovery' : isFailed ? 'trigger' : 'normal',
          },
        ],
        userImpact: isFailed ? 'อาจส่งผลกระทบต่อความเสถียรของพอร์ตหรืออุปกรณ์ที่เกี่ยวข้อง' : 'ไม่มีผลกระทบต่อความต่อเนื่องของระบบ',
        recommendedAction: 'ตรวจสอบสถานะพอร์ตและบันทึก Audit Trail ของระบบตามมาตรฐาน 30 วัน',
      });
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['Timestamp', 'Category', 'Channel', 'User', 'Action Type', 'Device Name', 'IP Address', 'Status', 'Description'];
    const rows = filteredLogs.map(l => [
      `"${l.timestamp}"`,
      `"${resolveLogCategory(l).toUpperCase()}"`,
      `"${l.channel || '-'}"`,
      `"${l.user}"`,
      `"${l.actionType}"`,
      `"${l.deviceName || ''}"`,
      `"${l.ipAddress || ''}"`,
      `"${l.status || l.result || 'success'}"`,
      `"${l.description.replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `fba-${activeLogTab}-logs-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addToast({
      title: language === 'th' ? 'ส่งออก Audit Logs สำเร็จ' : 'Audit Logs Exported',
      message: `ส่งออกข้อมูลประวัติ ${filteredLogs.length} รายการเป็นไฟล์ CSV เรียบร้อยแล้ว`,
      type: 'success',
    });
  };

  // Export JSON
  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(filteredLogs, null, 2));
    const link = document.createElement('a');
    link.setAttribute('href', dataStr);
    link.setAttribute('download', `fba-${activeLogTab}-logs-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addToast({
      title: language === 'th' ? 'ส่งออก JSON สำเร็จ' : 'JSON Exported',
      message: `ส่งออกข้อมูลประวัติ ${filteredLogs.length} รายการเป็นไฟล์ JSON เรียบร้อยแล้ว`,
      type: 'success',
    });
  };

  const categoryTabs: {
    id: LogTab;
    labelEn: string;
    labelTh: string;
    descTh: string;
    descEn: string;
    count: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'event',
      labelEn: 'Event Logs',
      labelTh: 'Event Logs (เหตุการณ์ระบบ)',
      descTh: 'สถานะ Up / Down, พอร์ต, คอนฟิก',
      descEn: 'Up/Down events, ports, configs',
      count: tabCounts.event,
      icon: <Activity className="w-4 h-4" />,
    },
    {
      id: 'notification',
      labelEn: 'Notification Logs',
      labelTh: 'Notification Logs (ประวัติแจ้งเตือน)',
      descTh: 'การส่ง Telegram / Email / Recovery',
      descEn: 'Telegram / Email / Recovery dispatch',
      count: tabCounts.notification,
      icon: <Bell className="w-4 h-4" />,
    },
    {
      id: 'access',
      labelEn: 'User Access Logs',
      labelTh: 'User Access Logs (การเข้าใช้งาน)',
      descTh: 'Login / Logout / จัดการสิทธิ์ผู้ใช้',
      descEn: 'Login / Logout / Account audit',
      count: tabCounts.access,
      icon: <KeyRound className="w-4 h-4" />,
    },
    {
      id: 'all',
      labelEn: 'All Logs',
      labelTh: 'ทั้งหมด (All Logs)',
      descTh: 'รวมบันทึกทุกหมวดหมู่',
      descEn: 'Combined audit trail',
      count: tabCounts.all,
      icon: <Layers className="w-4 h-4" />,
    },
  ];

  const getCategoryBadge = (cat: LogCategory) => {
    if (cat === 'notification') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#ECFCCB] text-[#3F6212] border border-lime-300/60 dark:bg-lime-950/60 dark:text-[#84CC16] dark:border-lime-800/60">
          <Send className="w-2.5 h-2.5" strokeWidth={1.75} />
          NOTIFY
        </span>
      );
    }
    if (cat === 'access') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-zinc-100 text-[#18181B] border border-[#E4E4E7] dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700">
          <KeyRound className="w-2.5 h-2.5" strokeWidth={1.75} />
          ACCESS
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#F6F7F9] text-zinc-600 border border-[#E4E4E7] dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700">
        <Activity className="w-2.5 h-2.5" strokeWidth={1.75} />
        EVENT
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Title: อยู่ข้างล่างเมื่ออยู่ในโทรศัพท์ (Mobile only, on Desktop it is in Header) */}
        <div className="lg:hidden">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-zinc-100 tracking-tight">
            {language === 'th' ? 'ประวัติการทำงานของระบบ (Audit Logs)' : 'Audit Logs & History'}
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {language === 'th'
              ? 'แยกหมวดหมู่ Event Logs, Notification Logs และ User Access Logs ย้อนหลัง 30 วัน'
              : 'Separated into Event, Notification, and User Access logs (30-day retention).'}
          </p>
        </div>

        {/* Export Buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto ml-auto lg:ml-0">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-[#18181B] dark:text-zinc-200 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handleExportJSON}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-[#18181B] dark:text-zinc-200 transition-colors cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* 3 Primary Log Category Tabs + All Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {categoryTabs.map(tab => {
          const isActive = activeLogTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveLogTab(tab.id);
                setActionTypeFilter('All');
                setCurrentPage(1);
              }}
              className={`p-4 text-left rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                isActive
                  ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B] border-[#18181B] dark:border-zinc-100'
                  : 'bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-200 border-[#E4E4E7] dark:border-zinc-800 hover:bg-[#F6F7F9]/80 dark:hover:bg-zinc-800/60'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={isActive ? 'text-[#84CC16] dark:text-[#4D7C0F]' : 'text-[#65A30D] dark:text-[#84CC16]'}>
                    {tab.icon}
                  </span>
                  <span className="text-xs font-semibold truncate">
                    {language === 'th' ? tab.labelTh : tab.labelEn}
                  </span>
                </div>
                <p
                  className={`text-[11px] mt-1 truncate ${
                    isActive ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {language === 'th' ? tab.descTh : tab.descEn}
                </p>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums shrink-0 ${
                  isActive
                    ? 'bg-white/15 dark:bg-black/10 text-white dark:text-[#18181B]'
                    : 'bg-[#F6F7F9] dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-[#E4E4E7] dark:border-zinc-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 30-Day Log Retention Policy Notice Banner */}
      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 bg-[#ECFCCB] dark:bg-lime-950/60 text-[#3F6212] dark:text-[#84CC16] flex items-center justify-center shrink-0 rounded-xl">
            <Clock className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#18181B] dark:text-zinc-100 text-sm">
                {language === 'th' ? 'นโยบายการจัดเก็บ Logs: 30 วันที่ผ่านมา (30-Day Retention Policy)' : 'Audit Logs Retention Policy: 30 Days'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-300 font-semibold text-[10px] border border-emerald-200/70 dark:border-emerald-800/60">
                ACTIVE • 30 DAYS RETENTION
              </span>
            </div>
            <p className="text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              {language === 'th'
                ? 'ระบบแยกจัดเก็บ Event Logs, Notification Logs และ User Access Logs ย้อนหลัง 30 วันล่าสุดตามข้อกำหนดความปลอดภัยของมหาวิทยาลัย'
                : 'System retains Event, Notification, and User Access logs for the past 30 days per university security baseline.'}
            </p>
          </div>
        </div>

        {/* Date Filter Quick Buttons within 30-day window */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <span className="text-[11px] text-zinc-400 font-semibold uppercase tracking-wider mr-1 hidden sm:inline">
            {language === 'th' ? 'กรอบเวลา:' : 'Window:'}
          </span>
          {[
            { id: 'all', labelTh: 'ทั้งหมด (30 วัน)', labelEn: 'All (30d)' },
            { id: 'today', labelTh: 'วันนี้', labelEn: 'Today' },
            { id: '7d', labelTh: '7 วัน', labelEn: '7 Days' },
            { id: '14d', labelTh: '14 วัน', labelEn: '14 Days' },
            { id: '30d', labelTh: '30 วัน', labelEn: '30 Days' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setDateRangeFilter(tab.id as any);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer border ${
                dateRangeFilter === tab.id
                  ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B] border-[#18181B] dark:border-zinc-100'
                  : 'bg-[#F6F7F9] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-[#E4E4E7] dark:border-zinc-700 hover:bg-zinc-200/70 dark:hover:bg-zinc-700'
              }`}
            >
              {language === 'th' ? tab.labelTh : tab.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search bar */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" strokeWidth={1.75} />
            <input
              type="text"
              placeholder={
                activeLogTab === 'notification'
                  ? language === 'th'
                    ? 'ค้นหา Telegram, Email, อุปกรณ์...'
                    : 'Search Telegram, Email, device...'
                  : activeLogTab === 'access'
                  ? language === 'th'
                    ? 'ค้นหาชื่อผู้ใช้, Login, Logout...'
                    : 'Search user, Login, Logout...'
                  : language === 'th'
                  ? 'ค้นหาผู้ใช้, คำสั่ง, อุปกรณ์, หรือ IP...'
                  : 'Search user, action, device, IP...'
              }
              value={searchQuery}
              onChange={e => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-10 pr-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/80 text-[#18181B] dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-[#18181B] dark:focus:border-[#84CC16] transition-colors"
            />
          </div>

          {/* Action Type Filter */}
          <div>
            <select
              value={actionTypeFilter}
              onChange={e => {
                setActionTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/80 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] font-medium cursor-pointer"
            >
              <option value="All">{language === 'th' ? 'ทุกประเภทเหตุการณ์ (All Actions)' : 'All Actions'}</option>
              {(activeLogTab === 'event' || activeLogTab === 'all') && (
                <>
                  <option value="Alert">{language === 'th' ? 'Device Down / Outage (อุปกรณ์ล่ม)' : 'Device Down / Outage'}</option>
                  <option value="Recovery">{language === 'th' ? 'Device Recovered (กลับมาออนไลน์)' : 'Device Recovered (UP)'}</option>
                  <option value="Reboot">{language === 'th' ? 'Device Reboot (รีสตาร์ทอุปกรณ์)' : 'Device Reboot'}</option>
                  <option value="Port">{language === 'th' ? 'Port Enable / Shutdown (เปิด/ปิดพอร์ต)' : 'Port Enable / Shutdown'}</option>
                  <option value="Ping">{language === 'th' ? 'Ping Diagnostic (ทดสอบ Ping)' : 'Ping Diagnostic'}</option>
                  <option value="Backup">{language === 'th' ? 'Config Backup (สำรอง Config)' : 'Config Backup'}</option>
                  <option value="Channel">{language === 'th' ? 'Wi-Fi Channel Change (เปลี่ยนช่องสัญญาณ)' : 'Wi-Fi Channel Change'}</option>
                </>
              )}
              {(activeLogTab === 'notification' || activeLogTab === 'all') && (
                <>
                  <option value="Critical">{language === 'th' ? 'Critical Alert Dispatch (แจ้งเตือนวิกฤต)' : 'Critical Alert Dispatch'}</option>
                  <option value="Warning">{language === 'th' ? 'Warning Alert Dispatch (แจ้งเตือนภัย)' : 'Warning Alert Dispatch'}</option>
                  <option value="Recovery">{language === 'th' ? 'Recovery Alert Dispatch (แจ้งเตือนกู้คืน)' : 'Recovery Alert Dispatch'}</option>
                  <option value="Telegram">{language === 'th' ? 'Telegram Channel (ส่งผ่าน Telegram)' : 'Telegram Channel'}</option>
                  <option value="Email">{language === 'th' ? 'Email Channel (ส่งผ่าน Email)' : 'Email Channel'}</option>
                </>
              )}
              {(activeLogTab === 'access' || activeLogTab === 'all') && (
                <>
                  <option value="Login">{language === 'th' ? 'User Login (เข้าสู่ระบบ)' : 'User Login'}</option>
                  <option value="Logout">{language === 'th' ? 'User Logout (ออกจากระบบ)' : 'User Logout'}</option>
                  <option value="Role">{language === 'th' ? 'User Role / Account (จัดการสิทธิ์)' : 'User Role / Account'}</option>
                </>
              )}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/80 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] font-medium cursor-pointer"
            >
              <option value="All">{language === 'th' ? 'ทุกผลลัพธ์ (All Status)' : 'All Status'}</option>
              <option value="success">{language === 'th' ? 'Success (สำเร็จ)' : 'Success'}</option>
              <option value="failed">{language === 'th' ? 'Failed (ล้มเหลว)' : 'Failed'}</option>
              <option value="pending">{language === 'th' ? 'Pending (รอดำเนินการ)' : 'Pending'}</option>
            </select>
          </div>

          {/* Sort order toggle */}
          <div>
            <button
              onClick={() => setSortOrder(prev => (prev === 'desc' ? 'asc' : 'desc'))}
              className="w-full flex items-center justify-between px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/80 text-[#18181B] dark:text-zinc-200 font-medium hover:bg-zinc-200/70 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
            >
              <span>{sortOrder === 'desc' ? (language === 'th' ? 'เวลา: ใหม่ไปเก่า' : 'Newest first') : (language === 'th' ? 'เวลา: เก่าไปใหม่' : 'Oldest first')}</span>
              <ArrowUpDown className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-500 pt-2.5 border-t border-[#E4E4E7] dark:border-zinc-800">
          <span className="tabular-nums">
            {language === 'th' ? 'พบบันทึกในหมวดนี้' : 'Found'} <b className="text-[#18181B] dark:text-zinc-100">{filteredLogs.length}</b> {language === 'th' ? 'รายการ' : 'logs'}
          </span>
          {(searchQuery || actionTypeFilter !== 'All' || statusFilter !== 'All') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setActionTypeFilter('All');
                setStatusFilter('All');
                setCurrentPage(1);
              }}
              className="text-[#18181B] dark:text-[#84CC16] hover:underline font-semibold text-xs cursor-pointer"
            >
              {language === 'th' ? 'ล้างตัวกรอง' : 'Clear Filters'}
            </button>
          )}
        </div>
      </div>

      {/* Logs Table with Individual Row Click Support */}
      <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F7F9] dark:bg-zinc-800/70 text-zinc-500 dark:text-zinc-400 text-[11px] uppercase tracking-wider border-b border-[#E4E4E7] dark:border-zinc-800">
              <tr>
                <th className="py-3 px-4 font-semibold">TIMESTAMP</th>
                {activeLogTab === 'all' && <th className="py-3 px-3 font-semibold">{language === 'th' ? 'หมวดหมู่' : 'CATEGORY'}</th>}
                {activeLogTab === 'notification' && <th className="py-3 px-3 font-semibold">{language === 'th' ? 'ช่องทาง' : 'CHANNEL'}</th>}
                <th className="py-3 px-3 font-semibold">{language === 'th' ? 'ผู้ดำเนินการ' : 'USER'}</th>
                <th className="py-3 px-3 font-semibold">{language === 'th' ? 'เหตุการณ์ / คำสั่ง' : 'ACTION'}</th>
                <th className="py-3 px-3 font-semibold">{language === 'th' ? 'อุปกรณ์ / ระบบ' : 'DEVICE / SYSTEM'}</th>
                <th className="py-3 px-3 font-semibold">IP ADDRESS</th>
                <th className="py-3 px-3 font-semibold">{language === 'th' ? 'ผลลัพธ์' : 'STATUS'}</th>
                <th className="py-3 px-4 font-semibold">{language === 'th' ? 'รายละเอียด' : 'DESCRIPTION'}</th>
                <th className="py-3 px-4 text-right whitespace-nowrap font-semibold">{language === 'th' ? 'การจัดการ' : 'ACTION'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] dark:divide-zinc-800">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={activeLogTab === 'all' || activeLogTab === 'notification' ? 9 : 8} className="py-12 text-center text-zinc-400">
                    {language === 'th' ? 'ไม่พบบันทึกที่ตรงกับเงื่อนไขในหมวดหมู่นี้' : 'No logs match the criteria in this category'}
                  </td>
                </tr>
              ) : (
                paginatedLogs.map(entry => {
                  const entryStatus = (entry.status || entry.result || 'success').toLowerCase();
                  const isSuccess = entryStatus === 'success';
                  const isFailed = entryStatus === 'failed';
                  const entryCat = resolveLogCategory(entry);
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => {
                        if (entryCat !== 'access') handleOpenDeviceModal(entry);
                      }}
                      className={`hover:bg-[#F6F7F9]/80 dark:hover:bg-zinc-800/50 transition-colors group ${
                        entryCat !== 'access' ? 'cursor-pointer' : ''
                      }`}
                      title={
                        entryCat !== 'access'
                          ? language === 'th'
                            ? `คลิกเพื่อเปิดดูรายละเอียดและประสิทธิภาพของ ${entry.deviceName || 'อุปกรณ์'}`
                            : `Click to view performance of ${entry.deviceName || 'device'}`
                          : undefined
                      }
                    >
                      <td className="py-3.5 px-4 tabular-nums text-xs text-zinc-500 whitespace-nowrap">
                        {new Date(entry.timestamp).toLocaleString()}
                      </td>

                      {activeLogTab === 'all' && (
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {getCategoryBadge(entryCat)}
                        </td>
                      )}

                      {activeLogTab === 'notification' && (
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#ECFCCB] text-[#3F6212] border border-lime-300/60 dark:bg-lime-950/50 dark:text-[#84CC16] dark:border-lime-800/60">
                            <Send className="w-2.5 h-2.5" strokeWidth={1.75} />
                            {entry.channel || 'Telegram + Email'}
                          </span>
                        </td>
                      )}

                      <td className="py-3.5 px-3 font-medium text-[#18181B] dark:text-zinc-200">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.75} />
                          <span>{entry.user}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-200 border border-[#E4E4E7] dark:border-zinc-700">
                          {entry.actionType}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-[#18181B] dark:text-zinc-100 group-hover:text-[#3F6212] dark:group-hover:text-[#84CC16] transition-colors">
                        {entry.deviceName || 'FBA-NOC-Portal'}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {entry.ipAddress || '-'}
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                            isSuccess
                              ? 'bg-[#ECFDF5] text-[#059669] border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60'
                              : isFailed
                              ? 'bg-[#FEF2F2] text-[#DC2626] border-red-200/70 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800/60'
                              : 'bg-[#FFFBEB] text-[#D97706] border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/60'
                          }`}
                        >
                          {isSuccess ? (
                            <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
                          ) : isFailed ? (
                            <XCircle className="w-3 h-3" strokeWidth={1.75} />
                          ) : (
                            <Clock className="w-3 h-3 animate-spin" strokeWidth={1.75} />
                          )}
                          <span>{isSuccess ? 'SUCCESS' : isFailed ? 'FAILED' : 'PENDING'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-300 max-w-sm truncate text-xs" title={entry.description}>
                        {entry.description}
                      </td>

                      {/* Quick Buttons: Diagnosis & Performance */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {entryCat === 'access' ? (
                          <span className="text-[11px] text-zinc-400">
                            {language === 'th' ? 'บันทึกการเข้าใช้' : 'Access Record'}
                          </span>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={e => {
                                e.stopPropagation();
                                handleOpenDiagnosisFromLog(entry);
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-xl bg-[#FEF2F2] hover:bg-red-100 text-[#DC2626] dark:bg-red-950/60 dark:hover:bg-red-900/60 dark:text-red-300 border border-red-200/80 dark:border-red-900/60 transition-colors inline-flex items-center gap-1 cursor-pointer"
                              title={language === 'th' ? 'ดูว่าวันนั้นเกิดอะไรขึ้น และทำไมระบบถึงขึ้นแจ้งเตือน' : 'Inspect what happened on that day and why alerted'}
                            >
                              <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444]" strokeWidth={1.75} />
                              <span>{language === 'th' ? 'สาเหตุ' : 'Diagnosis'}</span>
                            </button>

                            <button
                              onClick={e => {
                                e.stopPropagation();
                                handleOpenDeviceModal(entry);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors inline-flex items-center gap-1 cursor-pointer"
                              title={language === 'th' ? `ดูรายละเอียดและประสิทธิภาพของ ${entry.deviceName || 'อุปกรณ์'}` : `View details & performance of ${entry.deviceName || 'device'}`}
                            >
                              <Activity className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>{language === 'th' ? 'ประสิทธิภาพ' : 'Performance'}</span>
                              <ChevronRightIcon className="w-3 h-3" strokeWidth={1.75} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 tabular-nums">
          <span className="text-xs text-zinc-500">
            {language === 'th' ? 'หน้า' : 'Page'} {currentPage} / {totalPages} (
            {filteredLogs.length} {language === 'th' ? 'รายการ' : 'total'})
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      {/* Device Detail & Performance Modal */}
      <DeviceDetailModal
        device={selectedDevice}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedLog(null);
        }}
        highlightedLog={selectedLog}
      />
    </div>
  );
};
