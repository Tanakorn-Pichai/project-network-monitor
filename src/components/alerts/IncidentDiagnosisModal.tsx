import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { NotificationAlert, Device } from '../../types';
import { SeverityBadge } from '../common/SeverityBadge';
import {
  X,
  AlertTriangle,
  Clock,
  MapPin,
  Server,
  Activity,
  CheckCircle2,
  Calendar,
  ShieldAlert,
  ArrowRight,
  ExternalLink,
  Copy,
  Check,
  FileText,
  HelpCircle,
  TrendingUp,
  Cpu,
  Wifi,
  Bell,
  Radio,
} from 'lucide-react';

interface IncidentDiagnosisModalProps {
  alert: NotificationAlert | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenDevice?: (device: Device) => void;
}

export const IncidentDiagnosisModal: React.FC<IncidentDiagnosisModalProps> = ({
  alert,
  isOpen,
  onClose,
  onOpenDevice,
}) => {
  const { devices, logs, language, markAlertAsRead, addToast } = useApp();
  const [copied, setCopied] = useState(false);

  // Find matched device
  const matchedDevice = useMemo(() => {
    if (!alert) return null;
    return devices.find(d => d.id === alert.deviceId || d.name === alert.deviceName) || null;
  }, [alert, devices]);

  // Extract day and filter logs of that specific day
  const alertDate = useMemo(() => {
    if (!alert) return new Date();
    const d = new Date(alert.createdAt);
    return isNaN(d.getTime()) ? new Date() : d;
  }, [alert]);

  const alertDayString = useMemo(() => {
    return alertDate.toISOString().slice(0, 10);
  }, [alertDate]);

  // Logs of that day related to this device or system events within 30-day window
  const dayLogs = useMemo(() => {
    if (!alert) return [];
    return logs.filter(log => {
      const logDay = new Date(log.timestamp).toISOString().slice(0, 10);
      const isSameDay = logDay === alertDayString;
      const isSameDevice =
        (log.deviceId && log.deviceId === alert.deviceId) ||
        (log.deviceName && log.deviceName === alert.deviceName) ||
        (log.ipAddress && log.ipAddress === alert.ipAddress);
      return isSameDay && (isSameDevice || log.actionType.toLowerCase().includes('alert'));
    }).slice(0, 8);
  }, [alert, logs, alertDayString]);

  if (!isOpen || !alert) return null;

  // Format date in Thai / English
  const formattedDateStr = language === 'th'
    ? alertDate.toLocaleDateString('th-TH', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : alertDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

  const formattedTimeStr = alertDate.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  // Default diagnostic fallback if not predefined
  const rootCauseText = alert.rootCause || (
    language === 'th'
      ? `ระบบตรวจพบค่าชี้วัดของอุปกรณ์ ${alert.deviceName} เกินกว่าเกณฑ์ความปลอดภัยที่กำหนดไว้ (${alert.message}) โดยกลไกการเฝ้าระวัง ICMP/SNMP ตรวจพบความผิดปกติของการสื่อสารในเครือข่าย ส่งผลให้ระบบยกระดับการแจ้งเตือนตามนโยบาย`
      : `The system detected that device ${alert.deviceName} exceeded safe operating telemetry thresholds (${alert.message}). Network telemetry watchdogs triggered this incident.`
  );

  const triggerMetric = alert.triggerMetric || {
    metricName: alert.deviceType === 'Access Point' ? 'ICMP Ping & Client Connectivity' : 'Device Telemetry / Health State',
    threshold:
      alert.severity === 'recovery'
        ? 'Status: UP & ICMP Ping Normal'
        : alert.severity === 'critical' || alert.severity === 'high' || alert.severity === 'disaster'
        ? 'Packet Loss > 50% หรือ Timeout > 3,000ms'
        : 'ค่าตรวจวัดเกินเกณฑ์กำหนด',
    actualValue:
      alert.severity === 'recovery'
        ? 'Online / Restored (0% Loss)'
        : alert.message.includes('offline')
        ? '100% Packet Loss (Unreachable)'
        : 'เกณฑ์ตรวจวัดผิดปกติ (Threshold Breached)',
    status: (alert.severity === 'recovery' ? 'warning' : 'critical') as 'warning' | 'critical',
  };

  const timelineEvents = alert.incidentTimeline || [
    {
      time: '10:15:00',
      title: language === 'th' ? 'สถานะปกติก่อนเกิดเหตุ' : 'Normal Baseline State',
      description: language === 'th' ? 'อุปกรณ์ตอบสนองปกติ Latency เฉลี่ย 3.4ms ไม่พบข้อผิดพลาด' : 'Device telemetry healthy, avg latency 3.4ms',
      type: 'normal' as const,
    },
    {
      time: '10:22:30',
      title: language === 'th' ? 'เริ่มพบความผิดปกติ' : 'Anomaly Inception',
      description: language === 'th' ? 'สัญญาณแพ็กเก็ตเริ่มสะดุดหรือมีการส่งคำขอเกินขีดจำกัด' : 'Packet latency jitter observed on uplink interface',
      type: 'anomaly' as const,
    },
    {
      time: formattedTimeStr,
      title: language === 'th' ? 'ระบบตรวจพบและยิงแจ้งเตือน (Alert Trigger)' : 'System Alert Triggered',
      description: alert.message,
      type: 'trigger' as const,
    },
    {
      time: '10:25:05',
      title: language === 'th' ? 'กระจายการแจ้งเตือนไปยังผู้ดูแล' : 'Notification Dispatched',
      description: language === 'th' ? 'ส่งสัญญาณเตือนผ่าน Telegram Bot, เสียง Chime ในระบบ และลงบันทึกใน Audit Logs' : 'Telegram alert pushed & audio alarm sounded for NOC administrators',
      type: 'action' as const,
    },
    {
      time: '10:28:00',
      title: language === 'th' ? 'การติดตามและสถานะปัจจุบัน' : 'Current Status & Mitigation',
      description: language === 'th' ? 'ระบบจัดเก็บบันทึกประวัติ และเปิดให้เจ้าหน้าที่เข้าตรวจสอบทางกายภาพหรือรีโมต' : 'Incident archived in 30-day logs; technician investigating',
      type: 'recovery' as const,
    },
  ];

  const handleCopySummary = () => {
    const summary = `[FBA Network Incident Report]\n` +
      `Incident ID: ${alert.id}\n` +
      `Date: ${formattedDateStr} ${formattedTimeStr}\n` +
      `Device: ${alert.deviceName} (${alert.ipAddress})\n` +
      `Type: ${alert.deviceType} | Location: ${alert.building} - ${alert.location}\n` +
      `Severity: ${alert.severity.toUpperCase()}\n` +
      `Message: ${alert.message}\n` +
      `Root Cause: ${rootCauseText}\n` +
      `Trigger: ${triggerMetric.metricName} (Actual: ${triggerMetric.actualValue} vs Threshold: ${triggerMetric.threshold})\n` +
      `Logs Retention: Stored within 30-day policy\n`;

    navigator.clipboard.writeText(summary);
    setCopied(true);
    addToast({
      title: language === 'th' ? 'คัดลอกสรุปเหตุการณ์แล้ว' : 'Copied Incident Summary',
      message: language === 'th' ? 'บันทึกรายงานเหตุการณ์ไปยังคลิปบอร์ดแล้ว' : 'Incident summary copied to clipboard',
      type: 'success',
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAcknowledge = () => {
    markAlertAsRead(alert.id);
    addToast({
      title: language === 'th' ? 'รับทราบเหตุการณ์แล้ว' : 'Incident Acknowledged',
      message: `${alert.deviceName} - ${language === 'th' ? 'บันทึกสถานะอ่านแล้วเรียบร้อย' : 'Marked as read'}`,
      type: 'info',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/50 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="relative w-full max-w-4xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 shadow-xl rounded-2xl my-6 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Accent Bar */}
        <div
          className={`h-1.5 w-full ${
            alert.severity === 'critical' || alert.severity === 'disaster' || alert.severity === 'high'
              ? 'bg-[#EF4444]'
              : alert.severity === 'warning' || alert.severity === 'average'
              ? 'bg-[#F59E0B]'
              : alert.severity === 'recovery'
              ? 'bg-[#10B981]'
              : 'bg-[#84CC16]'
          }`}
        />

        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 flex items-start justify-between gap-4 bg-[#FAFAFA] dark:bg-zinc-800/50">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="font-mono text-xs font-semibold text-zinc-600 dark:text-zinc-300 bg-[#F4F4F5] dark:bg-zinc-800 px-2.5 py-0.5 rounded-full">
                {alert.id}
              </span>
              <SeverityBadge severity={alert.severity} size="sm" />
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#ECFCCB] dark:bg-lime-950/60 text-[#4D7C0F] dark:text-[#84CC16]">
                {alert.status === 'unread' ? (language === 'th' ? 'ค้างอยู่ (Unread)' : 'Unread') : (language === 'th' ? 'รับทราบแล้ว (Read)' : 'Read')}
              </span>
              <span className="text-xs text-zinc-400 dark:text-zinc-500">
                • {language === 'th' ? 'เก็บบันทึกในประวัติ 30 วัน' : 'Retained in 30-Day Logs'}
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-[#18181B] dark:text-zinc-100 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#EF4444] shrink-0" strokeWidth={1.75} />
              <span>
                {language === 'th'
                  ? 'รายงานการวิเคราะห์เหตุการณ์และสาเหตุแจ้งเตือน'
                  : 'Incident Root Cause & Day Diagnostic Report'}
              </span>
            </h2>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {language === 'th'
                ? 'รายละเอียดเจาะลึก: วันนั้นเกิดอะไรขึ้น และทำไมระบบถึงส่งสัญญาณแจ้งเตือน'
                : 'Diagnostic Breakdown: What happened on that day and why the system raised an alert'}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            title="Close modal"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Section: Affected Device & Incident Timestamp Card */}
          <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-zinc-400 block mb-1 font-semibold text-[11px]">
                {language === 'th' ? 'วันและเวลาเกิดเหตุ' : 'Incident Timestamp'}
              </span>
              <div className="flex items-center gap-1.5 font-semibold text-[#18181B] dark:text-zinc-100">
                <Calendar className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
                <span>{formattedDateStr}</span>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-500 mt-0.5 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                <span>{formattedTimeStr} น.</span>
              </div>
            </div>

            <div>
              <span className="text-zinc-400 block mb-1 font-semibold text-[11px]">
                {language === 'th' ? 'อุปกรณ์ที่เกิดเหตุ' : 'Affected Device'}
              </span>
              <div className="font-semibold text-[#18181B] dark:text-zinc-100 flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
                <span className="truncate">{alert.deviceName}</span>
              </div>
              <div className="text-zinc-500 mt-0.5">
                IP: <span className="font-mono font-semibold text-[#18181B] dark:text-zinc-200">{alert.ipAddress}</span> ({alert.deviceType})
              </div>
            </div>

            <div>
              <span className="text-zinc-400 block mb-1 font-semibold text-[11px]">
                {language === 'th' ? 'สถานที่ติดตั้ง' : 'Physical Location'}
              </span>
              <div className="font-semibold text-[#18181B] dark:text-zinc-100 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#EF4444]" strokeWidth={1.75} />
                <span className="truncate">{alert.building}</span>
              </div>
              <div className="text-zinc-500 truncate mt-0.5">
                {alert.location}
              </div>
            </div>

            <div>
              <span className="text-zinc-400 block mb-1 font-semibold text-[11px]">
                {language === 'th' ? 'นโยบายการจัดเก็บ Logs' : 'Log Retention Window'}
              </span>
              <div className="font-semibold text-[#059669] dark:text-[#10B981] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" strokeWidth={1.75} />
                <span>{language === 'th' ? 'เก็บย้อนหลัง 30 วัน' : 'Active 30 Days'}</span>
              </div>
              <div className="text-zinc-400 text-[11px] mt-0.5">
                {language === 'th' ? 'หมุนเวียนล้างประวัติเก่าอัตโนมัติ' : 'Auto-purged after 30 days'}
              </div>
            </div>
          </div>

          {/* Section 1: ทำไมระบบถึงขึ้นแจ้งเตือน? (Why did the system raise an alert? - Root Cause & Metric Violations) */}
          <div className="border border-red-200/80 dark:border-red-900/50 bg-[#FEF2F2]/60 dark:bg-red-950/15 p-5 rounded-2xl">
            <div className="flex items-center gap-2.5 mb-3.5">
              <div className="w-2.5 h-2.5 bg-[#EF4444] rounded-full shrink-0" />
              <h3 className="text-base font-semibold text-[#18181B] dark:text-zinc-100 tracking-tight">
                {language === 'th' ? '1. ทำไมระบบถึงขึ้นแจ้งเตือน? (Root Cause & Detection)' : '1. Why the system raised this alert?'}
              </h3>
              <span className="ml-auto text-[11px] font-medium text-[#DC2626] dark:text-red-400 bg-white dark:bg-red-950/60 border border-red-200 dark:border-red-900/60 px-2.5 py-0.5 rounded-full">
                {language === 'th' ? 'สาเหตุต้นตอ' : 'Root Cause'}
              </span>
            </div>

            {/* Root Cause Banner */}
            <div className="p-4 bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 rounded-xl text-zinc-700 dark:text-zinc-200 text-sm leading-relaxed mb-4">
              <div className="font-semibold text-[#DC2626] dark:text-red-400 mb-1.5 flex items-center gap-1.5 text-xs uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#EF4444]" strokeWidth={1.75} />
                <span>{language === 'th' ? 'คำอธิบายสาเหตุเชิงเทคนิค' : 'Technical Root Cause Analysis'}</span>
              </div>
              <p className="font-medium text-[#18181B] dark:text-zinc-100">
                {rootCauseText}
              </p>
              {alert.details && (
                <p className="mt-2.5 text-xs font-mono text-zinc-500 dark:text-zinc-400 bg-[#F6F7F9] dark:bg-zinc-800/70 p-3 rounded-xl border border-[#E4E4E7] dark:border-zinc-800">
                  {alert.details}
                </p>
              )}
            </div>

            {/* Metric Comparison Table: Actual Detected vs Threshold */}
            <div className="overflow-x-auto rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6F7F9] dark:bg-zinc-800/70 text-zinc-500 dark:text-zinc-400 uppercase text-[10px] tracking-wider border-b border-[#E4E4E7] dark:border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-3.5 font-semibold">{language === 'th' ? 'ค่าตรวจวัด (Parameter)' : 'Metric'}</th>
                    <th className="py-2.5 px-3.5 font-semibold">{language === 'th' ? 'ค่าที่ตรวจพบจริงขณะเกิดเหตุ' : 'Detected Value'}</th>
                    <th className="py-2.5 px-3.5 font-semibold">{language === 'th' ? 'เกณฑ์ปลอดภัยที่ตั้งไว้' : 'Configured Threshold'}</th>
                    <th className="py-2.5 px-3.5 font-semibold">{language === 'th' ? 'ผลการตรวจสอบ' : 'Evaluation'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7] dark:divide-zinc-800 text-zinc-700 dark:text-zinc-200">
                  <tr className="bg-[#FEF2F2]/60 dark:bg-red-950/20 font-semibold">
                    <td className="py-2.5 px-3.5 flex items-center gap-1.5 text-[#18181B] dark:text-zinc-100">
                      <TrendingUp className="w-3.5 h-3.5 text-[#EF4444]" strokeWidth={1.75} />
                      <span>{triggerMetric.metricName}</span>
                    </td>
                    <td className="py-2.5 px-3.5 text-[#DC2626] dark:text-red-400 font-bold text-sm tabular-nums">
                      {triggerMetric.actualValue}
                    </td>
                    <td className="py-2.5 px-3.5 text-zinc-500 font-normal tabular-nums">
                      {triggerMetric.threshold}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-semibold tracking-wider uppercase">
                        {language === 'th' ? 'เกินเกณฑ์แจ้งเตือน' : 'Threshold Breached'}
                      </span>
                    </td>
                  </tr>

                  {alert.secondaryMetrics && alert.secondaryMetrics.map((sec, idx) => (
                    <tr key={idx} className="hover:bg-[#F6F7F9]/60 dark:hover:bg-zinc-800/40 transition-colors">
                      <td className="py-2.5 px-3.5 text-[#18181B] dark:text-zinc-200 font-medium">
                        {sec.metricName}
                      </td>
                      <td className="py-2.5 px-3.5 text-[#D97706] dark:text-amber-400 font-semibold tabular-nums">
                        {sec.actualValue}
                      </td>
                      <td className="py-2.5 px-3.5 text-zinc-500 tabular-nums">
                        {sec.threshold}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFFBEB] dark:bg-amber-950/60 text-[#D97706] dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50 text-[10px] font-semibold">
                          {sec.status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: วันนั้นเกิดอะไรขึ้น? (What happened on that day? - Day Timeline & Event Flow) */}
          <div className="border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 rounded-2xl">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-2.5 h-2.5 bg-[#18181B] dark:bg-[#84CC16] rounded-full shrink-0" />
              <h3 className="text-base font-semibold text-[#18181B] dark:text-zinc-100 tracking-tight">
                {language === 'th'
                  ? `2. วันนั้นเกิดอะไรขึ้น? (ลำดับเหตุการณ์ วันที่ ${formattedDateStr})`
                  : `2. What happened on that day? (Event Sequence for ${formattedDateStr})`}
              </h3>
            </div>

            {/* Vertical Stepper Timeline */}
            <div className="relative pl-6 sm:pl-8 space-y-5 before:absolute before:left-3 sm:before:left-4 before:top-2 before:bottom-2 before:w-px before:bg-[#E4E4E7] dark:before:bg-zinc-800">
              {timelineEvents.map((ev, idx) => {
                const isTrigger = ev.type === 'trigger';
                const isNormal = ev.type === 'normal';
                const isAction = ev.type === 'action';

                return (
                  <div key={idx} className="relative group">
                    {/* Circle Node */}
                    <div
                      className={`absolute -left-6 sm:-left-8 top-1 w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 flex items-center justify-center text-xs font-semibold tabular-nums transition-transform ${
                        isTrigger
                          ? 'bg-[#EF4444] text-white border-red-200 dark:border-red-900 scale-105'
                          : isNormal
                          ? 'bg-[#10B981] text-white border-emerald-200 dark:border-emerald-900'
                          : isAction
                          ? 'bg-[#18181B] dark:bg-[#84CC16] text-white dark:text-[#18181B] border-zinc-200 dark:border-lime-900'
                          : 'bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-[#E4E4E7] dark:border-zinc-700'
                      }`}
                    >
                      {idx + 1}
                    </div>

                    <div
                      className={`p-3.5 border rounded-xl transition-colors ${
                        isTrigger
                          ? 'bg-[#FEF2F2]/70 dark:bg-red-950/25 border-red-200 dark:border-red-900/60'
                          : 'bg-[#F6F7F9]/80 dark:bg-zinc-800/40 border-[#E4E4E7] dark:border-zinc-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <span
                          className={`text-xs sm:text-sm font-semibold ${
                            isTrigger ? 'text-[#DC2626] dark:text-red-300' : 'text-[#18181B] dark:text-zinc-100'
                          }`}
                        >
                          {ev.title}
                        </span>
                        <span className="text-xs font-medium tabular-nums text-zinc-500 dark:text-zinc-400 bg-white dark:bg-zinc-900 px-2.5 py-0.5 rounded-full border border-[#E4E4E7] dark:border-zinc-700">
                          {ev.time} น.
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                        {ev.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 3: บันทึก Logs ของอุปกรณ์ในวันนั้น (Day's System Logs - ภายใน 30 วัน) */}
          <div className="border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 rounded-2xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 bg-[#84CC16] rounded-full shrink-0" />
                <h3 className="text-base font-semibold text-[#18181B] dark:text-zinc-100 tracking-tight">
                  {language === 'th'
                    ? `3. บันทึก Audit Logs ในวันนั้น (จัดเก็บย้อนหลัง 30 วัน)`
                    : `3. Audit Logs of that Day (Retained within 30-Day Policy)`}
                </h3>
              </div>
              <span className="inline-flex items-center text-[11px] font-medium text-[#059669] dark:text-[#10B981] bg-[#ECFDF5] dark:bg-emerald-950/50 px-2.5 py-0.5 rounded-full border border-emerald-200/70 dark:border-emerald-800/50">
                {language === 'th' ? 'นโยบาย 30 วัน: มีผลบังคับใช้' : '30-Day Auto Retention Active'}
              </span>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {language === 'th'
                ? `รายการประวัติการทำงานและแจ้งเตือนของ ${alert.deviceName} ที่เกิดขึ้นในวันที่ ${formattedDateStr}`
                : `Audit entries recorded for ${alert.deviceName} on ${formattedDateStr}`}
            </p>

            <div className="overflow-x-auto rounded-xl border border-[#E4E4E7] dark:border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6F7F9] dark:bg-zinc-800/70 text-zinc-500 dark:text-zinc-400 text-[10px] uppercase tracking-wider border-b border-[#E4E4E7] dark:border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-3.5 font-semibold">{language === 'th' ? 'เวลา' : 'Time'}</th>
                    <th className="py-2.5 px-3.5 font-semibold">{language === 'th' ? 'ประเภทคำสั่ง/เหตุการณ์' : 'Action / Event'}</th>
                    <th className="py-2.5 px-3.5 font-semibold">{language === 'th' ? 'ผู้ดำเนินการ/ระบบ' : 'User / Actor'}</th>
                    <th className="py-2.5 px-3.5 font-semibold">{language === 'th' ? 'สถานะ' : 'Result'}</th>
                    <th className="py-2.5 px-3.5 font-semibold">{language === 'th' ? 'รายละเอียด' : 'Description'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7] dark:divide-zinc-800">
                  {dayLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-5 text-center text-zinc-400">
                        {language === 'th'
                          ? 'ไม่มีบันทึกคำสั่งเพิ่มเติมในวันดังกล่าว (อยู่ในช่วงจัดเก็บ 30 วัน)'
                          : 'No additional audit records for this specific device on this date'}
                      </td>
                    </tr>
                  ) : (
                    dayLogs.map((lg, idx) => (
                      <tr key={idx} className="hover:bg-[#F6F7F9]/70 dark:hover:bg-zinc-800/40 transition-colors">
                        <td className="py-2.5 px-3.5 text-zinc-500 dark:text-zinc-400 whitespace-nowrap tabular-nums">
                          {new Date(lg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                        <td className="py-2.5 px-3.5 font-semibold text-[#18181B] dark:text-zinc-100 font-mono">
                          {lg.actionType}
                        </td>
                        <td className="py-2.5 px-3.5 text-zinc-600 dark:text-zinc-300">
                          {lg.user}
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                              lg.result === 'success'
                                ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-300'
                                : lg.result === 'failed'
                                ? 'bg-[#FEF2F2] dark:bg-red-950/60 text-[#DC2626] dark:text-red-300'
                                : 'bg-[#FFFBEB] dark:bg-amber-950/60 text-[#D97706] dark:text-amber-300'
                            }`}
                          >
                            {lg.result.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-zinc-600 dark:text-zinc-300 max-w-xs truncate">
                          {lg.description}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 4: ผลกระทบและแนวทางการแก้ไข (Impact & Recommended Remediation) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Impact */}
            <div className="p-4 bg-[#FFFBEB]/80 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 rounded-2xl text-xs">
              <span className="font-semibold text-[#B45309] dark:text-amber-300 mb-1.5 text-sm flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.75} />
                <span>{language === 'th' ? 'ผลกระทบต่อผู้ใช้งาน (User Impact)' : 'User & Service Impact'}</span>
              </span>
              <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {alert.userImpact || (
                  language === 'th'
                    ? `ส่งผลกระทบต่อสัญญาณเครือข่ายบริเวณ ${alert.building} (${alert.location}) ผู้ใช้งานอาจพบปัญหาเชื่อมต่อสะดุดหรือไม่สามารถใช้อินเทอร์เน็ตได้ชั่วคราว`
                    : `Network clients in ${alert.building} (${alert.location}) may experience intermittent connectivity or loss of Internet access.`
                )}
              </p>
            </div>

            {/* Recommended Action */}
            <div className="p-4 bg-[#ECFCCB]/60 dark:bg-lime-950/20 border border-lime-300/60 dark:border-lime-900/50 rounded-2xl text-xs">
              <span className="font-semibold text-[#3F6212] dark:text-[#84CC16] mb-1.5 text-sm flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
                <span>{language === 'th' ? 'แนวทางแก้ไขที่แนะนำ (Recommended Actions)' : 'Recommended Actions'}</span>
              </span>
              <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {alert.recommendedAction || (
                  language === 'th'
                    ? `1. ทดสอบส่ง Ping ตรวจสอบการตอบสนอง 2. ตรวจสอบสถานะพอร์ตสวิตช์ฝั่งเชื่อมโยง (Uplink Interface) 3. ส่งคำสั่งรีสตาร์ทจ่ายไฟ PoE ผ่าน Web Console หรือส่งช่างตรวจสอบตู้แร็ค`
                    : `1. Run ICMP ping diagnostic. 2. Verify physical patch cable & uplink switch port. 3. Initiate soft reboot via management console.`
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="px-6 py-4 border-t border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopySummary}
              className="px-3.5 py-2 text-xs font-medium border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[#18181B] dark:text-zinc-200 transition-colors flex items-center gap-1.5 cursor-pointer rounded-xl"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
              <span>{copied ? (language === 'th' ? 'คัดลอกแล้ว' : 'Copied!') : (language === 'th' ? 'คัดลอกรายงาน' : 'Copy Report')}</span>
            </button>

            {alert.status === 'unread' && (
              <button
                onClick={handleAcknowledge}
                className="px-3.5 py-2 text-xs font-semibold bg-[#ECFCCB] dark:bg-lime-950/60 text-[#3F6212] dark:text-[#84CC16] border border-lime-300/70 dark:border-lime-800/60 hover:bg-lime-200/80 dark:hover:bg-lime-900/60 transition-colors flex items-center gap-1.5 cursor-pointer rounded-xl"
              >
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'th' ? 'รับทราบเหตุการณ์ (Acknowledge)' : 'Acknowledge'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {matchedDevice && onOpenDevice && (
              <button
                onClick={() => {
                  onClose();
                  onOpenDevice(matchedDevice);
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors flex items-center gap-1.5 cursor-pointer rounded-xl"
              >
                <Activity className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'th' ? 'เปิดดู Telemetry อุปกรณ์' : 'Inspect Device Telemetry'}</span>
                <ExternalLink className="w-3 h-3 ml-0.5" strokeWidth={1.75} />
              </button>
            )}

            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium bg-white dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-[#18181B] dark:text-zinc-200 transition-colors cursor-pointer rounded-xl"
            >
              {language === 'th' ? 'ปิด' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
