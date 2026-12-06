import React, { useState, useRef, useMemo } from 'react';
import { Device, LogEntry } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  X,
  Activity,
  Cpu,
  HardDrive,
  Thermometer,
  Power,
  PowerOff,
  Radio,
  Save,
  RotateCcw,
  Clock,
  MapPin,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  Zap,
  Edit,
  Trash2,
  AlertTriangle,
  Bell,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { StatusBadge } from '../common/StatusBadge';
import { SeverityBadge } from '../common/SeverityBadge';
import { DeviceControlModal, ControlActionType } from '../control/DeviceControlModal';
import { EditDeviceModal } from './EditDeviceModal';
import { formatDeviceUptime } from '../../utils/formatters';

interface DeviceDetailModalProps {
  device: Device | null;
  isOpen: boolean;
  onClose: () => void;
  highlightedLog?: LogEntry | null;
}

export const DeviceDetailModal: React.FC<DeviceDetailModalProps> = ({
  device: initialDevice,
  isOpen,
  onClose,
  highlightedLog,
}) => {
  const { devices, logs, notifications, language, isDarkMode, deleteDevice, canManageNetwork, requireNetworkAdmin } = useApp();
  // Always resolve to the latest live device state from AppContext so reboots & metric changes reflect immediately
  const device = devices.find(d => d.id === initialDevice?.id) || initialDevice;
  const devicePorts = device?.ports ?? [];
  const [controlAction, setControlAction] = useState<{
    open: boolean;
    type: ControlActionType;
    portNumber?: number;
  }>({ open: false, type: 'ping' });

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);

  // Scrollable & Interactive Performance Telemetry State
  const [timeRange, setTimeRange] = useState<'1h' | '6h' | '24h' | '7d'>('24h');
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);
  const latencyScrollRef = useRef<HTMLDivElement>(null);
  const throughputScrollRef = useRef<HTMLDivElement>(null);

  // Generate historical timeline points based on selected time range
  const telemetryData = useMemo(() => {
    if (!device) return [];

    let labels: string[] = [];
    if (timeRange === '1h') {
      labels = ['-60m', '-55m', '-50m', '-45m', '-40m', '-35m', '-30m', '-25m', '-20m', '-15m', '-10m', '-5m', 'Now'];
    } else if (timeRange === '6h') {
      labels = ['-6h', '-5.5h', '-5h', '-4.5h', '-4h', '-3.5h', '-3h', '-2.5h', '-2h', '-1.5h', '-1h', '-30m', 'Now'];
    } else if (timeRange === '7d') {
      labels = ['7d', '6d', '5d', '4d', '3d', '2d', '1d', 'Now'];
    } else {
      // 24h: 25 hourly points from 00:00 to 24:00/Now
      labels = Array.from({ length: 25 }, (_, i) => {
        if (i === 24) return 'Now';
        return `${i.toString().padStart(2, '0')}:00`;
      });
    }

    const baseLat = device.status === 'down' ? 0 : Math.max(1.2, device.responseTime);
    const baseIn = Math.max(0, device.traffic?.in ?? 0);
    const baseOut = Math.max(0, device.traffic?.out ?? 0);
    const devChar = device.name.charCodeAt(0) || 65;

    return labels.map((label, idx) => {
      const progress = idx / (labels.length - 1);
      const diurnal = Math.sin((progress - 0.25) * Math.PI * 2) * 0.35 + 1;
      const noise = (((idx * 13 + devChar) % 17) - 8) / 35;

      const isOutageZone = device.status === 'down' && idx >= labels.length - 3;
      const lat = isOutageZone ? 0 : Math.max(0.8, Number((baseLat * (diurnal + noise)).toFixed(1)));
      const tin = Math.max(3, Math.round(baseIn * (diurnal + noise * 0.4)));
      const tout = Math.max(2, Math.round(baseOut * (diurnal * 0.95 + noise * 0.3)));

      return {
        index: idx,
        time: label,
        latency: lat,
        inbound: tin,
        outbound: tout,
        isDown: isOutageZone,
      };
    });
  }, [timeRange, device]);

  if (!isOpen || !device) return null;

  // Filter device specific logs
  const deviceLogs = logs.filter(
    l => l.deviceId === device.id || l.deviceName === device.name || l.ipAddress === device.ipAddress
  );

  // Filter device specific incident alerts
  const deviceAlerts = notifications.filter(
    n => n.deviceId === device.id || n.deviceName === device.name
  );

  const openControl = (type: ControlActionType, portNumber?: number) => {
    setControlAction({ open: true, type, portNumber });
  };

  const latencyVal = Math.max(1.2, device.responseTime);
  const trafficInVal = device.traffic?.in ?? 0;
  const trafficOutVal = device.traffic?.out ?? 0;
  const cpuVal = device.cpuUsage;
  const memVal = device.memoryUsage;

  const activeIndex = hoveredPointIndex !== null ? hoveredPointIndex : telemetryData.length - 1;
  const activeData = telemetryData[activeIndex] || telemetryData[telemetryData.length - 1];

  const scrollByAmount = (px: number) => {
    latencyScrollRef.current?.scrollBy({ left: px, behavior: 'smooth' });
    throughputScrollRef.current?.scrollBy({ left: px, behavior: 'smooth' });
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-zinc-950/60 backdrop-blur-xs overflow-y-auto">
        <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[#18181B] dark:bg-zinc-100 text-[#84CC16] dark:text-[#18181B]">
                <Activity className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-base font-bold text-[#18181B] dark:text-zinc-100">
                    {device.name}
                  </h3>
                  <StatusBadge status={device.status} size="sm" />
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono">
                  {device.model} • {device.type} • FW: {device.firmware}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Highlighted Log Banner (if opened from Audit Logs) */}
            {highlightedLog && (
              <div className="p-4 rounded-xl bg-[#ECFCCB]/50 dark:bg-[#84CC16]/10 border border-[#84CC16]/40 dark:border-[#84CC16]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 bg-[#84CC16] rounded-full shrink-0" />
                  <div>
                    <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#3F6212] dark:text-[#A3E635]">
                      {language === 'th' ? 'เหตุการณ์ที่เลือกตรวจสอบจาก Logs:' : 'Selected Audit Log Event:'} [{highlightedLog.actionType}]
                    </span>
                    <p className="text-sm font-semibold text-[#18181B] dark:text-zinc-100 mt-0.5">
                      {highlightedLog.description}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono text-zinc-500 shrink-0 tabular-nums">
                  {new Date(highlightedLog.timestamp).toLocaleString()}
                </span>
              </div>
            )}

            {/* Action Bar (Ping, Port control, Backup) */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#F6F7F9] dark:bg-zinc-800/50 border border-[#E4E4E7] dark:border-zinc-800">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B] dark:text-zinc-200">
                <Zap className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
                <span>{language === 'th' ? 'คำสั่งบริหารจัดการด่วน:' : 'Quick Actions:'}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="btn-control-ping"
                  onClick={() => openControl('ping')}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Radio className="w-3.5 h-3.5 text-[#84CC16] dark:text-[#4D7C0F]" strokeWidth={1.75} />
                  <span>{language === 'th' ? 'ทดสอบ Ping' : 'Ping Test'}</span>
                </button>

                <button
                  id="btn-control-backup"
                  onClick={() => openControl('backup')}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" strokeWidth={1.75} />
                  <span>{language === 'th' ? 'สำรอง Config' : 'Backup Config'}</span>
                </button>

                <button
                  id="btn-control-restore"
                  onClick={() => openControl('restore')}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
                  <span>{language === 'th' ? 'กู้คืน Config' : 'Restore Config'}</span>
                </button>
              </div>
            </div>

            {/* General Specs & Telemetry Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <span className="text-[11px] font-medium text-zinc-500">IP Address</span>
                <p className="text-sm font-mono font-bold text-[#18181B] dark:text-zinc-100 mt-1 tabular-nums">
                  {device.ipAddress}
                </p>
                <span className="text-[11px] font-mono text-zinc-400">Subnet: /24</span>
              </div>

              <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <span className="text-[11px] font-medium text-zinc-500">MAC Address</span>
                <p className="text-xs font-mono font-bold text-[#18181B] dark:text-zinc-100 mt-1.5 truncate">
                  {device.macAddress}
                </p>
                <span className="text-[11px] font-mono text-zinc-400">S/N: {device.serialNumber}</span>
              </div>

              <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <span className="text-[11px] font-medium text-zinc-500">Latency</span>
                <p className={`text-sm font-mono font-bold mt-1 tabular-nums ${device.status === 'down' ? 'text-red-600 dark:text-red-400' : 'text-[#4D7C0F] dark:text-[#A3E635]'}`}>
                  {device.status === 'down' ? 'Timed out' : `${device.responseTime} ms`}
                </p>
                <span className="text-[11px] font-mono text-zinc-400">ICMP Echo</span>
              </div>

              <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <span className="text-[11px] font-medium text-zinc-500">
                  {language === 'th' ? 'ระยะเวลาทำงาน (Uptime)' : 'Uptime'}
                </span>
                <p className={`text-sm font-mono font-bold mt-1 tabular-nums ${device.status === 'down' ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {formatDeviceUptime(device)}
                </p>
                <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                  {device.status === 'down' ? (language === 'th' ? 'หยุดทำงาน (Down)' : 'Down') : `Last: ${new Date(device.lastChecked).toLocaleTimeString()}`}
                </span>
              </div>
            </div>

            {/* Location & Placement */}
            <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/50 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <MapPin className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
                <span className="font-semibold text-[#18181B] dark:text-zinc-100">{device.building}</span>
                <span className="text-zinc-400">•</span>
                <span>{device.floor}</span>
                <span className="text-zinc-400">•</span>
                <span className="bg-white dark:bg-zinc-900 px-2.5 py-0.5 rounded-full border border-[#E4E4E7] dark:border-zinc-700 font-medium">
                  {device.location}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-mono tabular-nums">
                <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Checked: {new Date(device.lastChecked).toLocaleString()}</span>
              </div>
            </div>

            {/* System Resources (CPU, Memory, Storage, Temp) */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
                {language === 'th' ? 'ทรัพยากรฮาร์ดแวร์และอุณหภูมิ (Hardware Telemetry)' : 'Hardware Health & Telemetry'}
              </h4>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {/* CPU */}
                <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-zinc-500 flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
                      CPU
                    </span>
                    <span className="text-xs font-mono font-bold text-[#18181B] dark:text-zinc-100 tabular-nums">
                      {device.cpuUsage}%
                    </span>
                  </div>
                  <div className="mt-2.5 w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        device.cpuUsage > 80 ? 'bg-red-500' : device.cpuUsage > 60 ? 'bg-amber-500' : 'bg-[#84CC16]'
                      }`}
                      style={{ width: `${device.cpuUsage}%` }}
                    />
                  </div>
                </div>

                {/* Memory */}
                <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-zinc-500 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" strokeWidth={1.75} />
                      RAM
                    </span>
                    <span className="text-xs font-mono font-bold text-[#18181B] dark:text-zinc-100 tabular-nums">
                      {device.memoryUsage}%
                    </span>
                  </div>
                  <div className="mt-2.5 w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#18181B] dark:bg-zinc-300 transition-all duration-500"
                      style={{ width: `${device.memoryUsage}%` }}
                    />
                  </div>
                </div>

                {/* Storage */}
                <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-zinc-500 flex items-center gap-1.5">
                      <HardDrive className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
                      NVRAM
                    </span>
                    <span className="text-xs font-mono font-bold text-[#18181B] dark:text-zinc-100 tabular-nums">
                      {device.storageUsage}%
                    </span>
                  </div>
                  <div className="mt-2.5 w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${device.storageUsage}%` }}
                    />
                  </div>
                </div>

                {/* Temperature */}
                <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-zinc-500 flex items-center gap-1.5">
                      <Thermometer className="w-3.5 h-3.5 text-amber-500" strokeWidth={1.75} />
                      Thermal
                    </span>
                    <span className="text-xs font-mono font-bold text-[#18181B] dark:text-zinc-100 tabular-nums">
                      {device.temperature}°C
                    </span>
                  </div>
                  <div className="mt-2.5 w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        device.temperature > 50 ? 'bg-red-500' : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, (device.temperature / 70) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Performance Telemetry & Graphs */}
            <div className="space-y-3">
              {/* Header with Time Range & Scroll Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    {language === 'th' ? 'กราฟแสดงประสิทธิภาพของอุปกรณ์ (Performance Telemetry)' : 'Network Performance & Telemetry'}
                  </h4>
                  <span className="text-[10px] font-medium text-zinc-500 bg-[#F6F7F9] dark:bg-zinc-800 px-2.5 py-0.5 rounded-full border border-[#E4E4E7] dark:border-zinc-700">
                    {language === 'th' ? 'เลื่อนดูย้อนหลังได้' : 'Scrollable Timeline'}
                  </span>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                  {/* Time Range Selector */}
                  <div className="flex items-center rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 p-0.5 text-xs">
                    {(['1h', '6h', '24h', '7d'] as const).map(range => (
                      <button
                        key={range}
                        type="button"
                        onClick={() => {
                          setTimeRange(range);
                          setHoveredPointIndex(null);
                        }}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                          timeRange === range
                            ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B]'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100'
                        }`}
                      >
                        {range}
                      </button>
                    ))}
                  </div>

                  {/* Horizontal Scroll Navigation */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => scrollByAmount(-200)}
                      className="p-1.5 bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 rounded-xl cursor-pointer transition-colors"
                      title={language === 'th' ? 'เลื่อนดูช่วงเวลาก่อนหน้า' : 'Scroll Left (Earlier)'}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollByAmount(200)}
                      className="p-1.5 bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 rounded-xl cursor-pointer transition-colors"
                      title={language === 'th' ? 'เลื่อนดูช่วงเวลาถัดไป' : 'Scroll Right (Later)'}
                    >
                      <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              </div>

              {/* 2 Graphs Grid (Each with horizontal scroll capability) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. Response Time / Latency Graph */}
                <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-[#18181B] dark:text-zinc-200">
                        {language === 'th' ? 'การตอบสนอง (Latency)' : 'Response Time / Latency'}
                      </span>
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="text-xs text-zinc-400">
                          {activeData.time}:
                        </span>
                        <span className={`text-sm font-bold ${activeData.isDown ? 'text-red-600 dark:text-red-400' : 'text-[#4D7C0F] dark:text-[#A3E635]'}`}>
                          {activeData.isDown ? 'Timeout' : `${activeData.latency} ms`}
                        </span>
                      </div>
                    </div>

                    {/* Interactive Recharts Latency Graph */}
                    <div
                      ref={latencyScrollRef}
                      className="overflow-x-auto overflow-y-hidden pb-1 scrollbar-thin select-none"
                    >
                      <div className="min-w-[460px] w-full h-36">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={telemetryData}
                            margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                            onMouseMove={(state) => {
                              const rawIdx = state?.activeTooltipIndex;
                              const idx = typeof rawIdx === 'number' ? rawIdx : Number(rawIdx);
                              if (!Number.isNaN(idx) && idx >= 0 && idx < telemetryData.length) {
                                setHoveredPointIndex(idx);
                              }
                            }}
                            onMouseLeave={() => setHoveredPointIndex(null)}
                          >
                            <defs>
                              <linearGradient id={`modalLatGrad-${device.id}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#84CC16" stopOpacity={0.32} />
                                <stop offset="100%" stopColor="#84CC16" stopOpacity={0.02} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                              stroke={isDarkMode ? '#27272a' : '#e4e4e7'}
                            />
                            <XAxis
                              dataKey="time"
                              tick={{ fontSize: 10, fill: '#71717a', fontFamily: 'monospace' }}
                              tickLine={false}
                              axisLine={{ stroke: isDarkMode ? '#3f3f46' : '#e4e4e7' }}
                              minTickGap={22}
                            />
                            <YAxis
                              tick={{ fontSize: 10, fill: '#71717a', fontFamily: 'monospace' }}
                              tickLine={false}
                              axisLine={false}
                              unit="ms"
                              width={48}
                            />
                            <Tooltip
                              cursor={{ stroke: '#84CC16', strokeWidth: 1.5, strokeDasharray: '3 2' }}
                              content={({ active, payload, label }) => {
                                if (!active || !payload || !payload.length) return null;
                                const row = payload[0]?.payload as { latency: number; isDown: boolean } | undefined;
                                return (
                                  <div className="px-3 py-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-sm text-xs font-mono">
                                    <div className="text-[10px] text-zinc-400">{label}</div>
                                    <div className={`font-bold ${row?.isDown ? 'text-red-600' : 'text-[#4D7C0F] dark:text-[#A3E635]'}`}>
                                      {row?.isDown ? 'Timeout (Down)' : `${row?.latency} ms`}
                                    </div>
                                  </div>
                                );
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="latency"
                              stroke="#84CC16"
                              strokeWidth={2}
                              fill={`url(#modalLatGrad-${device.id})`}
                              activeDot={{ r: 4, fill: '#84CC16', stroke: '#ffffff', strokeWidth: 2 }}
                              isAnimationActive={false}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 pt-2 border-t border-[#E4E4E7]/70 dark:border-zinc-800 flex justify-between text-[11px] text-zinc-500 font-mono tabular-nums">
                    <span>{language === 'th' ? `สูงสุด: ${(Math.max(...telemetryData.map(d => d.latency))).toFixed(1)} ms` : `Peak: ${(Math.max(...telemetryData.map(d => d.latency))).toFixed(1)} ms`}</span>
                    <span className="text-[#4D7C0F] dark:text-[#A3E635] font-sans font-semibold">{language === 'th' ? 'เลื่อนเมาส์หรือคลิกเพื่อดูค่า' : 'Drag/Hover to inspect'}</span>
                  </div>
                </div>

                {/* 2. Bandwidth Throughput Graph */}
                <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-[#18181B] dark:text-zinc-200">
                        {language === 'th' ? 'ปริมาณข้อมูล (Throughput)' : 'Traffic Throughput'}
                      </span>
                      <div className="flex items-center gap-2 text-xs font-bold font-mono tabular-nums">
                        <span className="text-emerald-600 dark:text-emerald-400">IN: {activeData.inbound}M</span>
                        <span className="text-[#18181B] dark:text-zinc-300">OUT: {activeData.outbound}M</span>
                      </div>
                    </div>

                    {/* Interactive Recharts Throughput Graph */}
                    <div
                      ref={throughputScrollRef}
                      className="overflow-x-auto overflow-y-hidden pb-1 scrollbar-thin select-none"
                    >
                      <div className="min-w-[460px] w-full h-36">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={telemetryData}
                            margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
                            onMouseMove={(state) => {
                              const rawIdx = state?.activeTooltipIndex;
                              const idx = typeof rawIdx === 'number' ? rawIdx : Number(rawIdx);
                              if (!Number.isNaN(idx) && idx >= 0 && idx < telemetryData.length) {
                                setHoveredPointIndex(idx);
                              }
                            }}
                            onMouseLeave={() => setHoveredPointIndex(null)}
                          >
                            <defs>
                              <linearGradient id={`modalTrafGrad-${device.id}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#10b981" stopOpacity={0.28} />
                                <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                              </linearGradient>
                              <linearGradient id={`modalTrafOutGrad-${device.id}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={isDarkMode ? '#a1a1aa' : '#18181b'} stopOpacity={0.14} />
                                <stop offset="100%" stopColor={isDarkMode ? '#a1a1aa' : '#18181b'} stopOpacity={0.0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                              stroke={isDarkMode ? '#27272a' : '#e4e4e7'}
                            />
                            <XAxis
                              dataKey="time"
                              tick={{ fontSize: 10, fill: '#71717a', fontFamily: 'monospace' }}
                              tickLine={false}
                              axisLine={{ stroke: isDarkMode ? '#3f3f46' : '#e4e4e7' }}
                              minTickGap={22}
                            />
                            <YAxis
                              tick={{ fontSize: 10, fill: '#71717a', fontFamily: 'monospace' }}
                              tickLine={false}
                              axisLine={false}
                              unit="M"
                              width={48}
                            />
                            <Tooltip
                              cursor={{ stroke: '#10b981', strokeWidth: 1.5, strokeDasharray: '3 2' }}
                              content={({ active, payload, label }) => {
                                if (!active || !payload || !payload.length) return null;
                                const inVal = payload.find(p => p.dataKey === 'inbound')?.value;
                                const outVal = payload.find(p => p.dataKey === 'outbound')?.value;
                                return (
                                  <div className="px-3 py-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-sm text-xs font-mono space-y-0.5">
                                    <div className="text-[10px] text-zinc-400">{label}</div>
                                    <div className="font-bold text-emerald-600 dark:text-emerald-400">
                                      IN: {inVal} Mbps
                                    </div>
                                    <div className="font-bold text-[#18181B] dark:text-zinc-200">
                                      OUT: {outVal} Mbps
                                    </div>
                                  </div>
                                );
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="inbound"
                              stroke="#10b981"
                              strokeWidth={2}
                              fill={`url(#modalTrafGrad-${device.id})`}
                              activeDot={{ r: 4, fill: '#10b981', stroke: '#ffffff', strokeWidth: 2 }}
                              isAnimationActive={false}
                            />
                            <Area
                              type="monotone"
                              dataKey="outbound"
                              stroke={isDarkMode ? '#d4d4d8' : '#18181b'}
                              strokeWidth={1.75}
                              strokeDasharray="4 2"
                              fill={`url(#modalTrafOutGrad-${device.id})`}
                              activeDot={{ r: 3.5, fill: isDarkMode ? '#d4d4d8' : '#18181b', stroke: '#ffffff', strokeWidth: 2 }}
                              isAnimationActive={false}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 pt-2 border-t border-[#E4E4E7]/70 dark:border-zinc-800 flex justify-between text-[11px] text-zinc-500 font-mono tabular-nums">
                    <span className="flex items-center gap-2 font-sans font-medium">
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        IN
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#18181B] dark:text-zinc-300">
                        <span className="w-2 h-2 rounded-full bg-[#18181B] dark:bg-zinc-300" />
                        OUT
                      </span>
                    </span>
                    <span>Peak: {(Math.max(...telemetryData.map(d => d.inbound))).toFixed(0)} Mbps</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Ports Matrix Table */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {language === 'th' ? 'สถานะพอร์ตเชื่อมต่อ (Interface Ports)' : 'Interface Ports Matrix'}
                </h4>
                <span className="text-xs font-mono text-zinc-500 tabular-nums">
                  {devicePorts.filter(p => p.status === 'up').length}/{devicePorts.length} Up
                </span>
              </div>

              <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] dark:bg-zinc-800/60 text-zinc-500 uppercase tracking-wider text-[11px] font-semibold border-b border-[#E4E4E7] dark:border-zinc-800">
                    <tr>
                      <th className="py-3 px-3.5">Port</th>
                      <th className="py-3 px-3">Description</th>
                      <th className="py-3 px-3">Speed</th>
                      <th className="py-3 px-3">VLAN</th>
                      <th className="py-3 px-3">PoE</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800 bg-white dark:bg-zinc-900">
                    {devicePorts.map(port => (
                      <tr key={port.portNumber} className="hover:bg-[#F6F7F9]/80 dark:hover:bg-zinc-800/40">
                        <td className="py-2.5 px-3.5 font-mono font-semibold text-[#18181B] dark:text-zinc-100 tabular-nums">
                          #{port.portNumber}
                        </td>
                        <td className="py-2.5 px-3 text-zinc-700 dark:text-zinc-300">
                          {port.name}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-zinc-500 tabular-nums">
                          {port.speed}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#4D7C0F] dark:text-[#A3E635] tabular-nums">
                          VLAN {port.vlan}
                        </td>
                        <td className="py-2.5 px-3 text-zinc-500 font-mono tabular-nums">
                          {port.poeWatts ? `${port.poeWatts}W` : 'N/A'}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                              port.status === 'up'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                                : port.status === 'down'
                                ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800'
                                : 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                port.status === 'up'
                                  ? 'bg-emerald-500'
                                  : port.status === 'down'
                                  ? 'bg-red-500'
                                  : 'bg-zinc-400'
                              }`}
                            />
                            {port.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-right">
                          {port.status === 'up' ? (
                            <button
                              onClick={() => openControl('shutdown_port', port.portNumber)}
                              className="px-2.5 py-1 rounded-xl text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 border border-red-200 dark:border-red-900/60 transition-colors cursor-pointer"
                            >
                              Shutdown
                            </button>
                          ) : (
                            <button
                              onClick={() => openControl('enable_port', port.portNumber)}
                              className="px-2.5 py-1 rounded-xl text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 transition-colors cursor-pointer"
                            >
                              Enable
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Historical Event & Audit Trace */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
                {language === 'th' ? 'ประวัติเหตุการณ์และคำสั่ง (Device Event History)' : 'Device Event & Audit History'}
              </h4>

              <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800 overflow-hidden bg-white dark:bg-zinc-900">
                {deviceLogs.length === 0 ? (
                  <div className="p-4 text-center text-xs text-zinc-500">
                    ไม่มีประวัติเหตุการณ์ผิดปกติของอุปกรณ์นี้
                  </div>
                ) : (
                  deviceLogs.map(log => (
                    <div key={log.id} className="p-3.5 text-xs flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-[#18181B] dark:text-zinc-200">
                            {log.actionType}
                          </span>
                          <span className="text-[11px] text-zinc-400 font-mono">by {log.user}</span>
                        </div>
                        <p className="text-zinc-600 dark:text-zinc-400 mt-0.5">{log.description}</p>
                      </div>
                      <span className="text-[11px] text-zinc-400 shrink-0 font-mono tabular-nums">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Device Incident & Alert History */}
            {deviceAlerts.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-3 flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{language === 'th' ? `ประวัติการแจ้งเตือนของอุปกรณ์นี้ (${deviceAlerts.length} รายการ)` : `Device Incident Alerts (${deviceAlerts.length})`}</span>
                </h4>

                <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800 overflow-hidden bg-white dark:bg-zinc-900">
                  {deviceAlerts.map(alert => (
                    <div key={alert.id} className="p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5">
                        <SeverityBadge severity={alert.severity} size="sm" />
                        <span className="font-medium text-[#18181B] dark:text-zinc-200">{alert.message}</span>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-400 shrink-0 tabular-nums">
                        {new Date(alert.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 border-t border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!canManageNetwork) {
                    requireNetworkAdmin(language === 'th' ? 'แก้ไขอุปกรณ์' : 'edit device');
                    return;
                  }
                  setIsEditOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#18181B] dark:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 rounded-xl transition-colors cursor-pointer"
              >
                <Edit className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'th' ? 'แก้ไขอุปกรณ์' : 'Edit Device'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!canManageNetwork) {
                    requireNetworkAdmin(language === 'th' ? 'ลบอุปกรณ์' : 'delete device');
                    return;
                  }
                  setIsConfirmDeleteOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-xl transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'th' ? 'ลบอุปกรณ์' : 'Delete'}</span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer"
            >
              {language === 'th' ? 'ปิดหน้าต่าง' : 'Close Details'}
            </button>
          </div>
        </div>
      </div>

      {/* Delete Device Confirmation Dialog */}
      {isConfirmDeleteOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'ยืนยันการลบอุปกรณ์' : 'Confirm Device Deletion'}
                </h3>
                <p className="text-xs font-mono text-zinc-500">{device.name} ({device.ipAddress})</p>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {language === 'th'
                ? 'คุณแน่ใจหรือไม่ที่จะลบอุปกรณ์นี้ออกจากระบบ? แผนผังเครือข่ายและระบบมอนิเตอร์จะอัปเดตนำอุปกรณ์นี้ออกทันที'
                : 'Are you sure you want to delete this device? Network topology and monitoring dashboards will automatically update immediately.'}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E4E7] dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setIsConfirmDeleteOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                {language === 'th' ? 'ยกเลิก' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteDevice(device.id);
                  setIsConfirmDeleteOpen(false);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                <span>{language === 'th' ? 'ใช่, ลบอุปกรณ์' : 'Delete Device'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Device Modal */}
      {isEditOpen && (
        <EditDeviceModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          device={device}
        />
      )}

      {/* Embedded Device Control Modal */}
      {controlAction.open && (
        <DeviceControlModal
          device={device}
          actionType={controlAction.type}
          portNumber={controlAction.portNumber}
          isOpen={controlAction.open}
          onClose={() => setControlAction({ open: false, type: 'ping' })}
        />
      )}
    </>
  );
};
