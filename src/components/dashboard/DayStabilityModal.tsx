import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { SeverityBadge } from '../common/SeverityBadge';
import {
  X,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Server,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Info,
  ExternalLink,
  Activity,
  FileText,
} from 'lucide-react';
import { SeverityLevel } from '../../types';

export interface DayIncident {
  time: string;
  deviceId: string;
  deviceName: string;
  ipAddress: string;
  severity: SeverityLevel;
  type: string;
  title: string;
  cause: string;
  resolution: string;
}

export interface DayStabilityRecord {
  dayIndex: number; // 0 to 29 (0 = 29 days ago, 29 = Today)
  daysAgo: number;  // 29 to 0
  date: Date;
  dateFormattedTh: string;
  dateFormattedEn: string;
  relativeLabelTh: string;
  relativeLabelEn: string;
  status: 'up' | 'warning' | 'down';
  uptimePercentage: number;
  downtimeMinutes: number;
  avgLatencyMs: number;
  packetLossPercent: number;
  incidents: DayIncident[];
  summaryTh: string;
  summaryEn: string;
}

interface DayStabilityModalProps {
  day: DayStabilityRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSelectDay: (dayIndex: number) => void;
  totalDays?: number;
}

export const DayStabilityModal: React.FC<DayStabilityModalProps> = ({
  day,
  isOpen,
  onClose,
  onSelectDay,
  totalDays = 30,
}) => {
  const {
    language,
    setCurrentView,
    setSelectedDeviceId,
    logs,
    notifications,
    openIncidentDiagnosis,
    logRetentionDays,
  } = useApp();

  const isTh = language === 'th';
  const hasPrev = day ? day.dayIndex > 0 : false;
  const hasNext = day ? day.dayIndex < totalDays - 1 : false;

  // Filter logs for this specific date within 30-day window
  const dayLogs = useMemo(() => {
    if (!day) return [];
    const targetDayStr = day.date.toISOString().slice(0, 10);
    return logs.filter(l => {
      const lDayStr = new Date(l.timestamp).toISOString().slice(0, 10);
      return lDayStr === targetDayStr;
    });
  }, [day, logs]);

  if (!isOpen || !day) return null;

  const handleInspectDevice = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    setCurrentView('devices');
    onClose();
  };

  const handleViewLogsOfThisDay = () => {
    setCurrentView('logs');
    onClose();
  };

  const handleOpenIncidentDiagnosis = (inc: DayIncident) => {
    // Check if an existing notification matches
    const match = notifications.find(
      n => n.deviceId === inc.deviceId || n.deviceName === inc.deviceName
    );

    if (match) {
      openIncidentDiagnosis(match);
    } else {
      openIncidentDiagnosis({
        id: 'ALT-' + day.daysAgo + '-' + inc.deviceId,
        deviceId: inc.deviceId,
        deviceName: inc.deviceName,
        deviceType: inc.deviceName.toLowerCase().includes('ap') ? 'Access Point' : 'Switch',
        ipAddress: inc.ipAddress,
        building: 'Building B (Labs & Innovation)',
        location: 'IDF Rack B-210',
        message: inc.title,
        severity: inc.severity,
        status: 'unread',
        createdAt: day.date.toISOString(),
        details: `${inc.type} - ${inc.cause}`,
        rootCause: inc.cause,
        triggerMetric: {
          metricName: inc.type,
          actualValue: day.status === 'down' ? '100% Packet Loss / Timeout' : 'High Load',
          threshold: 'เกณฑ์ความปลอดภัยของระบบ',
          status: day.status === 'down' ? 'critical' : 'warning',
        },
        incidentTimeline: [
          {
            time: inc.time,
            title: inc.title,
            description: inc.cause,
            type: 'trigger',
          },
          {
            time: inc.time,
            title: isTh ? 'แนวทางแก้ไข' : 'Resolution',
            description: inc.resolution,
            type: 'action',
          },
        ],
        userImpact: isTh ? 'ผู้ใช้งานในพื้นที่อาจไม่สามารถใช้งานอินเทอร์เน็ตได้ชั่วคราว' : 'Users in this sector may experience intermittent loss of connectivity',
        recommendedAction: inc.resolution,
      });
    }
  };

  const getStatusBadge = () => {
    switch (day.status) {
      case 'down':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF2F2] text-[#DC2626] dark:bg-rose-950/60 dark:text-[#EF4444] border border-[#FECACA]/80 dark:border-rose-900 text-xs font-semibold">
            <XCircle className="w-3.5 h-3.5 text-[#EF4444]" strokeWidth={1.75} />
            <span>{isTh ? 'เกิดเหตุขัดข้อง (Downtime / Outage)' : 'Downtime / Outage'}</span>
          </span>
        );
      case 'warning':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFBEB] text-[#D97706] dark:bg-amber-950/60 dark:text-[#F59E0B] border border-[#FDE68A]/80 dark:border-amber-900 text-xs font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.75} />
            <span>{isTh ? 'แจ้งเตือนเฝ้าระวัง (Warning / High Load)' : 'Warning / High Load'}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF5] text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981] border border-[#A7F3D0]/80 dark:border-emerald-900 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" strokeWidth={1.75} />
            <span>{isTh ? 'ระบบเสถียรปกติ (100% Operational)' : '100% Operational'}</span>
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-zinc-950/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#FAFAFA] dark:bg-zinc-800/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#ECFCCB] dark:bg-lime-950/60 text-[#4D7C0F] dark:text-[#84CC16]">
              <Calendar className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-base sm:text-lg font-bold text-[#18181B] dark:text-zinc-100">
                  {isTh ? `บันทึกความเสถียร: ${day.dateFormattedTh}` : `Stability Report: ${day.dateFormattedEn}`}
                </h3>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                  ({isTh ? day.relativeLabelTh : day.relativeLabelEn})
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {isTh ? 'รายงานประวัติสถานะเครือข่ายและสาเหตุการแจ้งเตือน (30-Day Window)' : 'Daily incident audit & telemetry root cause (30-day window)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 rounded-xl hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 cursor-pointer transition-colors"
            title="Close modal"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Day Status & Quick Prev/Next Navigation */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="text-xs text-zinc-500 font-medium">{isTh ? 'สถานะสรุป:' : 'Status:'}</div>
              {getStatusBadge()}
            </div>

            {/* Pagination between 30 days */}
            <div className="flex items-center gap-1.5 self-end sm:self-auto text-xs tabular-nums">
              <button
                type="button"
                disabled={!hasPrev}
                onClick={() => onSelectDay(day.dayIndex - 1)}
                className="flex items-center gap-1 px-3 py-1.5 border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-300 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer rounded-xl font-medium"
                title={isTh ? 'วันก่อนหน้า' : 'Previous day'}
              >
                <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{isTh ? 'ก่อนหน้า' : 'Prev'}</span>
              </button>
              <span className="px-2 py-1 text-zinc-500 text-xs font-medium">
                {day.dayIndex + 1} / {totalDays}
              </span>
              <button
                type="button"
                disabled={!hasNext}
                onClick={() => onSelectDay(day.dayIndex + 1)}
                className="flex items-center gap-1 px-3 py-1.5 border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-300 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer rounded-xl font-medium"
                title={isTh ? 'วันถัดไป' : 'Next day'}
              >
                <span>{isTh ? 'ถัดไป' : 'Next'}</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Key Metrics Grid of the Day */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
            <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <span className="text-xs text-zinc-500 dark:text-zinc-400 block mb-1">
                {isTh ? 'ความพร้อมใช้งาน (Uptime)' : 'Availability'}
              </span>
              <span className={`text-xl font-bold ${
                day.status === 'down' ? 'text-[#EF4444]' : day.status === 'warning' ? 'text-[#F59E0B]' : 'text-[#10B981]'
              }`}>
                {day.uptimePercentage.toFixed(2)}%
              </span>
            </div>

            <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <span className="text-xs text-zinc-500 dark:text-zinc-400 block mb-1">
                {isTh ? 'เวลาขัดข้อง (Downtime)' : 'Downtime'}
              </span>
              <span className={`text-xl font-bold ${day.downtimeMinutes > 0 ? 'text-[#EF4444]' : 'text-[#18181B] dark:text-zinc-100'}`}>
                {day.downtimeMinutes > 0 ? `${day.downtimeMinutes} นาที` : '0 นาที'}
              </span>
            </div>

            <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <span className="text-xs text-zinc-500 dark:text-zinc-400 block mb-1">
                {isTh ? 'Latency เฉลี่ย' : 'Avg Latency'}
              </span>
              <span className="text-xl font-bold text-[#18181B] dark:text-zinc-100">
                {day.avgLatencyMs.toFixed(1)} ms
              </span>
            </div>

            <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <span className="text-xs text-zinc-500 dark:text-zinc-400 block mb-1">
                {isTh ? 'Packet Loss' : 'Packet Loss'}
              </span>
              <span className={`text-xl font-bold ${day.packetLossPercent > 0 ? 'text-[#F59E0B]' : 'text-[#10B981]'}`}>
                {day.packetLossPercent.toFixed(1)}%
              </span>
            </div>
          </div>

          {/* Root Cause & Daily Explanation Section */}
          <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/30 space-y-2">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-[#4D7C0F] dark:text-[#84CC16]" strokeWidth={1.75} />
              <h4 className="text-xs font-semibold text-[#18181B] dark:text-zinc-100">
                {isTh ? 'สาเหตุและคำอธิบายสถานะของวันนั้น (Root Cause & Summary)' : 'Incident Root Cause & Analysis'}
              </h4>
            </div>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed pl-6">
              {isTh ? day.summaryTh : day.summaryEn}
            </p>
          </div>

          {/* Incidents & Triggered Alerts on this specific day */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#E4E4E7] dark:border-zinc-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#18181B] dark:text-[#84CC16]" strokeWidth={1.75} />
                <h4 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {isTh ? `เหตุการณ์และแจ้งเตือนที่เกิดขึ้นในวันนั้น (${day.incidents.length} รายการ)` : `Alert Incidents on this Day (${day.incidents.length})`}
                </h4>
              </div>
              <button
                type="button"
                onClick={handleViewLogsOfThisDay}
                className="text-xs font-semibold text-[#18181B] dark:text-[#84CC16] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>{isTh ? 'เปิดดูใน Audit Logs' : 'View Audit Logs'}</span>
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>

            {day.incidents.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-[#E4E4E7] dark:border-zinc-800">
                <CheckCircle2 className="w-8 h-8 text-[#10B981] mx-auto mb-2" strokeWidth={1.75} />
                <p className="text-sm font-semibold text-[#18181B] dark:text-zinc-200">
                  {isTh ? 'ไม่มีเหตุการณ์ขัดข้องหรือแจ้งเตือนในวันดังกล่าว' : 'No alerts or incidents reported on this day'}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {isTh ? 'อุปกรณ์และสวิตช์ทุกจุดทำงานด้วยสถานะ 100% Online ปกติตลอด 24 ชั่วโมง' : 'All network switches and APs operated with 100% uptime'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {day.incidents.map((inc, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4E4E7]/70 dark:border-zinc-800 pb-2.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Clock className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                        <span className="text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">
                          {inc.time}
                        </span>
                        <SeverityBadge severity={inc.severity} size="sm" />
                        <span className="text-xs text-zinc-500">[{inc.type}]</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleInspectDevice(inc.deviceId)}
                        className="text-xs font-semibold text-[#18181B] hover:opacity-75 dark:text-[#84CC16] flex items-center gap-1 self-start sm:self-auto cursor-pointer"
                        title={isTh ? 'คลิกเพื่อดูอุปกรณ์นี้' : 'Inspect device'}
                      >
                        <Server className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>{inc.deviceName}</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>

                    <div className="space-y-1.5 pt-0.5">
                      <div className="text-sm font-semibold text-[#18181B] dark:text-zinc-100">
                        {inc.title}
                      </div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400">
                        <span className="font-semibold text-[#18181B] dark:text-zinc-300">
                          {isTh ? 'สาเหตุ: ' : 'Cause: '}
                        </span>
                        {inc.cause}
                      </div>
                      <div className="text-xs text-[#059669] dark:text-[#10B981] flex items-center gap-1.5 pt-1">
                        <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        <span>{isTh ? `การแก้ไข: ${inc.resolution}` : `Resolution: ${inc.resolution}`}</span>
                      </div>

                      {/* Deep Diagnostic Trigger */}
                      <div className="pt-2.5 border-t border-[#E4E4E7]/70 dark:border-zinc-800 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => handleOpenIncidentDiagnosis(inc)}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-[#84CC16] dark:hover:bg-[#65A30D] text-white dark:text-[#18181B] rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>{isTh ? 'ดูรายงานวิเคราะห์สาเหตุแจ้งเตือนฉบับเต็ม' : 'Inspect Full Incident Report'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section: บันทึก Audit Logs ของวันนั้น (จัดเก็บย้อนหลัง 30 วัน) */}
          <div className="space-y-3 pt-2 border-t border-[#E4E4E7] dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#10B981]" strokeWidth={1.75} />
                <h4 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {isTh ? `บันทึก Audit Logs ในวันนั้น (${dayLogs.length} รายการ)` : `Audit Logs of this Day (${dayLogs.length})`}
                </h4>
              </div>
              <span className="text-[11px] text-[#059669] dark:text-[#10B981] font-semibold bg-[#ECFDF5] dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-[#A7F3D0]/80 dark:border-emerald-800">
                {isTh ? 'เก็บบันทึกย้อนหลัง 30 วัน' : '30-Day Retention Active'}
              </span>
            </div>

            {dayLogs.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800 text-xs text-zinc-500 text-center">
                {isTh ? 'ไม่มีบันทึก Audit Logs เพิ่มเติมในวันดังกล่าว' : 'No audit records logged on this date'}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E4E4E7] dark:border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] dark:bg-zinc-800 text-zinc-500 dark:text-zinc-300 text-[11px]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">{isTh ? 'เวลา' : 'Time'}</th>
                      <th className="py-2.5 px-3 font-semibold">{isTh ? 'คำสั่ง/เหตุการณ์' : 'Action'}</th>
                      <th className="py-2.5 px-3 font-semibold">{isTh ? 'ผู้ใช้' : 'User'}</th>
                      <th className="py-2.5 px-3 font-semibold">{isTh ? 'อุปกรณ์' : 'Device'}</th>
                      <th className="py-2.5 px-3 font-semibold">{isTh ? 'ผลลัพธ์' : 'Result'}</th>
                      <th className="py-2.5 px-3 font-semibold">{isTh ? 'รายละเอียด' : 'Description'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800">
                    {dayLogs.map((lg, idx) => (
                      <tr key={idx} className="hover:bg-[#F6F7F9] dark:hover:bg-zinc-800/50">
                        <td className="py-2.5 px-3 text-zinc-500 whitespace-nowrap tabular-nums">
                          {new Date(lg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#18181B] dark:text-zinc-100">
                          {lg.actionType}
                        </td>
                        <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-300">
                          {lg.user}
                        </td>
                        <td className="py-2.5 px-3 text-zinc-700 dark:text-zinc-200">
                          {lg.deviceName || '-'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              lg.result === 'success'
                                ? 'bg-[#ECFDF5] dark:bg-emerald-950 text-[#059669] dark:text-[#10B981]'
                                : lg.result === 'failed'
                                ? 'bg-[#FEF2F2] dark:bg-rose-950 text-[#DC2626] dark:text-[#EF4444]'
                                : 'bg-[#FFFBEB] dark:bg-amber-950 text-[#D97706] dark:text-[#F59E0B]'
                            }`}
                          >
                            {lg.result.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-300 max-w-xs truncate">
                          {lg.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#E4E4E7] dark:border-zinc-800 bg-[#FAFAFA] dark:bg-zinc-800/60 flex items-center justify-between text-xs text-zinc-500 shrink-0">
          <span>
            {isTh ? 'นโยบายการจัดเก็บข้อมูล: 30 วันย้อนหลัง' : 'Retention Policy: 30 Days Active'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] font-semibold rounded-xl cursor-pointer transition-colors"
          >
            {isTh ? 'ปิดหน้าต่าง' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
