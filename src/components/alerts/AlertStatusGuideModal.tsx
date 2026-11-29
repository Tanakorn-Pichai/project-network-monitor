import React, { useState } from 'react';
import {
  X,
  Info,
  AlertTriangle,
  AlertOctagon,
  Flame,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ExternalLink,
  Smartphone,
  Eye,
  Activity,
  Layers,
  HelpCircle,
} from 'lucide-react';
import { SeverityBadge } from '../common/SeverityBadge';
import { useApp } from '../../context/AppContext';

interface AlertStatusGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AlertStatusGuideModal: React.FC<AlertStatusGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { language } = useApp();
  const [activeTab, setActiveTab] = useState<'severity' | 'status' | 'how_to_use'>('severity');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 flex flex-col rounded-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 flex items-center justify-between bg-white dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#18181B] dark:bg-[#84CC16] text-white dark:text-[#18181B] flex items-center justify-center shrink-0">
              <Info className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#18181B] dark:text-zinc-100 flex items-center gap-2 tracking-tight">
                <span>{language === 'th' ? 'คู่มือสถานะและความหมายของการแจ้งเตือน' : 'Alert & Status Explanatory Guide'}</span>
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {language === 'th'
                  ? 'คำอธิบายระดับความรุนแรง สถานะเหตุการณ์ และวิธีดูเพื่อรับมือปัญหาเครือข่าย FBA NOC'
                  : 'FBA NOC Incident Severities, Lifecycle States, and Operational Actions'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 transition-colors cursor-pointer rounded-xl"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 px-5 pt-2 gap-2 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('severity')}
            className={`pb-2.5 px-3 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'severity'
                ? 'border-[#18181B] dark:border-[#84CC16] text-[#18181B] dark:text-[#84CC16]'
                : 'border-transparent text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-300'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{language === 'th' ? '1. ระดับความรุนแรง (Severity)' : '1. Severity Levels'}</span>
          </button>
          <button
            onClick={() => setActiveTab('status')}
            className={`pb-2.5 px-3 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'status'
                ? 'border-[#18181B] dark:border-[#84CC16] text-[#18181B] dark:text-[#84CC16]'
                : 'border-transparent text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-300'
            }`}
          >
            <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{language === 'th' ? '2. สถานะเหตุการณ์ (Status)' : '2. Incident Statuses'}</span>
          </button>
          <button
            onClick={() => setActiveTab('how_to_use')}
            className={`pb-2.5 px-3 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'how_to_use'
                ? 'border-[#18181B] dark:border-[#84CC16] text-[#18181B] dark:text-[#84CC16]'
                : 'border-transparent text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-300'
            }`}
          >
            <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{language === 'th' ? '3. วิธีดูและแก้ไขปัญหา' : '3. How to Read & Action'}</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs">
          {/* TAB 1: SEVERITY LEVELS */}
          {activeTab === 'severity' && (
            <div className="space-y-3">
              <p className="text-zinc-600 dark:text-zinc-300 mb-2">
                {language === 'th'
                  ? 'ระบบจัดแบ่งระดับความสำคัญของการแจ้งเตือนอย่างชัดเจนเป็น 3 กลุ่มหลัก (Critical, Warning และ Recovery Alert) เพื่อให้ผู้ดูแลตอบสนองต่อเหตุขัดข้องได้อย่างแม่นยำ:'
                  : 'Alerts are categorized into Critical, Warning, and Recovery states for clear incident response:'}
              </p>

              {/* 1. CRITICAL */}
              <div className="p-4 rounded-xl bg-[#FEF2F2]/70 dark:bg-red-950/20 border border-red-200/80 dark:border-red-900/50 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <SeverityBadge severity="critical" />
                    <span className="font-semibold text-[#18181B] dark:text-zinc-100">
                      {language === 'th' ? 'ระดับวิกฤต (Critical — อุปกรณ์หยุดตอบสนอง / Down)' : 'Critical (Device Down / Outage)'}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-[#DC2626] dark:text-red-300 bg-white dark:bg-red-950/60 border border-red-200 dark:border-red-900/60 px-2.5 py-0.5 rounded-full">
                    {language === 'th' ? 'ส่งเสียงเตือน + Telegram & Email ด่วน' : 'Audio Siren + Instant Telegram & Email'}
                  </span>
                </div>
                <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  <strong className="text-[#18181B] dark:text-zinc-100">{language === 'th' ? 'ความหมาย:' : 'Meaning:'}</strong>{' '}
                  {language === 'th'
                    ? 'เหตุการณ์ที่ส่งผลกระทบโดยตรง เช่น Router, Switch หรือ Access Point หยุดตอบสนอง (Status: DOWN / Packet Loss 100%) หรือค่า Latency สูงเกินเกณฑ์วิกฤต'
                    : 'Direct service-impacting failure such as an unreachable device (DOWN / 100% packet loss) or critical latency threshold violation.'}
                </p>
                <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  <strong className="text-[#18181B] dark:text-zinc-100">{language === 'th' ? 'ผลกระทบ:' : 'Impact:'}</strong>{' '}
                  {language === 'th'
                    ? 'ผู้ใช้งานในพื้นที่ขาดการเชื่อมต่อเครือข่ายทันที และอาจทำให้อุปกรณ์เลเยอร์ล่างดับตามแบบ Cascading'
                    : 'Immediate loss of network connectivity for affected rooms or downstream switches and APs.'}
                </p>
              </div>

              {/* 2. WARNING */}
              <div className="p-4 rounded-xl bg-[#FFFBEB]/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <SeverityBadge severity="warning" />
                    <span className="font-semibold text-[#18181B] dark:text-zinc-100">
                      {language === 'th' ? 'ระดับเตือนภัย (Warning — เฝ้าระวัง)' : 'Warning (Threshold Watch)'}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-[#D97706] dark:text-amber-300 bg-white dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900/60 px-2.5 py-0.5 rounded-full">
                    {language === 'th' ? 'แจ้งเตือนบนระบบ + Telegram' : 'Dashboard + Telegram Alert'}
                  </span>
                </div>
                <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  <strong className="text-[#18181B] dark:text-zinc-100">{language === 'th' ? 'ความหมาย:' : 'Meaning:'}</strong>{' '}
                  {language === 'th'
                    ? 'เหตุการณ์ที่ควรเฝ้าระวัง เช่น ค่า Latency ช้ากว่าเกณฑ์ Warning, ปริมาณผู้ใช้ต่อ Access Point หนาแน่น, CPU/ความร้อนสูง หรือมีการปิดพอร์ตชั่วคราว'
                    : 'Condition requiring preventive attention such as elevated latency, high AP client load, elevated CPU/thermal load, or port changes.'}
                </p>
              </div>

              {/* 3. RECOVERY */}
              <div className="p-4 rounded-xl bg-[#ECFDF5]/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <SeverityBadge severity="recovery" />
                    <span className="font-semibold text-[#18181B] dark:text-zinc-100">
                      {language === 'th' ? 'แจ้งเตือนการกู้คืน (Recovery Alert — กลับมาเชื่อมต่อปกติ)' : 'Recovery Alert (Restored Online)'}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-[#059669] dark:text-emerald-300 bg-white dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900/60 px-2.5 py-0.5 rounded-full">
                    {language === 'th' ? 'บันทึกอัตโนมัติเมื่อสถานะกลับมา Up' : 'Auto-logged on Up Recovery'}
                  </span>
                </div>
                <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  <strong className="text-[#18181B] dark:text-zinc-100">{language === 'th' ? 'ความหมาย:' : 'Meaning:'}</strong>{' '}
                  {language === 'th'
                    ? 'อุปกรณ์ที่เคยล่ม (Down) กลับมาตอบสนองต่อ ICMP Ping และทำงานได้ตามปกติ (Status: UP) พร้อมแจ้งเตือนยืนยันการกู้คืนให้ผู้ดูแลทราบ'
                    : 'A previously offline device has resumed responding normally (Status: UP) and network connectivity is restored.'}
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: INCIDENT STATUS */}
          {activeTab === 'status' && (
            <div className="space-y-4">
              <p className="text-zinc-600 dark:text-zinc-300 mb-2">
                {language === 'th'
                  ? 'สถานะของรายการแจ้งเตือนแต่ละแถวบ่งบอกว่าปัญหานั้นได้รับการตรวจสอบหรือดำเนินการแล้วหรือยัง:'
                  : 'Incident statuses track whether issues have been noticed and resolved by the NOC team:'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Status: UNREAD */}
                <div className="p-4 rounded-xl border border-red-200/80 dark:border-red-900/60 bg-[#FEF2F2]/50 dark:bg-red-950/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#DC2626] dark:text-red-400 flex items-center gap-2">
                      <AlertOctagon className="w-4 h-4 text-[#EF4444]" strokeWidth={1.75} />
                      {language === 'th' ? 'ยังไม่ได้อ่าน (Unread / Active)' : 'Unread / Active Incident'}
                    </span>
                    <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EF4444] text-white">
                      NEW
                    </span>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {language === 'th'
                      ? 'เหตุการณ์เพิ่งเกิดขึ้น ยังไม่มีผู้ดูแลคลิกเข้าไปตรวจสอบ หรือยังไม่ได้กดยืนยันรับทราบ'
                      : 'Recently generated incident requiring immediate attention and inspection.'}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {language === 'th' ? 'คลิกที่การ์ดเพื่อเปิดดูรายละเอียดหรือกดปุ่ม "อุปกรณ์"' : 'Click card or "Device" to inspect.'}
                  </p>
                </div>

                {/* Status: READ */}
                <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#18181B] dark:text-zinc-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981]" strokeWidth={1.75} />
                      {language === 'th' ? 'รับทราบแล้ว (Read / Acknowledged)' : 'Read / Acknowledged'}
                    </span>
                    <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200">
                      ACK
                    </span>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {language === 'th'
                      ? 'เจ้าหน้าที่ NOC ได้เปิดอ่านข้อมูลแล้ว อยู่ระหว่างการมอนิเตอร์หรือแก้ไขหน้างาน'
                      : 'Engineer has acknowledged this alert and is monitoring or dispatching fixes.'}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {language === 'th' ? 'กดปุ่ม "อ่านแล้วทั้งหมด" ที่มุมขวาบนเพื่อล้างการแจ้งเตือนค้างได้ทันที' : 'Use "Mark All as Read" to batch acknowledge.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: HOW TO READ & ACTION */}
          {activeTab === 'how_to_use' && (
            <div className="space-y-4">
              <p className="text-zinc-600 dark:text-zinc-300 mb-2">
                {language === 'th'
                  ? 'แนวทางการอ่านการ์ดแจ้งเตือนและขั้นตอนการรับมือเมื่อเกิดเหตุขัดข้อง:'
                  : 'Best practices for reading alert cards and incident response procedures:'}
              </p>

              <div className="space-y-3">
                <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9]/70 dark:bg-zinc-800/40 space-y-1">
                  <div className="font-semibold text-[#18181B] dark:text-zinc-100 flex items-center gap-2.5">
                    <span className="w-6 h-6 bg-[#18181B] dark:bg-[#84CC16] text-white dark:text-[#18181B] rounded-full flex items-center justify-center tabular-nums text-xs font-bold">1</span>
                    <span>{language === 'th' ? 'อ่านข้อมูลระบุตัวตนอุปกรณ์' : 'Identify Device & IP'}</span>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-400 pl-8 leading-relaxed">
                    {language === 'th'
                      ? 'ดูชื่ออุปกรณ์ เช่น Core-Switch-01, IP Address เช่น 192.168.1.2 และสถานที่ติดตั้ง (เช่น อาคาร A ชั้น 1 ห้องเซิร์ฟเวอร์หลัก) เพื่อทราบจุดเกิดเหตุได้ทันที'
                      : 'Inspect device name, IP address, and building floor location to locate physical hardware.'}
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9]/70 dark:bg-zinc-800/40 space-y-1">
                  <div className="font-semibold text-[#18181B] dark:text-zinc-100 flex items-center gap-2.5">
                    <span className="w-6 h-6 bg-[#18181B] dark:bg-[#84CC16] text-white dark:text-[#18181B] rounded-full flex items-center justify-center tabular-nums text-xs font-bold">2</span>
                    <span>{language === 'th' ? 'คลิกปุ่ม "อุปกรณ์" เพื่อเปิด Web Console แก้ปัญหา' : 'Click "Device" to open Controls'}</span>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-400 pl-8 leading-relaxed">
                    {language === 'th'
                      ? 'ระบบจะพาคุณไปยังหน้าต่างควบคุมอุปกรณ์โดยตรง สามารถทดสอบ Ping, สำรอง/กู้คืน Config หรือสั่ง Administrative Shutdown พอร์ตที่มีปัญหาได้ทันที'
                      : 'Directly access device telemetry graphs, run ICMP pings, backup/restore config, or toggle switch interfaces.'}
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9]/70 dark:bg-zinc-800/40 space-y-1">
                  <div className="font-semibold text-[#18181B] dark:text-zinc-100 flex items-center gap-2.5">
                    <span className="w-6 h-6 bg-[#18181B] dark:bg-[#84CC16] text-white dark:text-[#18181B] rounded-full flex items-center justify-center tabular-nums text-xs font-bold">3</span>
                    <span>{language === 'th' ? 'การแจ้งเตือนทาง Telegram Bot และเสียงเตือนอัตโนมัติ' : 'Telegram Alerts & Audio Siren Dispatch'}</span>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-400 pl-8 leading-relaxed">
                    {language === 'th'
                      ? 'สามารถกดปุ่ม "ดูวิธีรับแจ้งเตือน Telegram" ด้านบน เพื่อผูก Telegram Chat ID สำหรับรับข้อความแจ้งเตือนเมื่อเกิดเหตุฉุกเฉินได้ตลอด 24 ชั่วโมง'
                      : 'Connect your Telegram Chat ID via the banner above to receive critical instant push notifications 24/7.'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-4 border-t border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900/80 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer rounded-xl"
          >
            {language === 'th' ? 'เข้าใจแล้ว / ปิดหน้าต่าง' : 'Got it / Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
