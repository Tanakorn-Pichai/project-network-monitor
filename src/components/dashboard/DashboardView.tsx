import React, { useState, useRef, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Server,
  CheckCircle2,
  XCircle,
  Wifi,
  Bell,
  Activity,
  ArrowUpRight,
  RefreshCw,
  Clock,
  Radio,
  Zap,
  Layers,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  HardDrive,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { StatusBadge } from '../common/StatusBadge';
import { SeverityBadge } from '../common/SeverityBadge';
import { DayStabilityModal, DayStabilityRecord } from './DayStabilityModal';

export const DashboardView: React.FC = () => {
  const {
    devices,
    accessPoints,
    notifications,
    unreadAlertCount,
    setCurrentView,
    setSelectedDeviceId,
    setDeviceFilter,
    refreshMockData,
    isRefreshing,
    language,
    isDarkMode,
    openIncidentDiagnosis,
  } = useApp();

  const [activeTrafficTab, setActiveTrafficTab] = useState<'24h' | '7d' | '30d'>('24h');

  // 30-Day Stability Day Detail Modal State
  const [selectedStabilityDay, setSelectedStabilityDay] = useState<DayStabilityRecord | null>(null);
  const [isStabilityModalOpen, setIsStabilityModalOpen] = useState(false);

  // Calculations
  const totalDevices = devices.length;
  const onlineDevices = devices.filter(d => d.status === 'up').length;
  const offlineDevices = devices.filter(d => d.status === 'down').length;
  const warningDevices = devices.filter(d => d.status === 'warning').length;
  const apDevices = devices.filter(d => d.type === 'Access Point');
  const apSource = apDevices.length > 0 ? apDevices : accessPoints;
  const totalAPs = apSource.length;
  const onlineAPs = apSource.filter(ap => ap.status === 'up').length;
  const offlineAPs = apSource.filter(ap => ap.status === 'down').length;
  const warningAPs = apSource.filter(ap => ap.status === 'warning').length;
  const totalApClients = accessPoints.reduce((acc, ap) => acc + ap.clientsCount, 0);
  const upRate = ((onlineDevices / Math.max(1, totalDevices)) * 100).toFixed(1);
  const downRate = (((offlineDevices + warningDevices) / Math.max(1, totalDevices)) * 100).toFixed(1);

  // Problematic devices
  const problematicDevices = devices.filter(d => d.status !== 'up');

  // Recent 5 alerts
  const recentAlerts = notifications.slice(0, 5);

  // Average latency of online devices
  const avgLatency = (
    devices.filter(d => d.status === 'up').reduce((acc, d) => acc + d.responseTime, 0) /
    Math.max(1, onlineDevices)
  ).toFixed(1);

  // Total Traffic
  const totalTrafficIn = devices.reduce((acc, d) => acc + (d.traffic?.in ?? 0), 0).toFixed(1);
  const totalTrafficOut = devices.reduce((acc, d) => acc + (d.traffic?.out ?? 0), 0).toFixed(1);

  // Target devices for topology hierarchy cards (ปุ่มกดไปหาอุปกรณ์ได้ทันที)
  const gatewayDevice = useMemo(() => {
    return devices.find(d => d.name === 'Core-Router-01') || devices.find(d => d.type === 'Router') || devices[0];
  }, [devices]);

  const coreSwitchDevice = useMemo(() => {
    return devices.find(d => d.name === 'Core-Switch-01') || devices.find(d => d.type === 'Switch' && d.name.toLowerCase().includes('core')) || devices.find(d => d.type === 'Switch');
  }, [devices]);

  const warningDistSwitch = useMemo(() => {
    return devices.find(d => d.type === 'Switch' && d.status === 'warning') ||
           devices.find(d => d.type === 'Switch' && d.name.toLowerCase().includes('dist')) ||
           devices.find(d => d.type === 'Switch');
  }, [devices]);

  const offlineApDevice = useMemo(() => {
    return devices.find(d => d.type === 'Access Point' && d.status === 'down') ||
           devices.find(d => d.type === 'Access Point' && d.status === 'warning') ||
           devices.find(d => d.type === 'Access Point');
  }, [devices]);

  const handleJumpToDevice = (typeFilter: string) => {
    setSelectedDeviceId(null);
    setDeviceFilter({ type: typeFilter });
    setCurrentView('devices');
  };

  // Top-right corner indicators for metric cards (dismissible upon click)
  const [dismissedDots, setDismissedDots] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('fba_dismissed_metric_dots');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const dismissDot = (key: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setDismissedDots(prev => {
      const updated = { ...prev, [key]: true };
      try {
        localStorage.setItem('fba_dismissed_metric_dots', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const resetAllDots = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setDismissedDots({});
    try {
      localStorage.removeItem('fba_dismissed_metric_dots');
    } catch {}
  };

  // Scrollable & Interactive Dashboard Telemetry
  const [dashTimeRange, setDashTimeRange] = useState<'1h' | '6h' | '24h' | '7d'>('24h');
  const [selectedLatencyTarget, setSelectedLatencyTarget] = useState<string>('per-device');
  const [hoveredLatIndex, setHoveredLatIndex] = useState<number | null>(null);
  const [hoveredDeviceLatIndex, setHoveredDeviceLatIndex] = useState<number | null>(null);
  const [hoveredTrafficIndex, setHoveredTrafficIndex] = useState<number | null>(null);
  const dashLatScrollRef = useRef<HTMLDivElement>(null);
  const dashTrafficScrollRef = useRef<HTMLDivElement>(null);

  // Per-device live Latency comparison dataset for Dashboard BarChart
  const perDeviceLatencyData = useMemo(() => {
    return devices.map(d => ({
      id: d.id,
      name: d.name,
      shortName: d.name.length > 12 ? `${d.name.slice(0, 11)}…` : d.name,
      ip: d.ipAddress,
      type: d.type,
      status: d.status,
      latency: d.status === 'down' ? 0 : d.responseTime,
    }));
  }, [devices]);

  const selectedLatencyDevice = useMemo(() => {
    if (selectedLatencyTarget === 'per-device' || selectedLatencyTarget === 'network') return null;
    return devices.find(d => d.id === selectedLatencyTarget) || null;
  }, [devices, selectedLatencyTarget]);

  // Simulated historical points based on selected range (supports Network Avg & specific device)
  const dashTelemetryData = useMemo(() => {
    let labels: string[] = [];
    if (dashTimeRange === '1h') {
      labels = ['-60m', '-55m', '-50m', '-45m', '-40m', '-35m', '-30m', '-25m', '-20m', '-15m', '-10m', '-5m', 'Now'];
    } else if (dashTimeRange === '6h') {
      labels = ['-6h', '-5.5h', '-5h', '-4.5h', '-4h', '-3.5h', '-3h', '-2.5h', '-2h', '-1.5h', '-1h', '-30m', 'Now'];
    } else if (dashTimeRange === '7d') {
      labels = ['Day -7', 'Day -6', 'Day -5', 'Day -4', 'Day -3', 'Day -2', 'Day -1', 'Yesterday', 'Today', 'Now'];
    } else {
      labels = Array.from({ length: 25 }, (_, i) => {
        if (i === 24) return 'Now';
        return `${i.toString().padStart(2, '0')}:00`;
      });
    }

    const baseLat = selectedLatencyDevice
      ? selectedLatencyDevice.status === 'down'
        ? 0
        : Math.max(1.0, selectedLatencyDevice.responseTime)
      : Number(avgLatency) || 3.2;
    const seed = selectedLatencyDevice ? selectedLatencyDevice.name.charCodeAt(0) || 65 : 5;
    const baseIn = Number(totalTrafficIn) || 140;
    const baseOut = Number(totalTrafficOut) || 95;

    return labels.map((label, idx) => {
      const progress = idx / (labels.length - 1);
      const dayFactor = Math.sin((progress - 0.22) * Math.PI * 2) * 0.45 + 1;
      const noise = (((idx * 17 + seed) % 19) - 9) / 38;

      const isOutageZone = Boolean(selectedLatencyDevice && selectedLatencyDevice.status === 'down' && idx >= labels.length - 3);
      const lat = isOutageZone
        ? 0
        : Number(Math.max(0.8, (baseLat || 3.0) * (dayFactor + noise)).toFixed(1));
      const tin = Math.max(30, Math.round(baseIn * (dayFactor + noise * 0.5)));
      const tout = Math.max(20, Math.round(baseOut * (dayFactor * 0.9 + noise * 0.4)));

      return {
        index: idx,
        time: label,
        latency: lat,
        isDown: isOutageZone,
        inbound: tin,
        outbound: tout,
      };
    });
  }, [dashTimeRange, avgLatency, totalTrafficIn, totalTrafficOut, selectedLatencyDevice]);

  const activeLatPoint = hoveredLatIndex !== null ? dashTelemetryData[hoveredLatIndex] : dashTelemetryData[dashTelemetryData.length - 1];
  const activeDeviceLatBar =
    hoveredDeviceLatIndex !== null && perDeviceLatencyData[hoveredDeviceLatIndex]
      ? perDeviceLatencyData[hoveredDeviceLatIndex]
      : null;
  const highestLatencyDevice = useMemo(() => {
    const onlineOnly = perDeviceLatencyData.filter(d => d.status !== 'down');
    if (onlineOnly.length === 0) return null;
    return onlineOnly.reduce((max, curr) => (curr.latency > max.latency ? curr : max), onlineOnly[0]);
  }, [perDeviceLatencyData]);
  const activeTrafficPoint = hoveredTrafficIndex !== null ? dashTelemetryData[hoveredTrafficIndex] : dashTelemetryData[dashTelemetryData.length - 1];

  // 30 Days of Stability History with Detailed Alerts & Root Causes (เก็บบันทึกประวัติย้อนหลัง 30 วัน)
  const stabilityDays: DayStabilityRecord[] = useMemo(() => {
    return Array.from({ length: 30 }, (_, i) => {
      const daysAgo = 29 - i;
      const targetDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

      const dateFormattedTh = targetDate.toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      const dateFormattedEn = targetDate.toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

      const relativeLabelTh =
        daysAgo === 0
          ? 'วันนี้'
          : daysAgo === 1
          ? 'เมื่อวานนี้'
          : `${daysAgo} วันที่แล้ว`;
      const relativeLabelEn =
        daysAgo === 0
          ? 'Today'
          : daysAgo === 1
          ? 'Yesterday'
          : `${daysAgo} days ago`;

      // Specific incident scenarios
      if (i === 23) {
        // 6 days ago: Down incident
        return {
          dayIndex: i,
          daysAgo,
          date: targetDate,
          dateFormattedTh,
          dateFormattedEn,
          relativeLabelTh,
          relativeLabelEn,
          status: 'down' as const,
          uptimePercentage: 96.8,
          downtimeMinutes: 45,
          avgLatencyMs: 18.4,
          packetLossPercent: 3.2,
          summaryTh: 'เกิดเหตุการณ์ไฟฟ้าดับชั่วคราวบริเวณตู้ IDF แร็ค B-210 (อาคาร B ชั้น 2) ส่งผลให้พอร์ต PoE สวิตช์และ Access Point AP-Building-B-202 ดับลงนาน 45 นาที (ICMP loss 100%) ระบบส่งการแจ้งเตือนระดับวิกฤต (Disaster) ไปยัง Telegram และอีเมล แอดมินเข้าพื้นที่และกู้คืนออนไลน์เรียบร้อย',
          summaryEn: 'Power outage near IDF Rack B-210 (Building B FL2) caused PoE ports and AP-Building-B-202 to go offline for 45 minutes with 100% ping loss. Disaster alerts dispatched to Telegram & Email. Engineering restored the circuit successfully.',
          incidents: [
            {
              time: '10:25 น.',
              deviceId: 'DEV-011',
              deviceName: 'AP-Building-B-202',
              ipAddress: '192.168.100.42',
              severity: 'disaster' as const,
              type: 'ICMP Loss (Offline)',
              title: 'Access Point ขาดการติดต่อ (Offline / Down 45 นาที)',
              cause: 'ตรวจพบสัญญาณ Ping ขาดหาย 100% ติดต่อกันเกิน 3 ครั้งเนื่องจากไฟกระชากที่จุดจ่ายไฟ',
              resolution: 'เจ้าหน้าที่เข้าตรวจสอบตู้แร็ค B-210 รีเซ็ตเบรกเกอร์สำรองและบูตระบบกลับมาออนไลน์',
            },
            {
              time: '10:26 น.',
              deviceId: 'DEV-006',
              deviceName: 'Dist-Switch-B-FL2',
              ipAddress: '192.168.2.12',
              severity: 'high' as const,
              type: 'Port Status Degraded',
              title: 'พอร์ตเชื่อมโยง mGig เกิดการหลุดชั่วคราว (Port Flapping)',
              cause: 'กระแสไฟกระชากทำให้การตรวจจับสัญญาณพอร์ตสะดุด',
              resolution: 'ระบบ Spanning Tree (RSTP) สลับเส้นทางสำรองโดยอัตโนมัติ',
            },
          ],
        };
      }

      if (i === 11) {
        // 18 days ago: Warning incident (Thermal & CPU)
        return {
          dayIndex: i,
          daysAgo,
          date: targetDate,
          dateFormattedTh,
          dateFormattedEn,
          relativeLabelTh,
          relativeLabelEn,
          status: 'warning' as const,
          uptimePercentage: 98.6,
          downtimeMinutes: 0,
          avgLatencyMs: 42.1,
          packetLossPercent: 0.8,
          summaryTh: 'สวิตช์ Dist-Switch-B-FL2 มีโหลดซีพียูพุ่งสูงถึง 89% และอุณหภูมิแร็คแตะ 56°C ทำให้เกิดความหน่วงบนเครือข่ายชั่วคราว ระบบส่งการแจ้งเตือนระดับ Warning ล่วงหน้าเพื่อป้องกันเครื่องดับ',
          summaryEn: 'Dist-Switch-B-FL2 experienced a CPU utilization spike of 89% and rack temperature reached 56°C. Warning alert was triggered to prevent hardware shutdown.',
          incidents: [
            {
              time: '14:10 น.',
              deviceId: 'DEV-006',
              deviceName: 'Dist-Switch-B-FL2',
              ipAddress: '192.168.2.12',
              severity: 'warning' as const,
              type: 'High CPU & Thermal Spike',
              title: 'โหลดประมวลผลสูง (89%) และความร้อนเกินเกณฑ์ (56°C)',
              cause: 'พัดลมระบายความร้อนในตู้แร็คหมุนช้าเนื่องจากมีฝุ่นสะสมและทราฟฟิกประมวลผลวิดีโอมิ่งสูง',
              resolution: 'ทำความสะอาดพัดลมระบายอากาศและรีสตาร์ทเซอร์วิส อุณหภูมิลดลงสู่ 38°C ปกติ',
            },
          ],
        };
      }

      if (i === 19) {
        // 10 days ago: Warning incident (AP Overload & Co-channel Interference)
        return {
          dayIndex: i,
          daysAgo,
          date: targetDate,
          dateFormattedTh,
          dateFormattedEn,
          relativeLabelTh,
          relativeLabelEn,
          status: 'warning' as const,
          uptimePercentage: 99.2,
          downtimeMinutes: 0,
          avgLatencyMs: 31.5,
          packetLossPercent: 0.2,
          summaryTh: 'ตรวจพบคอนเนกชันหนาแน่นบน AP-Building-A-102 (มีผู้ใช้งานเกิน 85 clients พร้อมกัน) และเกิดสัญญาณรบกวนช่องสัญญาณ Co-channel Interference แอดมินจึงเข้าสั่งเปลี่ยนช่องสัญญาณวิทยุ (Channel Switch)',
          summaryEn: 'High client connection density on AP-Building-A-102 (>85 clients) created co-channel interference. Admin shifted radio frequency to resolve congestion.',
          incidents: [
            {
              time: '13:30 น.',
              deviceId: 'DEV-008',
              deviceName: 'AP-Building-A-102',
              ipAddress: '192.168.100.12',
              severity: 'warning' as const,
              type: 'AP High Load & Interference',
              title: 'จำนวนเครื่องที่เชื่อมต่อหนาแน่นเกินพิกัด (85 Clients)',
              cause: 'มีการจัดบรรยายพิเศษในโถงทางเดินชั้น 1 นักศึกษาเข้าใช้งานเครือข่ายพร้อมกันเป็นจำนวนมาก',
              resolution: 'เปิดโหมด Band Steering ผลักดันไคลเอนต์ไปยัง 5GHz และเปลี่ยนแชนแนลเป็น Ch 36 เพื่อตัดสัญญาณกวน',
            },
          ],
        };
      }

      // Normal days
      const latNoise = Number((2.1 + ((i * 3 + 2) % 7) * 0.2).toFixed(1));
      return {
        dayIndex: i,
        daysAgo,
        date: targetDate,
        dateFormattedTh,
        dateFormattedEn,
        relativeLabelTh,
        relativeLabelEn,
        status: 'up' as const,
        uptimePercentage: 100,
        downtimeMinutes: 0,
        avgLatencyMs: latNoise,
        packetLossPercent: 0,
        summaryTh: 'ระบบเครือข่ายทำงานเสถียร 100% ตรวจสอบสัญญาณ ICMP Ping ทุก 15 วินาที อัตราตอบสนองรวดเร็วปกติ ไม่พบ Packet Loss หรือความผิดปกติใดๆ',
        summaryEn: 'Network operated with 100% stability. ICMP ping checks every 15s responded normally with zero packet loss.',
        incidents: [],
      };
    });
  }, []);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header & Fast Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Title: อยู่ข้างล่างเมื่ออยู่ในโทรศัพท์ (Mobile only, on Desktop it is in Header) */}
        <div className="lg:hidden">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-white">
            {language === 'th' ? 'ศูนย์ควบคุมและเฝ้าระวังเครือข่าย' : 'Network Operations Center'}
          </h2>
        </div>

        {/* Shortcuts */}
        <div className="flex flex-wrap items-center gap-2.5 ml-auto lg:ml-0">
          <button
            id="btn-shortcut-devices"
            onClick={() => {
              setDeviceFilter({ type: 'All', status: 'All' });
              setCurrentView('devices');
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-semibold text-[#18181B] dark:text-zinc-200 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Server className="w-4 h-4 text-zinc-500 dark:text-zinc-400" strokeWidth={1.75} />
            <span>{language === 'th' ? 'อุปกรณ์' : 'Devices'}</span>
          </button>

          <button
            id="btn-shortcut-wifi"
            onClick={() => setCurrentView('wifi')}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-semibold text-[#18181B] dark:text-zinc-200 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Wifi className="w-4 h-4 text-[#10B981]" strokeWidth={1.75} />
            <span>{language === 'th' ? 'Heat Map' : 'Heat Map'}</span>
          </button>

          <button
            id="btn-shortcut-logs"
            onClick={() => setCurrentView('logs')}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-semibold text-[#18181B] dark:text-zinc-200 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Clock className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.75} />
            <span>{language === 'th' ? 'ประวัติการทำงาน' : 'Audit Logs'}</span>
          </button>

          <button
            id="btn-dashboard-refresh"
            onClick={refreshMockData}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-[#84CC16] dark:hover:bg-[#65A30D] text-white dark:text-[#18181B] text-sm font-semibold transition-all cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            <span>{language === 'th' ? 'รีเฟรช' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* 6 Primary Summary Metric Cards */}
      <div className="space-y-2.5">
        {Object.values(dismissedDots).some(Boolean) && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetAllDots}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              title={language === 'th' ? 'แสดงจุดสถานะมุมบนขวาทั้งหมดใหม่อีกครั้ง' : 'Restore all corner dots'}
            >
              <RotateCcw className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              <span>{language === 'th' ? 'แสดงจุดสถานะทั้งหมดใหม่' : 'Reset Corner Dots'}</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* 1. Total Devices */}
        <div
          onClick={() => {
            dismissDot('total');
            setDeviceFilter({ type: 'All', status: 'All' });
            setCurrentView('devices');
          }}
          role="button"
          tabIndex={0}
          className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 relative overflow-hidden cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-all group active:scale-[0.99]"
          title="คลิกเพื่อดูรายการอุปกรณ์ทั้งหมด"
        >
          {!dismissedDots['total'] && (
            <button
              type="button"
              onClick={e => dismissDot('total', e)}
              title={language === 'th' ? 'คลิกที่จุดเพื่อปิด/ซ่อน' : 'Click to dismiss dot'}
              className="absolute top-3.5 right-3.5 w-2.5 h-2.5 rounded-full bg-[#18181B] dark:bg-zinc-300 hover:scale-125 transition-all cursor-pointer z-10"
            />
          )}
          <span className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400 block mb-1 group-hover:text-[#18181B] dark:group-hover:text-white transition-colors">
            {language === 'th' ? 'อุปกรณ์ทั้งหมด' : 'Total Devices'}
          </span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tracking-tight tabular-nums text-[#18181B] dark:text-white">
              {totalDevices}
            </span>
            <span className="text-xs text-zinc-500 font-medium">{language === 'th' ? 'เครื่อง' : 'nodes'}</span>
          </div>
          <div className="mt-3.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 group-hover:text-[#18181B] dark:group-hover:text-white flex items-center justify-between transition-colors">
            <span>{language === 'th' ? 'ดูอุปกรณ์ทั้งหมด' : 'View all'}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" strokeWidth={1.75} />
          </div>
        </div>

        {/* 2. Online / Up */}
        <div
          onClick={() => {
            dismissDot('online');
            setDeviceFilter({ type: 'All', status: 'up' });
            setCurrentView('devices');
          }}
          role="button"
          tabIndex={0}
          className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 relative overflow-hidden cursor-pointer hover:border-[#10B981]/60 dark:hover:border-emerald-700 transition-all group active:scale-[0.99]"
          title="คลิกเพื่อดูอุปกรณ์ที่ออนไลน์ปกติ"
        >
          {!dismissedDots['online'] && (
            <button
              type="button"
              onClick={e => dismissDot('online', e)}
              title={language === 'th' ? 'คลิกที่จุดเพื่อปิด/ซ่อน' : 'Click to dismiss dot'}
              className="absolute top-3.5 right-3.5 w-2.5 h-2.5 rounded-full bg-[#10B981] hover:scale-125 transition-all cursor-pointer z-10"
            />
          )}
          <span className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400 block mb-1 group-hover:text-[#18181B] dark:group-hover:text-white transition-colors">
            {language === 'th' ? 'ออนไลน์ปกติ' : 'Online / Active'}
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight tabular-nums text-[#18181B] dark:text-white">
              {onlineDevices}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 text-[11px] font-semibold tabular-nums text-[#059669] dark:text-[#10B981]">
              {upRate}%
            </span>
          </div>
          <div className="mt-3.5 text-xs font-semibold text-[#059669] dark:text-[#10B981] flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              <span>{language === 'th' ? 'ทำงานปกติ' : 'Operational'}</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" strokeWidth={1.75} />
          </div>
        </div>

        {/* 3. Offline / Down */}
        <div
          onClick={() => {
            dismissDot('offline');
            setDeviceFilter({ type: 'All', status: 'down' });
            setCurrentView('devices');
          }}
          role="button"
          tabIndex={0}
          className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 relative overflow-hidden cursor-pointer hover:border-[#EF4444]/60 dark:hover:border-rose-700 transition-all group active:scale-[0.99]"
          title="คลิกเพื่อดูอุปกรณ์ที่มีปัญหาหรือออฟไลน์"
        >
          {!dismissedDots['offline'] && (
            <button
              type="button"
              onClick={e => dismissDot('offline', e)}
              title={language === 'th' ? 'คลิกที่จุดเพื่อปิด/ซ่อน' : 'Click to dismiss dot'}
              className="absolute top-3.5 right-3.5 w-2.5 h-2.5 rounded-full bg-[#EF4444] hover:scale-125 transition-all cursor-pointer z-10"
            />
          )}
          <span className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400 block mb-1 group-hover:text-[#18181B] dark:group-hover:text-white transition-colors">
            {language === 'th' ? 'ออฟไลน์ / มีปัญหา' : 'Issues / Down'}
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight tabular-nums text-[#18181B] dark:text-white">
              {offlineDevices + warningDevices}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#FEF2F2] dark:bg-rose-950/50 text-[11px] font-semibold tabular-nums text-[#DC2626] dark:text-[#EF4444]">
              {downRate}%
            </span>
          </div>
          <div className="mt-3.5 text-xs font-semibold text-[#DC2626] dark:text-[#EF4444] flex items-center justify-between tabular-nums">
            <span>{language === 'th' ? `${offlineDevices} ออฟไลน์ • ${warningDevices} เตือน` : `${offlineDevices} Down • ${warningDevices} Warn`}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" strokeWidth={1.75} />
          </div>
        </div>

        {/* 4. Total APs */}
        <div
          onClick={() => {
            dismissDot('aps');
            setDeviceFilter({ type: 'Access Point', status: 'All' });
            setCurrentView('devices');
          }}
          role="button"
          tabIndex={0}
          className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 relative overflow-hidden cursor-pointer hover:border-[#84CC16] dark:hover:border-lime-600 transition-all group active:scale-[0.99]"
          title="คลิกเพื่อดูรายการ Access Points ทั้งหมด"
        >
          {!dismissedDots['aps'] && (
            <button
              type="button"
              onClick={e => dismissDot('aps', e)}
              title={language === 'th' ? 'คลิกที่จุดเพื่อปิด/ซ่อน' : 'Click to dismiss dot'}
              className="absolute top-3.5 right-3.5 w-2.5 h-2.5 rounded-full bg-[#84CC16] hover:scale-125 transition-all cursor-pointer z-10"
            />
          )}
          <span className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400 block mb-1 group-hover:text-[#18181B] dark:group-hover:text-white transition-colors">
            {language === 'th' ? 'Access Points' : 'Access Points'}
          </span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tracking-tight tabular-nums text-[#18181B] dark:text-white">
              {totalAPs}
            </span>
            <span className="text-xs text-zinc-500 font-medium">{language === 'th' ? 'จุด' : 'APs'}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold tabular-nums">
            <span className="inline-flex items-center gap-1 text-[#059669] dark:text-[#10B981]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
              Up {onlineAPs}
            </span>
            <span className="inline-flex items-center gap-1 text-[#DC2626] dark:text-[#EF4444]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
              Down {offlineAPs}
            </span>
            {warningAPs > 0 && (
              <span className="inline-flex items-center gap-1 text-[#D97706] dark:text-[#F59E0B]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                Warn {warningAPs}
              </span>
            )}
          </div>
          <div className="mt-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 group-hover:text-[#18181B] dark:group-hover:text-white flex items-center justify-between truncate tabular-nums">
            <span>{language === 'th' ? `ผู้ใช้งาน ${totalApClients} คน` : `${totalApClients} clients`}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform shrink-0" strokeWidth={1.75} />
          </div>
        </div>

        {/* 5. Unreviewed Alerts */}
        <div
          onClick={() => {
            dismissDot('alerts');
            setCurrentView('alerts');
          }}
          role="button"
          tabIndex={0}
          className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 relative overflow-hidden cursor-pointer hover:border-[#F59E0B]/60 dark:hover:border-amber-700 transition-all group active:scale-[0.99]"
          title="คลิกเพื่อเปิดศูนย์แจ้งเตือนเหตุการณ์"
        >
          {!dismissedDots['alerts'] && (
            <button
              type="button"
              onClick={e => dismissDot('alerts', e)}
              title={language === 'th' ? 'คลิกที่จุดเพื่อปิด/ซ่อน' : 'Click to dismiss dot'}
              className="absolute top-3.5 right-3.5 w-2.5 h-2.5 rounded-full bg-[#F59E0B] hover:scale-125 transition-all cursor-pointer z-10"
            />
          )}
          <span className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400 block mb-1 group-hover:text-[#18181B] dark:group-hover:text-white transition-colors">
            {language === 'th' ? 'การแจ้งเตือนค้าง' : 'Pending Alerts'}
          </span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tracking-tight tabular-nums text-[#18181B] dark:text-white">
              {unreadAlertCount}
            </span>
            <span className="text-xs text-zinc-500 font-medium">{language === 'th' ? 'รายการ' : 'alerts'}</span>
          </div>
          <div className="mt-3.5 text-xs font-semibold text-[#D97706] dark:text-[#F59E0B] flex items-center justify-between truncate">
            <span>{unreadAlertCount > 0 ? (language === 'th' ? 'ดูการแจ้งเตือน' : 'Review alerts') : (language === 'th' ? 'ไม่มีการแจ้งเตือนค้าง' : 'All clear')}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" strokeWidth={1.75} />
          </div>
        </div>

        {/* 6. Latency Average */}
        <div
          onClick={() => {
            dismissDot('latency');
            setDeviceFilter({ type: 'All', status: 'All', sortBy: 'responseTime' });
            setCurrentView('devices');
          }}
          role="button"
          tabIndex={0}
          className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 relative overflow-hidden cursor-pointer hover:border-[#84CC16] dark:hover:border-lime-600 transition-all group active:scale-[0.99]"
          title="คลิกเพื่อดูอุปกรณ์เรียงตามค่า Latency"
        >
          {!dismissedDots['latency'] && (
            <button
              type="button"
              onClick={e => dismissDot('latency', e)}
              title={language === 'th' ? 'คลิกที่จุดเพื่อปิด/ซ่อน' : 'Click to dismiss dot'}
              className="absolute top-3.5 right-3.5 w-2.5 h-2.5 rounded-full bg-[#84CC16] hover:scale-125 transition-all cursor-pointer z-10"
            />
          )}
          <span className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400 block mb-1 group-hover:text-[#18181B] dark:group-hover:text-white transition-colors">
            {language === 'th' ? 'Latency เฉลี่ย' : 'Avg Latency'}
          </span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tracking-tight tabular-nums text-[#18181B] dark:text-white">
              {avgLatency}
            </span>
            <span className="text-xs text-zinc-500 font-medium">ms</span>
          </div>
          <div className="mt-3.5 text-xs font-semibold text-[#4D7C0F] dark:text-[#84CC16] flex items-center justify-between tabular-nums">
            <span>{language === 'th' ? 'ระบบเสถียร 99.8%' : '99.8% Stable'}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" strokeWidth={1.75} />
          </div>
        </div>
      </div>
      </div>

      {/* Row: Problematic Devices & Recent Alerts Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Problematic Devices */}
        <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-bold text-[#18181B] dark:text-zinc-100">
                {language === 'th' ? 'อุปกรณ์ที่พบปัญหาล่าสุด' : 'Problematic Devices'}
              </h3>
              <span className="rounded-full bg-[#FEF2F2] dark:bg-rose-950/60 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#DC2626] dark:text-[#EF4444]">
                {problematicDevices.length}
              </span>
            </div>

            <button
              onClick={() => {
                setDeviceFilter({ type: 'All', status: 'down' });
                setCurrentView('devices');
              }}
              className="text-xs text-[#18181B] dark:text-[#84CC16] hover:opacity-75 font-semibold flex items-center gap-1 cursor-pointer transition-opacity"
            >
              <span>{language === 'th' ? 'ดูทั้งหมด' : 'View all'}</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800">
            {problematicDevices.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle2 className="w-10 h-10 text-[#10B981] mx-auto mb-2" strokeWidth={1.75} />
                <p className="text-sm font-semibold text-[#18181B] dark:text-zinc-200">
                  {language === 'th' ? 'อุปกรณ์ทุกตัวทำงานเป็นปกติ' : 'All devices operating normally'}
                </p>
              </div>
            ) : (
              problematicDevices.map(device => (
                <div
                  key={device.id}
                  onClick={() => {
                    setSelectedDeviceId(device.id);
                    setCurrentView('devices');
                  }}
                  className="px-6 py-3.5 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800/50 cursor-pointer transition-colors flex items-center justify-between gap-3"
                  title={language === 'th' ? 'คลิกเพื่อดูรายละเอียดอุปกรณ์' : 'Click to view device details'}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-[#18181B] dark:text-zinc-100 truncate">
                        {device.name}
                      </span>
                      <StatusBadge status={device.status} size="sm" />
                    </div>
                    <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-1">
                      {device.ipAddress}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Alerts Stream */}
        <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-bold text-[#18181B] dark:text-zinc-100">
                {language === 'th' ? 'เหตุการณ์แจ้งเตือนล่าสุด' : 'Recent Incident Alerts'}
              </h3>
            </div>

            <button
              onClick={() => setCurrentView('logs')}
              className="text-xs text-[#18181B] dark:text-[#84CC16] hover:opacity-75 font-semibold flex items-center gap-1 cursor-pointer transition-opacity"
              title={language === 'th' ? 'ดูประวัติการทำงานและเหตุการณ์ทั้งหมด (Logs)' : 'View all logs'}
            >
              <span>{language === 'th' ? 'ดูทั้งหมด (Logs)' : 'View Logs'}</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800">
            {recentAlerts.map(alert => (
              <div
                key={alert.id}
                onClick={() => openIncidentDiagnosis(alert)}
                className={`px-6 py-3.5 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800/50 cursor-pointer transition-colors flex items-center justify-between gap-3 sm:gap-4 group ${
                  alert.status === 'unread' ? 'bg-[#FFFBEB]/40 dark:bg-amber-950/10' : ''
                }`}
                title={language === 'th' ? 'คลิกเพื่อดูว่าวันนั้นเกิดอะไรขึ้น และทำไมระบบถึงขึ้นแจ้งเตือน' : 'Click to inspect what happened on that day and why alert was raised'}
              >
                {/* 1. คอลัมน์แท็กฝั่งซ้าย */}
                <div className="w-24 sm:w-28 shrink-0 flex items-center">
                  <SeverityBadge severity={alert.severity} size="sm" />
                </div>

                {/* 2. คอลัมน์ข้อความ */}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[#18181B] dark:text-zinc-100 truncate flex items-center gap-1.5">
                    <span>{alert.deviceName}</span>
                    <span className="opacity-0 group-hover:opacity-100 text-[11px] text-[#4D7C0F] dark:text-[#84CC16] font-medium transition-opacity hidden sm:inline">
                      • {language === 'th' ? 'คลิกดูสาเหตุแจ้งเตือน' : 'Inspect Cause'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {alert.message}
                  </p>
                </div>

                {/* 3. คอลัมน์เวลาฝั่งขวา */}
                <span className="text-xs tabular-nums text-zinc-400 shrink-0 text-right">
                  {new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row: 3 Telemetry Charts (Stability, Latency, Bandwidth) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 1. Per-Device & Timeline Latency Chart (Recharts) */}
        <div className="p-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-[#18181B] dark:text-zinc-100 truncate">
                  {language === 'th' ? 'เวลาตอบสนอง (Latency)' : 'Response Time / Latency'}
                </h3>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ECFCCB] dark:bg-lime-950/60 text-xs font-semibold tabular-nums text-[#4D7C0F] dark:text-[#84CC16] shrink-0">
                {selectedLatencyTarget === 'per-device'
                  ? activeDeviceLatBar
                    ? activeDeviceLatBar.status === 'down'
                      ? `${activeDeviceLatBar.shortName}: Down`
                      : `${activeDeviceLatBar.shortName}: ${activeDeviceLatBar.latency} ms`
                    : `${language === 'th' ? 'เฉลี่ย' : 'Avg'} ${avgLatency} ms`
                  : activeLatPoint.isDown
                  ? `${activeLatPoint.time}: Timeout`
                  : `${activeLatPoint.time}: ${activeLatPoint.latency} ms`}
              </span>
            </div>

            {/* Device / Mode Selector + Time range & scroll controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-3 border-b border-[#E4E4E7]/70 dark:border-zinc-800">
              <select
                value={selectedLatencyTarget}
                onChange={e => {
                  setSelectedLatencyTarget(e.target.value);
                  setHoveredLatIndex(null);
                  setHoveredDeviceLatIndex(null);
                }}
                aria-label={language === 'th' ? 'เลือกอุปกรณ์สำหรับดูกราฟ Latency' : 'Select device for latency chart'}
                className="flex-1 min-w-[160px] max-w-full px-3 py-1.5 text-xs font-medium rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] cursor-pointer"
              >
                <option value="per-device">
                  {language === 'th'
                    ? `เปรียบเทียบทุกอุปกรณ์ (${devices.length} เครื่อง)`
                    : `Compare All Devices (${devices.length})`}
                </option>
                <option value="network">
                  {language === 'th' ? 'ภาพรวมเฉลี่ยเครือข่าย (Timeline)' : 'Network Average (Timeline)'}
                </option>
                <optgroup label={language === 'th' ? 'ดูกราฟย้อนหลังรายอุปกรณ์' : 'Individual Device Timeline'}>
                  {devices.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.status === 'down' ? 'DOWN' : `${d.responseTime} ms`})
                    </option>
                  ))}
                </optgroup>
              </select>

              <div className="flex items-center gap-1.5 shrink-0">
                {selectedLatencyTarget !== 'per-device' && (
                  <div className="flex items-center p-0.5 rounded-full border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[11px] tabular-nums">
                    {(['1h', '6h', '24h', '7d'] as const).map(range => (
                      <button
                        key={range}
                        type="button"
                        onClick={() => {
                          setDashTimeRange(range);
                          setHoveredLatIndex(null);
                          setHoveredTrafficIndex(null);
                        }}
                        className={`px-2 py-0.5 rounded-full font-semibold cursor-pointer transition-colors ${
                          dashTimeRange === range
                            ? 'bg-[#ECFCCB] text-[#3F6212] dark:bg-[#84CC16] dark:text-[#18181B]'
                            : 'text-zinc-500 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200'
                        }`}
                      >
                        {range}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => dashLatScrollRef.current?.scrollBy({ left: -160, behavior: 'smooth' })}
                    className="p-1.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F4F4F5] dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    title="Scroll left"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => dashLatScrollRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}
                    className="p-1.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F4F4F5] dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    title="Scroll right"
                  >
                    <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Recharts Chart (Per-Device BarChart OR Selected Device / Network AreaChart) */}
            <div
              ref={dashLatScrollRef}
              className="overflow-x-auto overflow-y-hidden pb-1 scrollbar-thin select-none"
            >
              {selectedLatencyTarget === 'per-device' ? (
                <div
                  className="h-44"
                  style={{ minWidth: `${Math.max(460, perDeviceLatencyData.length * 52)}px` }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={perDeviceLatencyData}
                      margin={{ top: 8, right: 12, left: -18, bottom: 18 }}
                      onMouseMove={(state) => {
                        const rawIdx = state?.activeTooltipIndex;
                        const idx = typeof rawIdx === 'number' ? rawIdx : Number(rawIdx);
                        if (!Number.isNaN(idx) && idx >= 0 && idx < perDeviceLatencyData.length) {
                          setHoveredDeviceLatIndex(idx);
                        }
                      }}
                      onMouseLeave={() => setHoveredDeviceLatIndex(null)}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke={isDarkMode ? '#27272A' : '#E4E4E7'}
                      />
                      <XAxis
                        dataKey="shortName"
                        tick={{ fontSize: 10, fill: '#71717A' }}
                        tickLine={false}
                        axisLine={{ stroke: isDarkMode ? '#27272A' : '#E4E4E7' }}
                        interval={0}
                        angle={-22}
                        textAnchor="end"
                        height={36}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: '#71717A' }}
                        tickLine={false}
                        axisLine={false}
                        unit="ms"
                        width={48}
                      />
                      <Tooltip
                        cursor={{ fill: isDarkMode ? 'rgba(63,63,70,0.35)' : 'rgba(244,244,245,0.85)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const row = payload[0]?.payload as {
                            id: string;
                            name: string;
                            ip: string;
                            type: string;
                            status: string;
                            latency: number;
                          } | undefined;
                          if (!row) return null;
                          return (
                            <div className="px-3 py-2.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-sm text-xs space-y-0.5">
                              <div className="font-semibold text-[#18181B] dark:text-zinc-100">{row.name}</div>
                              <div className="text-[11px] text-zinc-400 font-mono">
                                {row.type} • {row.ip}
                              </div>
                              <div
                                className={`font-semibold tabular-nums pt-0.5 ${
                                  row.status === 'down'
                                    ? 'text-[#EF4444]'
                                    : row.status === 'warning' || row.latency >= 60
                                    ? 'text-[#F59E0B]'
                                    : 'text-[#4D7C0F] dark:text-[#84CC16]'
                                }`}
                              >
                                {row.status === 'down'
                                  ? 'Status: DOWN (Timeout)'
                                  : `Latency: ${row.latency} ms`}
                              </div>
                              <div className="text-[10px] text-zinc-400">
                                {language === 'th' ? 'คลิกแท่งเพื่อดูกราฟย้อนหลัง' : 'Click bar for timeline'}
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="latency"
                        maxBarSize={26}
                        radius={[6, 6, 0, 0]}
                        isAnimationActive={false}
                        className="cursor-pointer"
                        onClick={(barData) => {
                          const clickedId = (barData as { id?: string })?.id;
                          if (clickedId) {
                            setSelectedLatencyTarget(clickedId);
                            setHoveredDeviceLatIndex(null);
                          }
                        }}
                      >
                        {perDeviceLatencyData.map(entry => {
                          const fillColor =
                            entry.status === 'down'
                              ? '#EF4444'
                              : entry.status === 'warning' || entry.latency >= 60
                              ? '#F59E0B'
                              : '#84CC16';
                          return <Cell key={entry.id} fill={fillColor} />;
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="min-w-[460px] w-full h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={dashTelemetryData}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                      onMouseMove={(state) => {
                        const rawIdx = state?.activeTooltipIndex;
                        const idx = typeof rawIdx === 'number' ? rawIdx : Number(rawIdx);
                        if (!Number.isNaN(idx) && idx >= 0 && idx < dashTelemetryData.length) {
                          setHoveredLatIndex(idx);
                        }
                      }}
                      onMouseLeave={() => setHoveredLatIndex(null)}
                    >
                      <defs>
                        <linearGradient id="dashLatencyGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#84CC16" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="#ECFCCB" stopOpacity={0.04} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke={isDarkMode ? '#27272A' : '#E4E4E7'}
                      />
                      <XAxis
                        dataKey="time"
                        tick={{ fontSize: 10, fill: '#71717A' }}
                        tickLine={false}
                        axisLine={{ stroke: isDarkMode ? '#27272A' : '#E4E4E7' }}
                        minTickGap={24}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: '#71717A' }}
                        tickLine={false}
                        axisLine={false}
                        unit="ms"
                        width={48}
                      />
                      <Tooltip
                        cursor={{ stroke: '#84CC16', strokeWidth: 1.5, strokeDasharray: '3 2' }}
                        content={({ active, payload, label }) => {
                          if (!active || !payload || !payload.length) return null;
                          const row = payload[0]?.payload as { latency: number; isDown?: boolean } | undefined;
                          return (
                            <div className="px-3 py-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-sm text-xs">
                              <div className="text-[11px] text-zinc-400">
                                {selectedLatencyDevice ? `${selectedLatencyDevice.name} • ` : ''}
                                {label}
                              </div>
                              <div className={`font-semibold tabular-nums ${row?.isDown ? 'text-[#EF4444]' : 'text-[#4D7C0F] dark:text-[#84CC16]'}`}>
                                {row?.isDown ? 'Timeout (Down)' : `Latency: ${row?.latency} ms`}
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="latency"
                        stroke="#84CC16"
                        strokeWidth={2.2}
                        fill="url(#dashLatencyGrad)"
                        activeDot={{ r: 4, fill: '#84CC16', stroke: '#ffffff', strokeWidth: 2 }}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-[#E4E4E7]/70 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs text-zinc-500 tabular-nums">
            {selectedLatencyTarget === 'per-device' ? (
              <>
                <span className="truncate">
                  {highestLatencyDevice
                    ? language === 'th'
                      ? `สูงสุด: ${highestLatencyDevice.name} (${highestLatencyDevice.latency} ms)`
                      : `Peak: ${highestLatencyDevice.name} (${highestLatencyDevice.latency} ms)`
                    : language === 'th'
                    ? 'ไม่มีอุปกรณ์ออนไลน์'
                    : 'No online devices'}
                </span>
                <span className="text-[#4D7C0F] dark:text-[#84CC16] font-semibold shrink-0">
                  {language === 'th' ? 'คลิกแท่งดูกราฟรายเครื่อง' : 'Click bar for timeline'}
                </span>
              </>
            ) : (
              <>
                <span>
                  {language === 'th'
                    ? `สูงสุด: ${Math.max(...dashTelemetryData.map(d => d.latency)).toFixed(1)} ms`
                    : `Peak: ${Math.max(...dashTelemetryData.map(d => d.latency)).toFixed(1)} ms`}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedLatencyTarget('per-device')}
                  className="text-[#18181B] dark:text-[#84CC16] hover:underline font-semibold cursor-pointer"
                >
                  {language === 'th' ? 'เทียบทุกอุปกรณ์' : 'Compare All'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* 2. Bandwidth & Traffic Chart (Scrollable) */}
        <div className="p-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-[#18181B] dark:text-zinc-100 truncate">
                  {language === 'th' ? 'ปริมาณการส่งข้อมูล (Traffic)' : 'Traffic & Bandwidth'}
                </h3>
              </div>

              {/* In/Out legend */}
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tabular-nums shrink-0">
                <span className="px-2 py-0.5 rounded-full bg-[#ECFCCB] dark:bg-lime-950/60 text-[#4D7C0F] dark:text-[#84CC16]">
                  IN: {activeTrafficPoint.inbound}M
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#F4F4F5] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-200">
                  OUT: {activeTrafficPoint.outbound}M
                </span>
              </div>
            </div>

            {/* Time range & scroll controls */}
            <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-[#E4E4E7]/70 dark:border-zinc-800">
              <div className="flex items-center p-0.5 rounded-full border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[11px] tabular-nums">
                {(['1h', '6h', '24h', '7d'] as const).map(range => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => {
                      setDashTimeRange(range);
                      setHoveredLatIndex(null);
                      setHoveredTrafficIndex(null);
                    }}
                    className={`px-2.5 py-0.5 rounded-full font-semibold cursor-pointer transition-colors ${
                      dashTimeRange === range
                        ? 'bg-[#ECFCCB] text-[#3F6212] dark:bg-[#84CC16] dark:text-[#18181B]'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200'
                    }`}
                  >
                    {range}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => dashTrafficScrollRef.current?.scrollBy({ left: -160, behavior: 'smooth' })}
                  className="p-1.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F4F4F5] dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                  title="Scroll left"
                >
                  <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => dashTrafficScrollRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}
                  className="p-1.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F4F4F5] dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                  title="Scroll right"
                >
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Interactive Recharts Dual-Series Traffic AreaChart */}
            <div
              ref={dashTrafficScrollRef}
              className="overflow-x-auto overflow-y-hidden pb-1 scrollbar-thin select-none"
            >
              <div className="min-w-[460px] w-full h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={dashTelemetryData}
                    margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
                    onMouseMove={(state) => {
                      const rawIdx = state?.activeTooltipIndex;
                      const idx = typeof rawIdx === 'number' ? rawIdx : Number(rawIdx);
                      if (!Number.isNaN(idx) && idx >= 0 && idx < dashTelemetryData.length) {
                        setHoveredTrafficIndex(idx);
                      }
                    }}
                    onMouseLeave={() => setHoveredTrafficIndex(null)}
                  >
                    <defs>
                      <linearGradient id="dashTrafficInGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#84CC16" stopOpacity={0.34} />
                        <stop offset="100%" stopColor="#ECFCCB" stopOpacity={0.04} />
                      </linearGradient>
                      <linearGradient id="dashTrafficOutGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#18181B" stopOpacity={0.14} />
                        <stop offset="100%" stopColor="#18181B" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={isDarkMode ? '#27272A' : '#E4E4E7'}
                    />
                    <XAxis
                      dataKey="time"
                      tick={{ fontSize: 10, fill: '#71717A' }}
                      tickLine={false}
                      axisLine={{ stroke: isDarkMode ? '#27272A' : '#E4E4E7' }}
                      minTickGap={24}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#71717A' }}
                      tickLine={false}
                      axisLine={false}
                      unit="M"
                      width={48}
                    />
                    <Tooltip
                      cursor={{ stroke: '#84CC16', strokeWidth: 1.5, strokeDasharray: '3 2' }}
                      content={({ active, payload, label }) => {
                        if (!active || !payload || !payload.length) return null;
                        const inVal = payload.find(p => p.dataKey === 'inbound')?.value;
                        const outVal = payload.find(p => p.dataKey === 'outbound')?.value;
                        return (
                          <div className="px-3 py-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-sm text-xs space-y-0.5 tabular-nums">
                            <div className="text-[11px] text-zinc-400">{label}</div>
                            <div className="font-semibold text-[#4D7C0F] dark:text-[#84CC16]">
                              IN: {inVal} Mbps
                            </div>
                            <div className="font-semibold text-[#18181B] dark:text-zinc-200">
                              OUT: {outVal} Mbps
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="inbound"
                      stroke="#84CC16"
                      strokeWidth={2.2}
                      fill="url(#dashTrafficInGrad)"
                      activeDot={{ r: 4, fill: '#84CC16', stroke: '#ffffff', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="outbound"
                      stroke={isDarkMode ? '#A1A1AA' : '#18181B'}
                      strokeWidth={1.75}
                      strokeDasharray="4 2"
                      fill="url(#dashTrafficOutGrad)"
                      activeDot={{ r: 3.5, fill: '#18181B', stroke: '#ffffff', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-[#E4E4E7]/70 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500 tabular-nums">
            <span>{activeTrafficPoint.time} • Peak: {(Math.max(...dashTelemetryData.map(d => d.inbound))).toFixed(0)} Mbps</span>
            <span className="text-[#4D7C0F] dark:text-[#84CC16] font-semibold">{language === 'th' ? 'เลื่อนดูประวัติได้' : 'Scrollable'}</span>
          </div>
        </div>

        {/* 3. System Stability & Uptime Overview */}
        <div className="p-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2.5">
                <div>
                  <h3 className="text-base font-bold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'ความเสถียรของระบบ' : 'System Stability'}
                  </h3>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ECFCCB] dark:bg-lime-950/60 text-sm font-bold tabular-nums text-[#4D7C0F] dark:text-[#84CC16]">
                99.92%
              </span>
            </div>

            {/* Daily stability heat bars */}
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">{language === 'th' ? 'ความพร้อมใช้งาน' : 'Availability'}</span>
                <span className="font-bold tabular-nums text-[#18181B] dark:text-zinc-100">99.98%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#F4F4F5] dark:bg-zinc-800 overflow-hidden flex">
                <div className="h-full bg-[#84CC16]" style={{ width: '96%' }} title="Normal uptime" />
                <div className="h-full bg-[#F59E0B]" style={{ width: '3%' }} title="Degraded / Maintenance" />
                <div className="h-full bg-[#EF4444]" style={{ width: '1%' }} title="Downtime incident" />
              </div>

              {/* 30-day block indicators */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-[#18181B] dark:text-zinc-300 font-semibold flex items-center gap-1.5">
                    <span>{language === 'th' ? 'สถานะย้อนหลัง 30 วัน' : 'Last 30 Days'}</span>
                    <span className="text-[11px] text-zinc-400 font-normal">
                      ({language === 'th' ? 'คลิกที่แท่งเพื่อดูรายละเอียด' : 'click any bar'})
                    </span>
                  </span>
                </div>
                <div className="grid grid-cols-15 gap-1">
                  {stabilityDays.map((rec, i) => {
                    const isDownDay = rec.status === 'down';
                    const isWarnDay = rec.status === 'warning';
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setSelectedStabilityDay(rec);
                          setIsStabilityModalOpen(true);
                        }}
                        className={`h-6 rounded-md transition-all hover:scale-125 hover:z-20 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#18181B] ${
                          isDownDay
                            ? 'bg-[#EF4444] hover:bg-rose-600 ring-1 ring-rose-300'
                            : isWarnDay
                            ? 'bg-[#F59E0B] hover:bg-amber-500 ring-1 ring-amber-300'
                            : 'bg-[#84CC16] hover:bg-[#65A30D]'
                        }`}
                        title={`${language === 'th' ? rec.dateFormattedTh : rec.dateFormattedEn} (${language === 'th' ? rec.relativeLabelTh : rec.relativeLabelEn}): ${
                          isDownDay
                            ? (language === 'th' ? 'เกิดเหตุขัดข้อง (คลิกดูว่าวันนั้นเกิดอะไรขึ้นและทำไมระบบถึงขึ้นแจ้งเตือน)' : 'Down Incident (Click to inspect root cause)')
                            : isWarnDay
                            ? (language === 'th' ? 'แจ้งเตือนเฝ้าระวัง (คลิกดูสาเหตุการแจ้งเตือน)' : 'Warning Alert (Click to inspect)')
                            : (language === 'th' ? 'ระบบเสถียรปกติ 100% (คลิกดูบันทึกและประวัติ)' : '100% Operational (Click to inspect)')
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#E4E4E7]/70 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-[#10B981] font-semibold tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
              {language === 'th' ? 'สูญหายของแพ็กเก็ต: 0%' : 'Packet Loss: 0%'}
            </span>
            <button
              onClick={() => setCurrentView('logs')}
              className="text-[#18181B] dark:text-[#84CC16] hover:underline font-semibold cursor-pointer"
            >
              {language === 'th' ? 'ดูประวัติ' : 'Audit Details'}
            </button>
          </div>
        </div>
      </div>

      {/* Mini Topology & Quick Access Strip */}
      <div className="p-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-[#18181B] dark:text-zinc-100">
              {language === 'th' ? 'โครงสร้างเครือข่าย FBA (Network Topology)' : 'Network Topology Hierarchy'}
            </h3>
          </div>
          <button
            onClick={() => setCurrentView('topology')}
            className="text-xs font-semibold text-[#18181B] dark:text-[#84CC16] hover:opacity-75 flex items-center gap-1 self-start sm:self-auto cursor-pointer transition-opacity"
          >
            <span>{language === 'th' ? 'เปิดผังเต็มรูปแบบ' : 'Open Full Topology'}</span>
            <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Simplified Topology Pathway Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {/* Level 1: Perimeter Gateway */}
          <div
            onClick={() => handleJumpToDevice('Router')}
            className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-white dark:hover:bg-zinc-800 hover:border-zinc-400 cursor-pointer transition-all group active:scale-[0.99]"
            title={language === 'th' ? 'คลิกเพื่อไปยังหน้ารายการอุปกรณ์ (Router)' : 'Click to view Router devices'}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {language === 'th' ? 'เกตเวย์หลัก (Gateway)' : 'Gateway'}
              </span>
              <span className={`w-2.5 h-2.5 rounded-full ${gatewayDevice?.status === 'down' ? 'bg-[#EF4444]' : gatewayDevice?.status === 'warning' ? 'bg-[#F59E0B]' : 'bg-[#10B981]'}`} />
            </div>
            <p className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
              {gatewayDevice?.name || 'Core-Router-01'}
            </p>
            <p className="text-xs text-zinc-500 font-mono mt-1">
              {gatewayDevice?.ipAddress || '192.168.1.1'}
            </p>
          </div>

          {/* Level 2: Core Switch */}
          <div
            onClick={() => handleJumpToDevice('Switch')}
            className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-white dark:hover:bg-zinc-800 hover:border-zinc-400 cursor-pointer transition-all group active:scale-[0.99]"
            title={language === 'th' ? 'คลิกเพื่อไปยังหน้ารายการอุปกรณ์ (Core Switch)' : 'Click to view Switch devices'}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {language === 'th' ? 'สวิตช์หลัก (Core Switch)' : 'Core Switch'}
              </span>
              <span className={`w-2.5 h-2.5 rounded-full ${coreSwitchDevice?.status === 'down' ? 'bg-[#EF4444]' : coreSwitchDevice?.status === 'warning' ? 'bg-[#F59E0B]' : 'bg-[#10B981]'}`} />
            </div>
            <p className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
              {coreSwitchDevice?.name || 'Core-Switch-01'}
            </p>
            <p className="text-xs text-zinc-500 font-mono mt-1">
              {coreSwitchDevice?.ipAddress || '192.168.1.2'}
            </p>
          </div>

          {/* Level 3: Building Aggregation */}
          <div
            onClick={() => handleJumpToDevice('Switch')}
            className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-white dark:hover:bg-zinc-800 hover:border-[#F59E0B]/70 cursor-pointer transition-all group active:scale-[0.99]"
            title={language === 'th' ? 'คลิกเพื่อไปยังหน้ารายการอุปกรณ์ (Distribution Switches)' : 'Click to view Distribution switches'}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {language === 'th' ? 'สวิตช์อาคาร (Distribution)' : 'Distribution'}
              </span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
            </div>
            <p className="text-sm font-bold text-[#18181B] dark:text-zinc-100 tabular-nums">
              5 Dist Switches
            </p>
            <p className="text-xs text-[#D97706] dark:text-[#F59E0B] font-semibold mt-1">
              {language === 'th' ? '1 เครื่องแจ้งเตือน' : '1 Warning'}
            </p>
          </div>

          {/* Level 4: Edge Access Points */}
          <div
            onClick={() => handleJumpToDevice('Access Point')}
            className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-white dark:hover:bg-zinc-800 hover:border-[#EF4444]/70 cursor-pointer transition-all group active:scale-[0.99]"
            title={language === 'th' ? 'คลิกเพื่อไปยังหน้ารายการอุปกรณ์ (Access Points)' : 'Click to view Access Points'}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {language === 'th' ? 'จุดกระจายสัญญาณ (AP)' : 'Access Points'}
              </span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
            </div>
            <p className="text-sm font-bold text-[#18181B] dark:text-zinc-100 tabular-nums">
              {totalAPs} Wi-Fi 6 APs
            </p>
            <p className="text-xs text-[#DC2626] dark:text-[#EF4444] font-semibold mt-1">
              {language === 'th' ? '1 จุดออฟไลน์' : '1 AP Offline'}
            </p>
          </div>
        </div>
      </div>

      {/* 30-Day Stability Day Detail Modal (วันนั้นเกิดอะไรขึ้น ทำไมระบบถึงขึ้นแจ้งเตือน) */}
      <DayStabilityModal
        day={selectedStabilityDay}
        isOpen={isStabilityModalOpen}
        onClose={() => setIsStabilityModalOpen(false)}
        onSelectDay={(newIdx) => setSelectedStabilityDay(stabilityDays[newIdx])}
        totalDays={30}
      />
    </div>
  );
};
