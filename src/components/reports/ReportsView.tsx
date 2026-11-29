import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  FileBarChart2,
  Calendar,
  CalendarDays,
  CalendarRange,
  Download,
  FileSpreadsheet,
  Printer,
  Activity,
  Clock,
  AlertTriangle,
  WifiOff,
  TrendingUp,
  Gauge,
  Wrench,
  HardDrive,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Award,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { SeverityBadge } from '../common/SeverityBadge';

type ReportPeriod = 'daily' | 'weekly' | 'monthly';
type TopDeviceSortBy = 'count' | 'downtime';

interface DailyOutageRecord {
  id: string;
  time: string;
  deviceName: string;
  deviceType: string;
  ipAddress: string;
  building: string;
  severity: 'critical' | 'warning' | 'recovery';
  durationMinutes: number;
  status: string;
  cause: string;
}

interface TopDisconnectedDevice {
  rank: number;
  deviceId: string;
  deviceName: string;
  deviceType: string;
  ipAddress: string;
  building: string;
  location: string;
  outageCount: number;
  totalDowntimeMinutes: number;
  avgMttrMinutes: number;
  uptimePercent: number;
  primaryCause: string;
}

const formatDuration = (minutes: number, language: 'th' | 'en') => {
  if (minutes <= 0) return language === 'th' ? '0 นาที' : '0m';
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs === 0) return language === 'th' ? `${mins} นาที` : `${mins}m`;
  if (mins === 0) return language === 'th' ? `${hrs} ชม.` : `${hrs}h`;
  return language === 'th' ? `${hrs} ชม. ${mins} นาที` : `${hrs}h ${mins}m`;
};

const escapeHtml = (val: string | number) =>
  String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const ReportsView: React.FC = () => {
  const {
    devices,
    notifications,
    buildings,
    settings,
    currentUser,
    isDarkMode,
    language,
    addToast,
    addLog,
  } = useApp();

  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('daily');
  const [buildingFilter, setBuildingFilter] = useState<string>('All');
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [selectedMonth, setSelectedMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [topSortBy, setTopSortBy] = useState<TopDeviceSortBy>('count');

  // Filter devices by selected building
  const scopedDevices = useMemo(() => {
    if (buildingFilter === 'All') return devices;
    return devices.filter(d => d.building.includes(buildingFilter));
  }, [devices, buildingFilter]);

  const scopedNotifications = useMemo(() => {
    if (buildingFilter === 'All') return notifications;
    return notifications.filter(n => n.building.includes(buildingFilter));
  }, [notifications, buildingFilter]);

  // Building scale factor for deterministic realistic variation when filtering by building
  const buildingFactor = useMemo(() => {
    if (buildingFilter === 'All') return 1;
    return Math.max(0.28, scopedDevices.length / Math.max(1, devices.length));
  }, [buildingFilter, scopedDevices.length, devices.length]);

  const warningThreshold = settings.latencyThresholds?.warning ?? 20;
  const criticalThreshold = settings.latencyThresholds?.critical ?? 50;

  // =========================================================================
  // 1. DAILY REPORT DATA (24 Hours)
  // =========================================================================
  const dailyHourlySeries = useMemo(() => {
    const baseDownCount = scopedDevices.filter(d => d.status === 'down').length;
    const baseAvgLatency =
      scopedDevices.reduce((sum, d) => sum + (d.status !== 'down' ? d.responseTime : 0), 0) /
      Math.max(1, scopedDevices.filter(d => d.status !== 'down').length);

    return Array.from({ length: 24 }, (_, hour) => {
      const label = `${String(hour).padStart(2, '0')}:00`;
      const isClassPeak = hour >= 9 && hour <= 16;
      const isEvening = hour >= 17 && hour <= 20;
      const loadWave = isClassPeak
        ? 1.35 + Math.sin((hour - 8) * 0.6) * 0.35
        : isEvening
        ? 0.85
        : 0.32 + (hour % 3) * 0.05;

      const spikeBoost = hour === 10 || hour === 14 ? 26 + baseDownCount * 7 : hour === 11 ? 14 : 0;
      const avgLatency = Number(Math.max(2.1, baseAvgLatency * (0.7 + loadWave * 0.45) + (hour % 4) * 0.6).toFixed(1));
      const peakLatency = Number((avgLatency + 6.5 + spikeBoost + (hour % 3) * 2.1).toFixed(1));

      const inboundMbps = Math.round((460 * loadWave + (hour === 13 ? 120 : 0)) * buildingFactor);
      const outboundMbps = Math.round((215 * loadWave + (hour === 14 ? 55 : 0)) * buildingFactor);
      const totalTraffic = inboundMbps + outboundMbps;

      return {
        hour: label,
        avgLatency,
        peakLatency,
        inboundMbps,
        outboundMbps,
        totalTraffic,
      };
    });
  }, [scopedDevices, buildingFactor]);

  const dailyOutageTable: DailyOutageRecord[] = useMemo(() => {
    const fromAlerts: DailyOutageRecord[] = scopedNotifications.map((alert, idx) => {
      const isRecovery = alert.severity === 'recovery' || alert.alertType === 'recovery';
      const isCritical = alert.severity === 'critical' || alert.severity === 'disaster' || alert.severity === 'high';
      const dur = isRecovery ? 4 + (idx % 3) * 3 : isCritical ? 14 + idx * 4 : 6 + idx * 2;
      return {
        id: alert.id,
        time: new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        deviceName: alert.deviceName,
        deviceType: alert.deviceType,
        ipAddress: alert.ipAddress,
        building: alert.building,
        severity: isRecovery ? 'recovery' : isCritical ? 'critical' : 'warning',
        durationMinutes: dur,
        status: isRecovery
          ? language === 'th'
            ? 'กลับมาออนไลน์ (Recovered)'
            : 'Recovered (UP)'
          : isCritical
          ? language === 'th'
            ? 'ขาดการเชื่อมต่อ (Down)'
            : 'Offline (Down)'
          : language === 'th'
          ? 'เฝ้าระวัง (Warning)'
          : 'Degraded (Warning)',
        cause: alert.message,
      };
    });

    // Include any currently DOWN devices if not already listed
    const existingNames = new Set(fromAlerts.map(a => a.deviceName));
    scopedDevices
      .filter(d => d.status === 'down' && !existingNames.has(d.name))
      .forEach((dev, idx) => {
        fromAlerts.unshift({
          id: `OUT-LIVE-${idx + 1}`,
          time: new Date(dev.lastChecked).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          deviceName: dev.name,
          deviceType: dev.type,
          ipAddress: dev.ipAddress,
          building: dev.building,
          severity: 'critical',
          durationMinutes: 18,
          status: language === 'th' ? 'กำลังออฟไลน์ (Active Down)' : 'Active Outage (Down)',
          cause: 'ICMP Keep-Alive timeout (100% packet loss detected)',
        });
      });

    return fromAlerts;
  }, [scopedNotifications, scopedDevices, language]);

  const dailySummary = useMemo(() => {
    const outageEvents = dailyOutageTable.filter(r => r.severity === 'critical');
    const totalDowntimeMinutes = outageEvents.reduce((acc, r) => acc + r.durationMinutes, 0);
    const totalDeviceMinutes = Math.max(1, scopedDevices.length) * 24 * 60;
    const downtimePercent = Number(((totalDowntimeMinutes / totalDeviceMinutes) * 100).toFixed(2));
    const uptimePercent = Number(Math.max(0, 100 - downtimePercent).toFixed(2));

    const peakLatencyPoint = dailyHourlySeries.reduce(
      (max, p) => (p.peakLatency > max.peakLatency ? p : max),
      dailyHourlySeries[0]
    );
    const peakTrafficPoint = dailyHourlySeries.reduce(
      (max, p) => (p.totalTraffic > max.totalTraffic ? p : max),
      dailyHourlySeries[0]
    );

    return {
      uptimePercent,
      downtimePercent,
      outageCount: outageEvents.length,
      totalDowntimeMinutes,
      peakLatency: peakLatencyPoint?.peakLatency ?? 0,
      peakLatencyHour: peakLatencyPoint?.hour ?? '10:00',
      peakTraffic: peakTrafficPoint?.totalTraffic ?? 0,
      peakTrafficHour: peakTrafficPoint?.hour ?? '13:00',
      peakInbound: peakTrafficPoint?.inboundMbps ?? 0,
      peakOutbound: peakTrafficPoint?.outboundMbps ?? 0,
    };
  }, [dailyOutageTable, dailyHourlySeries, scopedDevices.length]);

  // =========================================================================
  // 2. WEEKLY REPORT DATA (7 Days)
  // =========================================================================
  const weeklySeries = useMemo(() => {
    const dayLabelsTh = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสฯ', 'ศุกร์', 'เสาร์', 'อาทิตย์'];
    const dayLabelsEn = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const presetDowntime = [12, 5, 28, 8, 16, 0, 4];
    const presetIncidents = [2, 1, 4, 1, 2, 0, 1];
    const presetLatency = [34.2, 26.8, 62.5, 29.4, 44.1, 16.5, 19.8];
    const presetInbound = [680, 740, 815, 790, 720, 310, 265];
    const presetOutbound = [290, 325, 380, 345, 310, 145, 120];

    const liveDownCount = scopedDevices.filter(d => d.status === 'down').length;

    return dayLabelsTh.map((th, idx) => {
      const downtimeMin = Math.round(
        (presetDowntime[idx] + (idx === 6 ? liveDownCount * 10 : 0)) * (0.55 + buildingFactor * 0.45)
      );
      const totalDevMins = Math.max(1, scopedDevices.length) * 24 * 60;
      const downtimePct = Number(((downtimeMin / totalDevMins) * 100).toFixed(2));
      const uptimePct = Number(Math.max(92, 100 - downtimePct).toFixed(2));
      const inbound = Math.round(presetInbound[idx] * buildingFactor);
      const outbound = Math.round(presetOutbound[idx] * buildingFactor);
      const incidents = Math.max(
        downtimeMin > 0 ? 1 : 0,
        Math.round(presetIncidents[idx] * (0.5 + buildingFactor * 0.5))
      );

      return {
        day: language === 'th' ? th : dayLabelsEn[idx],
        uptimePct,
        downtimePct,
        downtimeMin,
        incidents,
        peakLatency: Number((presetLatency[idx] + (idx === 2 ? liveDownCount * 4 : 0)).toFixed(1)),
        inboundMbps: inbound,
        outboundMbps: outbound,
        totalBandwidthMbps: inbound + outbound,
      };
    });
  }, [scopedDevices, buildingFactor, language]);

  const weeklySummary = useMemo(() => {
    const avgUptime = Number(
      (weeklySeries.reduce((s, d) => s + d.uptimePct, 0) / weeklySeries.length).toFixed(2)
    );
    const avgDowntime = Number(Math.max(0, 100 - avgUptime).toFixed(2));
    const totalIncidents = weeklySeries.reduce((s, d) => s + d.incidents, 0);
    const totalDowntimeMin = weeklySeries.reduce((s, d) => s + d.downtimeMin, 0);
    const peakLatDay = weeklySeries.reduce((m, d) => (d.peakLatency > m.peakLatency ? d : m), weeklySeries[0]);
    const peakBwDay = weeklySeries.reduce(
      (m, d) => (d.totalBandwidthMbps > m.totalBandwidthMbps ? d : m),
      weeklySeries[0]
    );

    const byType = [
      {
        type: 'Access Point',
        count: Math.max(1, Math.round(totalIncidents * 0.54)),
        pct: 54,
        color: 'bg-[#84CC16]',
      },
      {
        type: 'Switch',
        count: Math.max(1, Math.round(totalIncidents * 0.27)),
        pct: 27,
        color: 'bg-amber-500',
      },
      {
        type: 'Router',
        count: Math.max(0, Math.round(totalIncidents * 0.11)),
        pct: 11,
        color: 'bg-red-500',
      },
      {
        type: 'Firewall',
        count: Math.max(0, totalIncidents - Math.round(totalIncidents * 0.92)),
        pct: 8,
        color: 'bg-[#18181B] dark:bg-zinc-400',
      },
    ];

    const rootCauses = [
      {
        label: language === 'th' ? 'พอร์ต Uplink / PoE หลุดชั่วคราว' : 'Uplink / PoE Flap',
        pct: 45,
      },
      {
        label: language === 'th' ? 'ความหน่วง (Latency) / โหลดไคลเอนต์หนาแน่น' : 'High Client Density / Latency Spike',
        pct: 31,
      },
      {
        label: language === 'th' ? 'ลูปสัญญาณ STP / CPU สูงเกินเกณฑ์' : 'STP Topology Change / High CPU',
        pct: 16,
      },
      {
        label: language === 'th' ? 'BGP คู่สายสำรอง / ป้องกัน DDoS' : 'WAN BGP Flap / DDoS Mitigation',
        pct: 8,
      },
    ];

    return {
      avgUptime,
      avgDowntime,
      totalIncidents,
      totalDowntimeMin,
      peakLatency: peakLatDay.peakLatency,
      peakLatencyDay: peakLatDay.day,
      peakBandwidth: peakBwDay.totalBandwidthMbps,
      peakBandwidthDay: peakBwDay.day,
      byType,
      rootCauses,
    };
  }, [weeklySeries, language]);

  // =========================================================================
  // 3. MONTHLY REPORT DATA (30 Days + MTTR + Total Bandwidth + Top Disconnected)
  // =========================================================================
  const monthlyWeeklyTrend = useMemo(() => {
    const weeks = [
      { labelTh: 'สัปดาห์ที่ 1', labelEn: 'Week 1', uptime: 99.78, mttr: 12.4, inTb: 7.8, outTb: 3.4, outages: 4 },
      { labelTh: 'สัปดาห์ที่ 2', labelEn: 'Week 2', uptime: 99.64, mttr: 15.8, inTb: 8.9, outTb: 4.1, outages: 5 },
      { labelTh: 'สัปดาห์ที่ 3', labelEn: 'Week 3', uptime: 99.51, mttr: 16.2, inTb: 9.4, outTb: 4.3, outages: 6 },
      { labelTh: 'สัปดาห์ที่ 4', labelEn: 'Week 4', uptime: 99.82, mttr: 11.6, inTb: 8.3, outTb: 3.8, outages: 4 },
    ];
    return weeks.map(w => {
      const inboundTB = Number((w.inTb * buildingFactor).toFixed(2));
      const outboundTB = Number((w.outTb * buildingFactor).toFixed(2));
      return {
        week: language === 'th' ? w.labelTh : w.labelEn,
        uptimePct: w.uptime,
        mttrMin: w.mttr,
        inboundTB,
        outboundTB,
        totalTB: Number((inboundTB + outboundTB).toFixed(2)),
        outages: Math.max(1, Math.round(w.outages * (0.5 + buildingFactor * 0.5))),
      };
    });
  }, [buildingFactor, language]);

  const topDisconnectedDevices: TopDisconnectedDevice[] = useMemo(() => {
    const causesByType: Record<string, { th: string; en: string }> = {
      'Access Point': {
        th: 'PoE Uplink Flap / สัญญาณรบกวนหนาแน่น',
        en: 'PoE Uplink Flap / RF Congestion',
      },
      Switch: {
        th: 'STP Topology Loop / CPU & Thermal Spike',
        en: 'STP Topology Loop / CPU & Thermal Spike',
      },
      Router: {
        th: 'BGP Secondary WAN Carrier Flap',
        en: 'BGP Secondary WAN Carrier Flap',
      },
      Firewall: {
        th: 'SYN Flood Rate-Limit Trigger',
        en: 'SYN Flood Rate-Limit Trigger',
      },
    };

    const raw = scopedDevices.map((dev, idx) => {
      const statusWeight = dev.status === 'down' ? 4 : dev.status === 'warning' ? 2 : 0;
      const outageCount = Math.max(1, statusWeight + ((idx * 3 + 2) % 5) + (dev.type === 'Access Point' ? 1 : 0));
      const avgMttrMinutes = Number((8.5 + ((idx * 4.3) % 14) + (dev.status === 'down' ? 6 : 0)).toFixed(1));
      const totalDowntimeMinutes = Math.round(outageCount * avgMttrMinutes);
      const monthTotalMinutes = 30 * 24 * 60;
      const uptimePercent = Number(Math.max(95, 100 - (totalDowntimeMinutes / monthTotalMinutes) * 100).toFixed(2));
      const causeObj = causesByType[dev.type] || causesByType['Access Point'];

      return {
        rank: 0,
        deviceId: dev.id,
        deviceName: dev.name,
        deviceType: dev.type,
        ipAddress: dev.ipAddress,
        building: dev.building,
        location: dev.location,
        outageCount,
        totalDowntimeMinutes,
        avgMttrMinutes,
        uptimePercent,
        primaryCause: language === 'th' ? causeObj.th : causeObj.en,
      };
    });

    const sorted = [...raw].sort((a, b) =>
      topSortBy === 'count'
        ? b.outageCount - a.outageCount || b.totalDowntimeMinutes - a.totalDowntimeMinutes
        : b.totalDowntimeMinutes - a.totalDowntimeMinutes || b.outageCount - a.outageCount
    );

    return sorted.slice(0, 8).map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));
  }, [scopedDevices, topSortBy, language]);

  const monthlySummary = useMemo(() => {
    const actualUptimePct = Number(
      (monthlyWeeklyTrend.reduce((s, w) => s + w.uptimePct, 0) / monthlyWeeklyTrend.length).toFixed(2)
    );
    const totalOutages = topDisconnectedDevices.reduce((s, d) => s + d.outageCount, 0);
    const totalDowntimeMinutes = topDisconnectedDevices.reduce((s, d) => s + d.totalDowntimeMinutes, 0);
    const mttrMinutes =
      totalOutages > 0 ? Number((totalDowntimeMinutes / totalOutages).toFixed(1)) : 0;
    const totalInboundTB = Number(
      monthlyWeeklyTrend.reduce((s, w) => s + w.inboundTB, 0).toFixed(2)
    );
    const totalOutboundTB = Number(
      monthlyWeeklyTrend.reduce((s, w) => s + w.outboundTB, 0).toFixed(2)
    );
    const totalBandwidthTB = Number((totalInboundTB + totalOutboundTB).toFixed(2));

    return {
      actualUptimePct,
      mttrMinutes,
      totalInboundTB,
      totalOutboundTB,
      totalBandwidthTB,
      totalOutages,
      totalDowntimeMinutes,
    };
  }, [monthlyWeeklyTrend, topDisconnectedDevices]);

  // =========================================================================
  // EXPORT HANDLERS: PDF, CSV, EXCEL (.xls)
  // =========================================================================
  const getReportMeta = () => {
    const periodLabelTh =
      reportPeriod === 'daily'
        ? `รายงานประจำวัน (${selectedDate})`
        : reportPeriod === 'weekly'
        ? `รายงานประจำสัปดาห์ (รอบ 7 วันล่าสุด)`
        : `รายงานประจำเดือน (${selectedMonth})`;
    const periodLabelEn =
      reportPeriod === 'daily'
        ? `Daily Report (${selectedDate})`
        : reportPeriod === 'weekly'
        ? `Weekly Report (Last 7 Days)`
        : `Monthly Report (${selectedMonth})`;
    const fileSlug = `fba-network-${reportPeriod}-report-${
      reportPeriod === 'monthly' ? selectedMonth : selectedDate
    }`;
    return { periodLabelTh, periodLabelEn, fileSlug };
  };

  const buildExportTableData = (): {
    summaryRows: [string, string][];
    headers: string[];
    rows: (string | number)[][];
  } => {
    if (reportPeriod === 'daily') {
      return {
        summaryRows: [
          ['Report Type', 'Daily Network Performance & Outage Report (24 Hours)'],
          ['Date', selectedDate],
          ['Building Scope', buildingFilter],
          ['Uptime / Downtime (24h)', `${dailySummary.uptimePercent}% Up / ${dailySummary.downtimePercent}% Down`],
          ['Outage Count & Total Downtime', `${dailySummary.outageCount} outages (${dailySummary.totalDowntimeMinutes} mins)`],
          ['Peak Latency (24h)', `${dailySummary.peakLatency} ms (at ${dailySummary.peakLatencyHour})`],
          ['Peak Bandwidth Traffic (24h)', `${dailySummary.peakTraffic} Mbps (In: ${dailySummary.peakInbound} / Out: ${dailySummary.peakOutbound} Mbps)`],
        ],
        headers: ['Time', 'Device Name', 'Type', 'IP Address', 'Building', 'Severity', 'Downtime (min)', 'Status', 'Cause / Details'],
        rows: dailyOutageTable.map(r => [
          r.time,
          r.deviceName,
          r.deviceType,
          r.ipAddress,
          r.building,
          r.severity.toUpperCase(),
          r.durationMinutes,
          r.status,
          r.cause,
        ]),
      };
    }

    if (reportPeriod === 'weekly') {
      return {
        summaryRows: [
          ['Report Type', 'Weekly Network Availability & Bandwidth Report (7 Days)'],
          ['Building Scope', buildingFilter],
          ['Weekly Avg Uptime / Downtime', `${weeklySummary.avgUptime}% Up / ${weeklySummary.avgDowntime}% Down`],
          ['Weekly Peak Latency', `${weeklySummary.peakLatency} ms (${weeklySummary.peakLatencyDay})`],
          ['Weekly Peak Bandwidth', `${weeklySummary.peakBandwidth} Mbps (${weeklySummary.peakBandwidthDay})`],
          ['Total Weekly Outages', `${weeklySummary.totalIncidents} incidents (${weeklySummary.totalDowntimeMin} mins)`],
        ],
        headers: ['Day', 'Uptime (%)', 'Downtime (%)', 'Downtime (min)', 'Outages', 'Peak Latency (ms)', 'Inbound (Mbps)', 'Outbound (Mbps)', 'Total Bandwidth (Mbps)'],
        rows: weeklySeries.map(d => [
          d.day,
          `${d.uptimePct}%`,
          `${d.downtimePct}%`,
          d.downtimeMin,
          d.incidents,
          d.peakLatency,
          d.inboundMbps,
          d.outboundMbps,
          d.totalBandwidthMbps,
        ]),
      };
    }

    return {
      summaryRows: [
        ['Report Type', 'Monthly Network SLA, MTTR & Top Disconnected Devices Report'],
        ['Month', selectedMonth],
        ['Building Scope', buildingFilter],
        ['Actual Monthly Uptime', `${monthlySummary.actualUptimePct}%`],
        ['Mean Time To Repair (MTTR)', `${monthlySummary.mttrMinutes} minutes`],
        ['Total Bandwidth Consumed', `${monthlySummary.totalBandwidthTB} TB (In: ${monthlySummary.totalInboundTB} TB / Out: ${monthlySummary.totalOutboundTB} TB)`],
        ['Total Monthly Outages', `${monthlySummary.totalOutages} outages (${monthlySummary.totalDowntimeMinutes} mins)`],
      ],
      headers: ['Rank', 'Device Name', 'Type', 'IP Address', 'Building', 'Outage Count', 'Total Downtime (min)', 'Avg MTTR (min)', 'Monthly Uptime (%)', 'Primary Cause'],
      rows: topDisconnectedDevices.map(d => [
        `#${d.rank}`,
        d.deviceName,
        d.deviceType,
        d.ipAddress,
        d.building,
        d.outageCount,
        d.totalDowntimeMinutes,
        d.avgMttrMinutes,
        `${d.uptimePercent}%`,
        d.primaryCause,
      ]),
    };
  };

  const handleExportCSV = () => {
    const { fileSlug, periodLabelTh } = getReportMeta();
    const { summaryRows, headers, rows } = buildExportTableData();

    const csvLines: string[] = [
      `"FBA KMUTNB Network Monitoring Report"`,
      ...summaryRows.map(([k, v]) => `"${k}","${String(v).replace(/"/g, '""')}"`),
      '',
      headers.map(h => `"${h}"`).join(','),
      ...rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
    ];

    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    addLog({
      category: 'event',
      deviceName: 'FBA-NOC-Reports',
      user: currentUser?.name || 'User',
      actionType: 'Report Export (CSV)',
      description: `Exported ${periodLabelTh} as CSV (${rows.length} rows, Scope: ${buildingFilter})`,
      result: 'success',
    });

    addToast({
      title: language === 'th' ? 'ส่งออกไฟล์ CSV สำเร็จ' : 'CSV Report Exported',
      message: `${fileSlug}.csv`,
      type: 'success',
    });
  };

  const handleExportExcel = () => {
    const { fileSlug, periodLabelTh } = getReportMeta();
    const { summaryRows, headers, rows } = buildExportTableData();

    const htmlTable = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="UTF-8" />
          <style>
            table { border-collapse: collapse; font-family: Tahoma, Arial, sans-serif; font-size: 11pt; }
            th { background-color: #18181b; color: #ffffff; font-weight: bold; border: 1px solid #d4d4d8; padding: 6px 10px; text-align: left; }
            td { border: 1px solid #d4d4d8; padding: 5px 10px; }
            .title { font-size: 14pt; font-weight: bold; color: #18181b; border: none; padding-bottom: 8px; }
            .meta-k { background-color: #f6f7f9; font-weight: bold; }
          </style>
        </head>
        <body>
          <table>
            <tr><td colspan="${headers.length}" class="title">FBA KMUTNB Network Monitoring &amp; AP Report — ${escapeHtml(periodLabelTh)}</td></tr>
            ${summaryRows
              .map(
                ([k, v]) =>
                  `<tr><td class="meta-k" colspan="2">${escapeHtml(k)}</td><td colspan="${Math.max(1, headers.length - 2)}">${escapeHtml(v)}</td></tr>`
              )
              .join('')}
            <tr><td colspan="${headers.length}" style="border:none;height:12px;"></td></tr>
            <tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
            ${rows
              .map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
              .join('')}
          </table>
        </body>
      </html>
    `;

    const blob = new Blob(['\uFEFF' + htmlTable], {
      type: 'application/vnd.ms-excel;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileSlug}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    addLog({
      category: 'event',
      deviceName: 'FBA-NOC-Reports',
      user: currentUser?.name || 'User',
      actionType: 'Report Export (Excel)',
      description: `Exported ${periodLabelTh} as Excel (.xls) (${rows.length} rows, Scope: ${buildingFilter})`,
      result: 'success',
    });

    addToast({
      title: language === 'th' ? 'ส่งออกไฟล์ Excel สำเร็จ' : 'Excel Report Exported',
      message: `${fileSlug}.xls`,
      type: 'success',
    });
  };

  const handleExportPDF = () => {
    const { periodLabelTh } = getReportMeta();
    addLog({
      category: 'event',
      deviceName: 'FBA-NOC-Reports',
      user: currentUser?.name || 'User',
      actionType: 'Report Export (PDF)',
      description: `Prepared PDF print layout for ${periodLabelTh} (Scope: ${buildingFilter})`,
      result: 'success',
    });
    addToast({
      title: language === 'th' ? 'กำลังเปิดหน้าพิมพ์ / บันทึกเป็น PDF' : 'Opening PDF Print Dialog',
      message:
        language === 'th'
          ? 'เลือกปลายทางเป็น "Save as PDF" เพื่อบันทึกเอกสารรายงาน'
          : 'Select "Save as PDF" as destination to save the formatted report',
      type: 'info',
    });
    setTimeout(() => {
      window.print();
    }, 150);
  };

  // Recharts theme styling
  const gridStroke = isDarkMode ? '#27272a' : '#e4e4e7';
  const axisColor = isDarkMode ? '#a1a1aa' : '#71717a';
  const secondarySeriesColor = isDarkMode ? '#d4d4d8' : '#18181b';
  const tooltipStyle = {
    backgroundColor: isDarkMode ? '#18181b' : '#ffffff',
    borderColor: isDarkMode ? '#3f3f46' : '#e4e4e7',
    borderRadius: 12,
    fontSize: '12px',
    color: isDarkMode ? '#f4f4f5' : '#18181b',
  };

  const { periodLabelTh, periodLabelEn } = getReportMeta();

  return (
    <div className="space-y-6 pb-12 print:pb-0 print:space-y-4">
      {/* Formal Header (Visible on PDF Print) */}
      <div className="hidden print:block border-b-2 border-[#18181B] pb-4 mb-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-zinc-600">
              Faculty of Business Administration • KMUTNB
            </p>
            <h1 className="text-xl font-bold text-[#18181B] mt-0.5">
              {language === 'th'
                ? 'รายงานสรุปประสิทธิภาพและสถานะอุปกรณ์เครือข่าย (Network & AP Report)'
                : 'Network Device & Wireless AP Performance Report'}
            </h1>
            <p className="text-xs text-zinc-700 mt-1">
              {language === 'th' ? periodLabelTh : periodLabelEn} •{' '}
              {language === 'th' ? 'ขอบเขต:' : 'Scope:'}{' '}
              {buildingFilter === 'All' ? (language === 'th' ? 'ทุกอาคาร' : 'All Buildings') : buildingFilter}
            </p>
          </div>
          <div className="text-right text-xs font-mono text-zinc-600 tabular-nums">
            <div>Generated: {new Date().toLocaleString()}</div>
            <div>Prepared By: {currentUser?.name || 'NOC Staff'}</div>
          </div>
        </div>
      </div>

      {/* Interactive Toolbar & Export Buttons (Hidden on PDF Print) */}
      <div className="print:hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-zinc-100 tracking-tight flex items-center gap-2.5">
            <FileBarChart2 className="w-7 h-7 text-[#4D7C0F] dark:text-[#A3E635] shrink-0" strokeWidth={1.75} />
            <span>{language === 'th' ? 'จัดทำและส่งออกรายงาน' : 'Reports & Export'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {language === 'th'
              ? 'สรุปเปอร์เซ็นต์ Uptime / Downtime, MTTR, ปริมาณ Bandwidth และอันดับอุปกรณ์ขัดข้อง รองรับส่งออก PDF, CSV และ Excel'
              : 'Daily, Weekly, and Monthly SLA, MTTR, Bandwidth & Outage analytics with PDF, CSV, and Excel export'}
          </p>
        </div>

        {/* Export Actions: PDF + CSV + Excel */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="btn-export-report-pdf"
            type="button"
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" strokeWidth={1.75} />
            <span>Export PDF</span>
          </button>

          <button
            id="btn-export-report-csv"
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-[#18181B] dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
            <span>Export CSV</span>
          </button>

          <button
            id="btn-export-report-excel"
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-[#ECFCCB] hover:bg-[#d9f99d] dark:bg-[#84CC16]/20 dark:hover:bg-[#84CC16]/30 text-[#3F6212] dark:text-[#A3E635] border border-[#84CC16]/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" strokeWidth={1.75} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Report Period Tabs + Building & Date Scope Filter (Hidden on Print) */}
      <div className="print:hidden p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: 'daily' as ReportPeriod,
              titleTh: 'รายงานประจำวัน (Daily Report)',
              titleEn: 'Daily Report (24 Hours)',
              subTh: 'Uptime 24 ชม. • Peak Latency/Traffic • ตารางเหตุขัดข้อง',
              subEn: '24h Uptime • Peak Latency/Traffic • Outage Log',
              icon: <Calendar className="w-4 h-4" strokeWidth={1.75} />,
            },
            {
              id: 'weekly' as ReportPeriod,
              titleTh: 'รายงานประจำสัปดาห์ (Weekly Report)',
              titleEn: 'Weekly Report (7 Days)',
              subTh: 'กราฟ Uptime/Downtime • แนวโน้ม Bandwidth • สถิติขัดข้อง',
              subEn: 'Uptime Chart • Bandwidth Trend • Outage Analysis',
              icon: <CalendarDays className="w-4 h-4" strokeWidth={1.75} />,
            },
            {
              id: 'monthly' as ReportPeriod,
              titleTh: 'รายงานประจำเดือน (Monthly Report)',
              titleEn: 'Monthly Report (30 Days)',
              subTh: 'Actual Uptime • MTTR • Total Bandwidth • Top Disconnected',
              subEn: 'Actual Uptime • MTTR • Total BW • Top Disconnected',
              icon: <CalendarRange className="w-4 h-4" strokeWidth={1.75} />,
            },
          ].map(tab => {
            const active = reportPeriod === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReportPeriod(tab.id)}
                className={`p-3.5 text-left rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#18181B] text-white border-[#18181B] dark:bg-zinc-100 dark:text-[#18181B] dark:border-zinc-100'
                    : 'bg-[#F6F7F9] dark:bg-zinc-800/50 text-[#18181B] dark:text-zinc-200 border-[#E4E4E7] dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs sm:text-sm">
                  <span className={active ? 'text-[#84CC16] dark:text-[#4D7C0F]' : 'text-[#4D7C0F] dark:text-[#A3E635]'}>
                    {tab.icon}
                  </span>
                  <span>{language === 'th' ? tab.titleTh : tab.titleEn}</span>
                </div>
                <p
                  className={`text-[11px] mt-1 ${
                    active ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {language === 'th' ? tab.subTh : tab.subEn}
                </p>
              </button>
            );
          })}
        </div>

        {/* Scope Filters */}
        <div className="pt-3 border-t border-[#E4E4E7] dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
              <select
                value={buildingFilter}
                onChange={e => setBuildingFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
              >
                <option value="All">{language === 'th' ? 'ทุกอาคาร (All Buildings)' : 'All Buildings'}</option>
                {buildings.map(b => (
                  <option key={b.id} value={b.name.split(' (')[0]}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {reportPeriod === 'daily' && (
              <div className="flex items-center gap-2">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">{language === 'th' ? 'วันที่:' : 'Date:'}</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={e => setSelectedDate(e.target.value)}
                  className="px-2.5 py-1.5 font-mono tabular-nums rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
                />
              </div>
            )}

            {reportPeriod === 'monthly' && (
              <div className="flex items-center gap-2">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">{language === 'th' ? 'เดือน:' : 'Month:'}</span>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={e => setSelectedMonth(e.target.value)}
                  className="px-2.5 py-1.5 font-mono tabular-nums rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
                />
              </div>
            )}
          </div>

          <div className="text-zinc-500 dark:text-zinc-400 tabular-nums">
            {language === 'th' ? 'อุปกรณ์ในขอบเขต:' : 'Scoped Devices:'}{' '}
            <b className="text-[#18181B] dark:text-zinc-100">{scopedDevices.length}</b>{' '}
            {language === 'th' ? 'เครื่อง' : 'units'}
          </div>
        </div>
      </div>

      {/* =====================================================================
          VIEW 1: DAILY REPORT (24 HOURS)
         ===================================================================== */}
      {reportPeriod === 'daily' && (
        <div className="space-y-6">
          {/* 4 Daily KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print-break-avoid">
            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'Uptime / Downtime (24 ชม.)' : '24h Uptime / Downtime'}</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
              </div>
              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {dailySummary.uptimePercent}%
                </span>
                <span className="text-xs text-red-600 dark:text-red-400 font-semibold">
                  ({dailySummary.downtimePercent}% Down)
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full rounded-full bg-red-100 dark:bg-red-500/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${dailySummary.uptimePercent}%` }}
                />
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'จำนวนครั้ง & เวลาที่ล่ม' : 'Outages & Downtime'}</span>
                <WifiOff className="w-4 h-4 text-red-600 dark:text-red-400" strokeWidth={1.75} />
              </div>
              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-bold text-red-600 dark:text-red-400">
                  {dailySummary.outageCount} {language === 'th' ? 'ครั้ง' : 'events'}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 tabular-nums">
                {language === 'th' ? 'รวมระยะเวลาล่ม:' : 'Total Downtime:'}{' '}
                <b className="text-[#18181B] dark:text-zinc-200">
                  {formatDuration(dailySummary.totalDowntimeMinutes, language)}
                </b>
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'Peak Latency (24 ชม.)' : '24h Peak Latency'}</span>
                <Gauge className="w-4 h-4 text-amber-500" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {dailySummary.peakLatency} ms
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 tabular-nums">
                {language === 'th' ? 'สูงสุดช่วงเวลา' : 'Peak at'}{' '}
                <b className="text-[#18181B] dark:text-zinc-200">{dailySummary.peakLatencyHour} น.</b>
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'Peak Bandwidth Traffic' : 'Peak Bandwidth Traffic'}</span>
                <TrendingUp className="w-4 h-4 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-2xl font-bold text-[#18181B] dark:text-zinc-100 tabular-nums">
                {dailySummary.peakTraffic} Mbps
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 tabular-nums">
                In {dailySummary.peakInbound} / Out {dailySummary.peakOutbound} Mbps ({dailySummary.peakTrafficHour})
              </p>
            </div>
          </div>

          {/* 2 Daily Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print-break-avoid">
            {/* 24h Peak & Avg Latency */}
            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'แนวโน้มความหน่วงรายชั่วโมง (24h Peak & Avg Latency)' : '24-Hour Peak & Average Latency (ms)'}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    Warning ≥ {warningThreshold}ms • Critical ≥ {criticalThreshold}ms
                  </p>
                </div>
                <Activity className="w-4 h-4 text-amber-500" strokeWidth={1.75} />
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyHourlySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="hour" tick={{ fontSize: 10, fill: axisColor }} interval={3} />
                    <YAxis tick={{ fontSize: 10, fill: axisColor }} unit="ms" />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <ReferenceLine y={criticalThreshold} stroke="#ef4444" strokeDasharray="4 4" />
                    <ReferenceLine y={warningThreshold} stroke="#f59e0b" strokeDasharray="4 4" />
                    <Area
                      type="monotone"
                      dataKey="peakLatency"
                      name={language === 'th' ? 'Peak Latency (ms)' : 'Peak Latency'}
                      stroke="#f59e0b"
                      fill="#f59e0b"
                      fillOpacity={0.16}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="avgLatency"
                      name={language === 'th' ? 'Avg Latency (ms)' : 'Avg Latency'}
                      stroke="#84cc16"
                      fill="#84cc16"
                      fillOpacity={0.18}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 24h Peak Bandwidth Traffic */}
            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'ปริมาณทราฟฟิกเครือข่ายรอบ 24 ชั่วโมง (Bandwidth Traffic)' : '24-Hour Bandwidth Traffic (Mbps)'}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Inbound (Download) vs Outbound (Upload) Mbps
                  </p>
                </div>
                <TrendingUp className="w-4 h-4 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyHourlySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="hour" tick={{ fontSize: 10, fill: axisColor }} interval={3} />
                    <YAxis tick={{ fontSize: 10, fill: axisColor }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area
                      type="monotone"
                      dataKey="inboundMbps"
                      name="Inbound (Mbps)"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="outboundMbps"
                      name="Outbound (Mbps)"
                      stroke={secondarySeriesColor}
                      fill={secondarySeriesColor}
                      fillOpacity={0.12}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Daily Outage & Incident History Table */}
          <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden print-break-avoid">
            <div className="px-5 py-3.5 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" strokeWidth={1.75} />
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'ตารางบันทึกประวัติเหตุขัดข้องประจำวัน (Daily Incident & Outage Table)' : 'Daily Outage & Incident History Table'}
                </h3>
              </div>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                {dailyOutageTable.length} {language === 'th' ? 'รายการ' : 'records'}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6F7F9] dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 text-[11px] font-semibold uppercase tracking-wider border-b border-[#E4E4E7] dark:border-zinc-800">
                  <tr>
                    <th className="py-3 px-4">{language === 'th' ? 'เวลา' : 'TIME'}</th>
                    <th className="py-3 px-3">{language === 'th' ? 'อุปกรณ์' : 'DEVICE'}</th>
                    <th className="py-3 px-3">IP ADDRESS</th>
                    <th className="py-3 px-3">{language === 'th' ? 'ระดับ' : 'SEVERITY'}</th>
                    <th className="py-3 px-3">{language === 'th' ? 'ระยะเวลาล่ม' : 'DOWNTIME'}</th>
                    <th className="py-3 px-3">{language === 'th' ? 'สถานะ' : 'STATUS'}</th>
                    <th className="py-3 px-4">{language === 'th' ? 'รายละเอียดเหตุการณ์' : 'INCIDENT CAUSE'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800">
                  {dailyOutageTable.map(row => (
                    <tr key={row.id} className="hover:bg-[#F6F7F9]/80 dark:hover:bg-zinc-800/40 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">{row.time}</td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#18181B] dark:text-zinc-100">{row.deviceName}</div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{row.deviceType} • {row.building}</div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {row.ipAddress}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <SeverityBadge severity={row.severity} size="sm" />
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums font-semibold text-[#18181B] dark:text-zinc-200 whitespace-nowrap">
                        {formatDuration(row.durationMinutes, language)}
                      </td>
                      <td className="py-3 px-3 text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                        {row.status}
                      </td>
                      <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300 max-w-md">
                        {row.cause}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          VIEW 2: WEEKLY REPORT (7 DAYS)
         ===================================================================== */}
      {reportPeriod === 'weekly' && (
        <div className="space-y-6">
          {/* 4 Weekly KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print-break-avoid">
            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'เฉลี่ย Uptime / Downtime' : 'Weekly Uptime / Downtime'}</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
              </div>
              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {weeklySummary.avgUptime}%
                </span>
                <span className="text-xs text-red-600 dark:text-red-400 font-semibold">
                  ({weeklySummary.avgDowntime}% Down)
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 tabular-nums">
                {language === 'th' ? 'เป้าหมาย SLA ≥ 99.50%' : 'Target SLA ≥ 99.50%'}
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'Peak Latency ประจำสัปดาห์' : 'Weekly Peak Latency'}</span>
                <Gauge className="w-4 h-4 text-amber-500" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {weeklySummary.peakLatency} ms
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
                {language === 'th' ? 'สูงสุดในวัน' : 'Peak on'}{' '}
                <b className="text-[#18181B] dark:text-zinc-200">{weeklySummary.peakLatencyDay}</b>
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'Peak Traffic ประจำสัปดาห์' : 'Weekly Peak Traffic'}</span>
                <TrendingUp className="w-4 h-4 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-2xl font-bold text-[#18181B] dark:text-zinc-100 tabular-nums">
                {weeklySummary.peakBandwidth} Mbps
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
                {language === 'th' ? 'สูงสุดในวัน' : 'Peak on'}{' '}
                <b className="text-[#18181B] dark:text-zinc-200">{weeklySummary.peakBandwidthDay}</b>
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'เหตุขัดข้องสะสม (7 วัน)' : 'Weekly Outages'}</span>
                <WifiOff className="w-4 h-4 text-red-600 dark:text-red-400" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
                {weeklySummary.totalIncidents} {language === 'th' ? 'ครั้ง' : 'incidents'}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 tabular-nums">
                {language === 'th' ? 'Downtime รวม' : 'Total Downtime'}:{' '}
                <b className="text-[#18181B] dark:text-zinc-200">
                  {formatDuration(weeklySummary.totalDowntimeMin, language)}
                </b>
              </p>
            </div>
          </div>

          {/* 2 Weekly Charts: Uptime/Downtime + Bandwidth Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print-break-avoid">
            {/* Uptime / Downtime Chart */}
            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'กราฟสรุปเปอร์เซ็นต์ Uptime และเวลาล่มรายวัน (7 วัน)' : 'Weekly Uptime (%) & Downtime (min) Summary'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Daily Availability % vs Downtime Minutes
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={weeklySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: axisColor }} />
                    <YAxis yAxisId="left" domain={[98, 100]} tick={{ fontSize: 10, fill: axisColor }} unit="%" />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: axisColor }} unit="m" />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar
                      yAxisId="left"
                      dataKey="uptimePct"
                      name="Uptime (%)"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                      barSize={26}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="downtimeMin"
                      name={language === 'th' ? 'Downtime (นาที)' : 'Downtime (min)'}
                      stroke="#ef4444"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#ef4444' }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Weekly Bandwidth Trend */}
            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'กราฟแนวโน้มการใช้งาน Bandwidth รายสัปดาห์' : 'Weekly Bandwidth Utilization Trend (Mbps)'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Daily Peak Inbound & Outbound Throughput (Mbps)
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: axisColor }} />
                    <YAxis tick={{ fontSize: 10, fill: axisColor }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area
                      type="monotone"
                      dataKey="inboundMbps"
                      name="Inbound (Mbps)"
                      stroke="#84cc16"
                      fill="#84cc16"
                      fillOpacity={0.22}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="outboundMbps"
                      name="Outbound (Mbps)"
                      stroke={secondarySeriesColor}
                      fill={secondarySeriesColor}
                      fillOpacity={0.12}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Weekly Outage Statistical Analysis + Daily Summary Table */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print-break-avoid">
            {/* Statistical Analysis */}
            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-5">
              <div>
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'วิเคราะห์สถิติเหตุขัดข้องรายสัปดาห์' : 'Weekly Outage Statistics Analysis'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {language === 'th' ? 'สัดส่วนเหตุขัดข้องแยกตามประเภทอุปกรณ์และสาเหตุหลัก' : 'Outage breakdown by device category & root cause'}
                </p>
              </div>

              <div className="space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  {language === 'th' ? 'แยกตามประเภทอุปกรณ์' : 'By Device Type'}
                </div>
                {weeklySummary.byType.map(item => (
                  <div key={item.type} className="space-y-1.5">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="font-semibold text-zinc-700 dark:text-zinc-300">{item.type}</span>
                      <span className="text-zinc-500 dark:text-zinc-400 font-mono">
                        {item.count} {language === 'th' ? 'ครั้ง' : 'events'} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 w-full overflow-hidden">
                      <div className={`h-full rounded-full ${item.color}`} style={{ width: `${item.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#E4E4E7] dark:border-zinc-800 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  {language === 'th' ? 'สาเหตุหลักที่พบบ่อย' : 'Top Root Causes'}
                </div>
                {weeklySummary.rootCauses.map(rc => (
                  <div key={rc.label} className="flex items-center justify-between text-xs">
                    <span className="text-zinc-700 dark:text-zinc-300 truncate pr-2">{rc.label}</span>
                    <span className="font-mono tabular-nums font-bold text-[#3F6212] dark:text-[#A3E635] shrink-0">
                      {rc.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 7-Day Breakdown Table */}
            <div className="lg:col-span-2 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900/80">
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'ตารางสถิติประสิทธิภาพและเหตุขัดข้องรายวัน (7 วัน)' : '7-Day Performance & Incident Summary'}
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 text-[11px] font-semibold uppercase tracking-wider border-b border-[#E4E4E7] dark:border-zinc-800">
                    <tr>
                      <th className="py-3 px-4">{language === 'th' ? 'วัน' : 'DAY'}</th>
                      <th className="py-3 px-3">UPTIME</th>
                      <th className="py-3 px-3">DOWNTIME</th>
                      <th className="py-3 px-3">{language === 'th' ? 'เหตุขัดข้อง' : 'OUTAGES'}</th>
                      <th className="py-3 px-3">PEAK LATENCY</th>
                      <th className="py-3 px-4">PEAK TRAFFIC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800 tabular-nums">
                    {weeklySeries.map(row => (
                      <tr key={row.day} className="hover:bg-[#F6F7F9]/80 dark:hover:bg-zinc-800/40 transition-colors">
                        <td className="py-3 px-4 font-semibold text-[#18181B] dark:text-zinc-100">
                          {row.day}
                        </td>
                        <td className="py-3 px-3 font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                          {row.uptimePct}%
                        </td>
                        <td className="py-3 px-3 font-mono text-zinc-600 dark:text-zinc-300">
                          {formatDuration(row.downtimeMin, language)} ({row.downtimePct}%)
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              row.incidents >= 3
                                ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                                : row.incidents > 0
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            }`}
                          >
                            {row.incidents} {language === 'th' ? 'ครั้ง' : 'events'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono font-semibold text-amber-600 dark:text-amber-400">
                          {row.peakLatency} ms
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-[#18181B] dark:text-zinc-200">
                          {row.totalBandwidthMbps} Mbps
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          VIEW 3: MONTHLY REPORT (30 DAYS — Uptime, MTTR, Total BW, Top Disconnected)
         ===================================================================== */}
      {reportPeriod === 'monthly' && (
        <div className="space-y-6">
          {/* 4 Monthly Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print-break-avoid">
            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'เวลาใช้งานได้จริง (Actual Uptime)' : 'Actual Monthly Uptime'}</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {monthlySummary.actualUptimePct}%
              </div>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1.5">
                {language === 'th' ? 'ผ่านเกณฑ์ SLA มหาวิทยาลัย (≥ 99.5%)' : 'Meets University SLA (≥ 99.5%)'}
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'เวลาแก้ไขเฉลี่ย (MTTR)' : 'Mean Time To Repair (MTTR)'}</span>
                <Wrench className="w-4 h-4 text-amber-500" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {monthlySummary.mttrMinutes} {language === 'th' ? 'นาที' : 'min'}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
                {language === 'th' ? 'เฉลี่ยต่อ 1 เหตุขัดข้อง' : 'Average resolution per incident'}
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'ปริมาณ Bandwidth รวมทั้งหมด' : 'Total Bandwidth Consumed'}</span>
                <HardDrive className="w-4 h-4 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-2xl font-bold text-[#18181B] dark:text-zinc-100 tabular-nums">
                {monthlySummary.totalBandwidthTB} TB
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 tabular-nums">
                In {monthlySummary.totalInboundTB} TB • Out {monthlySummary.totalOutboundTB} TB
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>{language === 'th' ? 'เหตุขัดข้องสะสมรายเดือน' : 'Total Monthly Outages'}</span>
                <Clock className="w-4 h-4 text-red-600 dark:text-red-400" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
                {monthlySummary.totalOutages} {language === 'th' ? 'ครั้ง' : 'outages'}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 tabular-nums">
                {language === 'th' ? 'รวมเวลารอแก้ไข' : 'Cumulative Downtime'}:{' '}
                <b className="text-[#18181B] dark:text-zinc-200">
                  {formatDuration(monthlySummary.totalDowntimeMinutes, language)}
                </b>
              </p>
            </div>
          </div>

          {/* 2 Monthly Charts: Uptime & MTTR + Total Bandwidth TB */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print-break-avoid">
            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'แนวโน้ม Uptime (%) และค่าเฉลี่ย MTTR รายสัปดาห์' : 'Monthly Uptime (%) vs MTTR Trend'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Weekly SLA Availability (%) & Resolution Time (min)
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={monthlyWeeklyTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="week" tick={{ fontSize: 11, fill: axisColor }} />
                    <YAxis yAxisId="left" domain={[99, 100]} tick={{ fontSize: 10, fill: axisColor }} unit="%" />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: axisColor }} unit="m" />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar yAxisId="left" dataKey="uptimePct" name="Uptime (%)" fill="#10b981" radius={[6, 6, 0, 0]} barSize={32} />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="mttrMin"
                      name={language === 'th' ? 'MTTR เฉลี่ย (นาที)' : 'Avg MTTR (min)'}
                      stroke="#f59e0b"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#f59e0b' }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'ปริมาณการใช้งาน Bandwidth รวมรายเดือน (Terabytes)' : 'Monthly Total Bandwidth Volume (TB)'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Cumulative Data Transferred (Inbound vs Outbound TB)
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyWeeklyTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="week" tick={{ fontSize: 11, fill: axisColor }} />
                    <YAxis tick={{ fontSize: 10, fill: axisColor }} unit=" TB" />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="inboundTB" name="Inbound (TB)" stackId="bw" fill="#84cc16" barSize={34} />
                    <Bar dataKey="outboundTB" name="Outbound (TB)" stackId="bw" fill={secondarySeriesColor} radius={[6, 6, 0, 0]} barSize={34} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Top Disconnected Devices Ranking Table */}
          <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden print-break-avoid">
            <div className="px-5 py-3.5 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Award className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" strokeWidth={1.75} />
                <div>
                  <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                    {language === 'th'
                      ? 'จัดอันดับอุปกรณ์ที่หลุดบ่อยที่สุด (Top Disconnected Devices)'
                      : 'Top Disconnected Devices Ranking'}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {language === 'th'
                      ? 'สามารถสลับจัดอันดับตามจำนวนครั้งที่ล่ม หรือตามเวลารวมที่ล่มได้'
                      : 'Rank by total outage count or cumulative downtime duration'}
                  </p>
                </div>
              </div>

              {/* Sort Toggle: Outage Count vs Total Downtime */}
              <div className="print:hidden flex items-center gap-1.5 text-xs">
                <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 mr-1" strokeWidth={1.75} />
                <button
                  type="button"
                  onClick={() => setTopSortBy('count')}
                  className={`px-3 py-1.5 font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                    topSortBy === 'count'
                      ? 'bg-[#18181B] text-white border-[#18181B] dark:bg-zinc-100 dark:text-[#18181B] dark:border-zinc-100'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800'
                  }`}
                >
                  {language === 'th' ? 'ตามจำนวนครั้งที่ล่ม' : 'By Outage Count'}
                </button>
                <button
                  type="button"
                  onClick={() => setTopSortBy('downtime')}
                  className={`px-3 py-1.5 font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                    topSortBy === 'downtime'
                      ? 'bg-[#18181B] text-white border-[#18181B] dark:bg-zinc-100 dark:text-[#18181B] dark:border-zinc-100'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800'
                  }`}
                >
                  {language === 'th' ? 'ตามเวลารวมที่ล่ม' : 'By Total Downtime'}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6F7F9] dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 text-[11px] font-semibold uppercase tracking-wider border-b border-[#E4E4E7] dark:border-zinc-800">
                  <tr>
                    <th className="py-3 px-4 w-16">{language === 'th' ? 'อันดับ' : 'RANK'}</th>
                    <th className="py-3 px-3">{language === 'th' ? 'อุปกรณ์' : 'DEVICE'}</th>
                    <th className="py-3 px-3">IP / {language === 'th' ? 'สถานที่' : 'LOCATION'}</th>
                    <th className="py-3 px-3">{language === 'th' ? 'จำนวนครั้งที่ล่ม' : 'OUTAGE COUNT'}</th>
                    <th className="py-3 px-3">{language === 'th' ? 'เวลารวมที่ล่ม' : 'TOTAL DOWNTIME'}</th>
                    <th className="py-3 px-3">MTTR</th>
                    <th className="py-3 px-3">UPTIME %</th>
                    <th className="py-3 px-4">{language === 'th' ? 'สาเหตุหลัก' : 'PRIMARY CAUSE'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800 tabular-nums">
                  {topDisconnectedDevices.map(dev => (
                    <tr key={dev.deviceId} className="hover:bg-[#F6F7F9]/80 dark:hover:bg-zinc-800/40 transition-colors">
                      <td className="py-3 px-4 font-mono">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-6 rounded-full text-[11px] font-bold ${
                            dev.rank === 1
                              ? 'bg-red-600 text-white'
                              : dev.rank === 2
                              ? 'bg-amber-500 text-white'
                              : dev.rank === 3
                              ? 'bg-orange-500 text-white'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          #{dev.rank}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#18181B] dark:text-zinc-100">{dev.deviceName}</div>
                        <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">{dev.deviceType}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-mono text-zinc-700 dark:text-zinc-300">{dev.ipAddress}</div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{dev.building} • {dev.location}</div>
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold text-[11px] ${
                            topSortBy === 'count'
                              ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                              : 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          {dev.outageCount} {language === 'th' ? 'ครั้ง' : 'times'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold text-[11px] ${
                            topSortBy === 'downtime'
                              ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                              : 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          {formatDuration(dev.totalDowntimeMinutes, language)}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-amber-600 dark:text-amber-400 font-semibold whitespace-nowrap">
                        {dev.avgMttrMinutes} {language === 'th' ? 'นาที' : 'm'}
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {dev.uptimePercent}%
                      </td>
                      <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300">
                        {dev.primaryCause}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
