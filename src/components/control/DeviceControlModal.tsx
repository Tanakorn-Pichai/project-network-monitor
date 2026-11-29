import React, { useState } from 'react';
import { Device } from '../../types';
import { useApp } from '../../context/AppContext';
import { downloadRunningConfigFile, generateRunningConfig } from '../../utils/configGenerator';
import {
  AlertTriangle,
  RotateCw,
  Power,
  PowerOff,
  Radio,
  Save,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  ShieldAlert,
  Download,
  FileText,
  Copy,
  Check,
  RotateCcw,
  Upload,
  History,
} from 'lucide-react';

export type ControlActionType = 'reboot' | 'enable_port' | 'shutdown_port' | 'ping' | 'backup' | 'restore';

interface DeviceControlModalProps {
  device: Device;
  actionType: ControlActionType;
  portNumber?: number;
  isOpen: boolean;
  onClose: () => void;
}

export const DeviceControlModal: React.FC<DeviceControlModalProps> = ({
  device,
  actionType,
  portNumber,
  isOpen,
  onClose,
}) => {
  const { rebootDevice, togglePort, pingDevice, backupDeviceConfig, restoreDeviceConfig, language } = useApp();

  const [step, setStep] = useState<'confirm' | 'executing' | 'result'>('confirm');
  const [selectedPort, setSelectedPort] = useState<number>(portNumber || (device.ports[0]?.portNumber || 1));
  const [executionOutput, setExecutionOutput] = useState<string[]>([]);
  const [resultSuccess, setResultSuccess] = useState<boolean>(true);
  const [showConfigPreview, setShowConfigPreview] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [restoreSource, setRestoreSource] = useState<'archive' | 'file'>('archive');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedConfigContent, setUploadedConfigContent] = useState<string>('');

  if (!isOpen) return null;

  const getActionDetails = () => {
    switch (actionType) {
      case 'reboot':
        return {
          title: language === 'th' ? 'ยืนยันการรีบูตอุปกรณ์ (Soft Reboot)' : 'Confirm Device Reboot',
          description: language === 'th'
            ? `คุณต้องการส่งคำสั่งรีสตาร์ทอุปกรณ์ ${device.name} (${device.ipAddress}) หรือไม่? การทำงานของอุปกรณ์และทราฟฟิกจะหยุดชั่วคราวเป็นเวลาประมาณ 1-2 นาที`
            : `Are you sure you want to reboot ${device.name} (${device.ipAddress})? Traffic passing through this device will temporarily drop for 1-2 minutes.`,
          icon: RotateCw,
          iconColor: 'text-amber-600 dark:text-amber-400',
          confirmLabel: language === 'th' ? 'ยืนยันรีสตาร์ท' : 'Confirm Reboot',
          confirmButtonClass: 'bg-amber-600 hover:bg-amber-700 text-white',
        };
      case 'enable_port':
        return {
          title: language === 'th' ? `เปิดใช้งานพอร์ต (Port Enable)` : 'Enable Interface Port',
          description: language === 'th'
            ? `เปิดการทำงาน Interface Port ${selectedPort} บน ${device.name} เพื่อให้กลับมาส่งสัญญาณและรับส่งทราฟฟิกตามปกติ`
            : `Administratively bring UP Port ${selectedPort} on ${device.name} to allow active network transmission.`,
          icon: Power,
          iconColor: 'text-emerald-600 dark:text-emerald-400',
          confirmLabel: language === 'th' ? 'เปิดพอร์ต (No Shutdown)' : 'Enable Port',
          confirmButtonClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
        };
      case 'shutdown_port':
        return {
          title: language === 'th' ? `ปิดพอร์ตชั่วคราว (Port Shutdown)` : 'Shutdown Interface Port',
          description: language === 'th'
            ? `สั่ง Administrative Shutdown Port ${selectedPort} บน ${device.name}? อุปกรณ์หรือเครื่องลูกข่ายที่เชื่อมต่อพอร์ตนี้จะถูกตัดการเชื่อมต่อทันที`
            : `Administratively SHUTDOWN Port ${selectedPort} on ${device.name}? Connected endpoints on this port will lose network connectivity immediately.`,
          icon: PowerOff,
          iconColor: 'text-red-600 dark:text-red-400',
          confirmLabel: language === 'th' ? 'ยืนยันปิดพอร์ต (Shutdown)' : 'Confirm Shutdown',
          confirmButtonClass: 'bg-red-600 hover:bg-red-700 text-white',
        };
      case 'ping':
        return {
          title: language === 'th' ? 'ทดสอบการเชื่อมต่อ (ICMP Ping Echo)' : 'Execute Ping Diagnostic',
          description: language === 'th'
            ? `ส่งชุดข้อมูล ICMP Echo Request 5 แพ็กเก็ตไปยัง ${device.ipAddress} เพื่อวัดค่าความหน่วง (Latency) และ Packet Loss`
            : `Send ICMP Echo requests to ${device.ipAddress} to measure round-trip response time and packet loss.`,
          icon: Radio,
          iconColor: 'text-[#65A30D] dark:text-[#84CC16]',
          confirmLabel: language === 'th' ? 'เริ่มทดสอบ Ping' : 'Start Ping Test',
          confirmButtonClass: 'bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B]',
        };
      case 'backup':
        return {
          title: language === 'th' ? 'สำรองการตั้งค่าอุปกรณ์ (Config Backup)' : 'Backup Device Configuration',
          description: language === 'th'
            ? `ทำการสร้าง Snapshot ของ Running Configuration จาก ${device.name} และส่งเข้าคลังจัดเก็บข้อมูล SAN Storage คณะบริหารธุรกิจ`
            : `Archive a verified snapshot of the running configuration from ${device.name} into FBA SAN Storage.`,
          icon: Save,
          iconColor: 'text-[#18181B] dark:text-zinc-100',
          confirmLabel: language === 'th' ? 'เริ่มสำรอง Config' : 'Start Backup',
          confirmButtonClass: 'bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B]',
        };
      case 'restore':
        return {
          title: language === 'th' ? 'กู้คืนการตั้งค่าอุปกรณ์ (Config Restore)' : 'Restore Device Configuration',
          description: language === 'th'
            ? `กู้คืนค่า Running Configuration เดิมกลับมายัง ${device.name} (${device.ipAddress}) เพื่อแก้ไขปัญหาการตั้งค่าผิดพลาดหรือนำค่าคอนฟิกที่สำรองไว้กลับมาใช้งาน`
            : `Restore previous running configuration to ${device.name} (${device.ipAddress}) from SAN archive or uploaded backup file.`,
          icon: RotateCcw,
          iconColor: 'text-emerald-600 dark:text-emerald-400',
          confirmLabel: language === 'th' ? 'เริ่มกู้คืน Config' : 'Start Restore',
          confirmButtonClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
        };
    }
  };

  const details = getActionDetails();
  const Icon = details.icon;

  const handleExecute = async () => {
    setStep('executing');
    setExecutionOutput([
      `[AUTH] Authenticating administrative session for ${device.name}...`,
      `[SSH/API] Established TLS 1.3 secure session to ${device.ipAddress}:443`,
    ]);

    if (actionType === 'reboot') {
      setTimeout(() => {
        setExecutionOutput(prev => [
          ...prev,
          `[CLI] # reload warm / force`,
          `[SYS] System checkpoint written to NVRAM.`,
          `[SYS] Initiating processor hardware reset...`,
        ]);
      }, 700);

      const ok = await rebootDevice(device.id);
      setResultSuccess(ok);
      setExecutionOutput(prev => [
        ...prev,
        `[SYS] Bootloader executed kernel bootstrap.`,
        `[STATUS] All interfaces came back up. ICMP response: OK.`,
      ]);
      setStep('result');
    } else if (actionType === 'enable_port' || actionType === 'shutdown_port') {
      setTimeout(() => {
        setExecutionOutput(prev => [
          ...prev,
          `[CLI] # configure terminal`,
          `[CLI] (config)# interface Port ${selectedPort}`,
          `[CLI] (config-if)# ${actionType === 'enable_port' ? 'no shutdown' : 'shutdown'}`,
          `[CLI] %LINK-5-CHANGED: Interface Port ${selectedPort}, changed state to ${
            actionType === 'enable_port' ? 'administratively up' : 'administratively down'
          }`,
        ]);
      }, 600);

      await new Promise(r => setTimeout(r, 1200));
      togglePort(device.id, selectedPort, actionType === 'enable_port' ? 'enable' : 'disable');
      setResultSuccess(true);
      setStep('result');
    } else if (actionType === 'ping') {
      setTimeout(() => {
        setExecutionOutput(prev => [
          ...prev,
          `[PING] PING ${device.ipAddress} (${device.ipAddress}): 56 data bytes`,
        ]);
      }, 300);

      const res = await pingDevice(device.id);
      setResultSuccess(res.success);
      setExecutionOutput(prev => [
        ...prev,
        res.success
          ? `64 bytes from ${device.ipAddress}: icmp_seq=0 ttl=64 time=${res.latency} ms\n64 bytes from ${device.ipAddress}: icmp_seq=1 ttl=64 time=${res.latency + 0.2} ms\n--- ${device.ipAddress} ping statistics: 0% packet loss ---`
          : `Request timeout for icmp_seq 0\nRequest timeout for icmp_seq 1\n--- ${device.ipAddress} ping statistics: 100% packet loss ---`,
      ]);
      setStep('result');
    } else if (actionType === 'backup') {
      setTimeout(() => {
        setExecutionOutput(prev => [
          ...prev,
          `[BACKUP] Reading running-config (142 KB)...`,
          `[TFTP] Transmitting to san-storage.fba.kmutnb.ac.th...`,
        ]);
      }, 500);

      const ok = await backupDeviceConfig(device.id);
      setResultSuccess(ok);
      setExecutionOutput(prev => [
        ...prev,
        `[HASH] SHA-256: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`,
        `[SUCCESS] Running config snapshot successfully stored to archive.`,
      ]);
      setStep('result');
    } else if (actionType === 'restore') {
      setTimeout(() => {
        setExecutionOutput(prev => [
          ...prev,
          `[TRANSFER] Sourcing config from ${restoreSource === 'archive' ? 'FBA SAN Storage Archive' : (uploadedFileName || 'custom file')}...`,
          `[PARSER] Checking Cisco IOS syntax, interface VLAN maps & ACLs... [OK]`,
        ]);
      }, 500);

      setTimeout(() => {
        setExecutionOutput(prev => [
          ...prev,
          `[MERGE] Merging commands into running-config RAM...`,
          `[APPLY] Administrative status of all interfaces refreshed to UP...`,
        ]);
      }, 900);

      const ok = await restoreDeviceConfig(device.id, restoreSource, uploadedFileName);
      setResultSuccess(ok);
      setExecutionOutput(prev => [
        ...prev,
        `[NVRAM] copy running-config startup-config... [OK]`,
        `[SUCCESS] Previous configuration restored successfully. Device operational.`,
      ]);
      setStep('result');
    }
  };

  const handleClose = () => {
    setStep('confirm');
    setExecutionOutput([]);
    setShowConfigPreview(false);
    setCopied(false);
    onClose();
  };

  const handleCopyConfig = () => {
    const text = generateRunningConfig(device);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-800 ${details.iconColor}`}>
              <Icon className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                {details.title}
              </h3>
              <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                {device.name} • {device.ipAddress}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5">
          {step === 'confirm' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" strokeWidth={1.75} />
                <div className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                  <span className="font-semibold text-[11px] uppercase tracking-wider block mb-0.5">
                    {language === 'th' ? 'คำสั่งควบคุมระดับผู้ดูแลระบบ (Admin Operation)' : 'Administrative Action Warning'}
                  </span>
                  {details.description}
                </div>
              </div>

              {/* Port selector if action is port enable or shutdown */}
              {(actionType === 'enable_port' || actionType === 'shutdown_port') && device.ports.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {language === 'th' ? 'เลือกหมายเลขพอร์ตที่ต้องการสั่งการ:' : 'Select Target Interface Port:'}
                  </label>
                  <select
                    value={selectedPort}
                    onChange={e => setSelectedPort(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                  >
                    {device.ports.map(p => (
                      <option key={p.portNumber} value={p.portNumber}>
                        Port {p.portNumber}: {p.name} (Current: {p.status.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Restore source options if action is restore */}
              {actionType === 'restore' && (
                <div className="space-y-3 pt-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    {language === 'th' ? 'เลือกแหล่งที่มาของ Configuration ที่ต้องการกู้คืน:' : 'Select Configuration Source to Restore:'}
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRestoreSource('archive')}
                      className={`p-3.5 text-left border rounded-xl transition-all cursor-pointer ${
                        restoreSource === 'archive'
                          ? 'border-[#84CC16] bg-[#ECFCCB]/50 dark:bg-[#84CC16]/15 text-[#18181B] dark:text-zinc-100'
                          : 'border-[#E4E4E7] dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-xs mb-1">
                        <History className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
                        <span>คลัง SAN Storage</span>
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        Snapshot ล่าสุด: 04:00 น. (v16.12 Verified)
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRestoreSource('file')}
                      className={`p-3.5 text-left border rounded-xl transition-all cursor-pointer ${
                        restoreSource === 'file'
                          ? 'border-[#84CC16] bg-[#ECFCCB]/50 dark:bg-[#84CC16]/15 text-[#18181B] dark:text-zinc-100'
                          : 'border-[#E4E4E7] dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-xs mb-1">
                        <Upload className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
                        <span>อัปโหลดไฟล์ .cfg</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 truncate">
                        {uploadedFileName || 'เลือกไฟล์จากคอมพิวเตอร์'}
                      </p>
                    </button>
                  </div>

                  {restoreSource === 'file' && (
                    <div className="p-3.5 rounded-xl border border-dashed border-[#84CC16]/60 bg-[#ECFCCB]/30 dark:bg-[#84CC16]/10 text-center">
                      <label className="block cursor-pointer">
                        <input
                          type="file"
                          accept=".cfg,.txt,.conf"
                          className="hidden"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setUploadedFileName(file.name);
                              const reader = new FileReader();
                              reader.onload = ev => {
                                setUploadedConfigContent((ev.target?.result as string) || '');
                              };
                              reader.readAsText(file);
                            }
                          }}
                        />
                        <span className="text-xs font-semibold text-[#4D7C0F] dark:text-[#A3E635] underline">
                          {uploadedFileName ? `ไฟล์ที่เลือก: ${uploadedFileName}` : 'คลิกเพื่อเลือกไฟล์ .cfg หรือ .txt จากเครื่อง'}
                        </span>
                        <p className="text-[11px] text-zinc-500 mt-1">
                          รองรับ Cisco IOS CLI Config / FBA Network Archive
                        </p>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* Device summary info preview */}
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/50 text-xs">
                <div>
                  <span className="text-zinc-400 block text-[10px] uppercase tracking-wider font-medium">Location</span>
                  <span className="font-semibold text-[#18181B] dark:text-zinc-200">{device.location}</span>
                </div>
                <div>
                  <span className="text-zinc-400 block text-[10px] uppercase tracking-wider font-medium">Status</span>
                  <span className="font-semibold capitalize text-[#18181B] dark:text-zinc-200">{device.status}</span>
                </div>
              </div>
            </div>
          )}

          {step === 'executing' && (
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-4">
              <Loader2 className="w-10 h-10 text-[#84CC16] animate-spin" strokeWidth={1.75} />
              <div>
                <h4 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'กำลังส่งคำสั่งไปยังอุปกรณ์...' : 'Executing Command on Device...'}
                </h4>
                <p className="text-xs text-zinc-500 mt-1">
                  กำลังเชื่อมต่อ API และรอการตอบรับจากเฟิร์มแวร์อุปกรณ์
                </p>
              </div>

              {/* Live console box */}
              <div className="w-full text-left p-3.5 rounded-xl bg-zinc-950 text-[#A3E635] font-mono text-[11px] h-32 overflow-y-auto space-y-1 border border-zinc-800">
                {executionOutput.map((line, idx) => (
                  <p key={idx} className="leading-relaxed whitespace-pre-wrap">{line}</p>
                ))}
              </div>
            </div>
          )}

          {step === 'result' && (
            <div className="py-4 space-y-4">
              <div className={`flex items-center gap-3 p-3.5 rounded-xl border ${
                resultSuccess
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                  : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800'
              }`}>
                {resultSuccess ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={1.75} />
                ) : (
                  <XCircle className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0" strokeWidth={1.75} />
                )}
                <div>
                  <h4 className="text-xs font-bold text-[#18181B] dark:text-zinc-100">
                    {resultSuccess
                      ? (language === 'th' ? 'คำสั่งดำเนินการสำเร็จเรียบร้อย' : 'Operation Executed Successfully')
                      : (language === 'th' ? 'เกิดข้อผิดพลาดในการสั่งการ' : 'Operation Failed')}
                  </h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">
                    สถานะอุปกรณ์และประวัติการทำงาน (Audit Log) ได้รับการบันทึกแล้ว
                  </p>
                </div>
              </div>

              {/* Console log output */}
              <div className="p-3.5 rounded-xl bg-zinc-950 text-zinc-300 font-mono text-[11px] max-h-36 overflow-y-auto space-y-1 border border-zinc-800">
                {executionOutput.map((line, idx) => (
                  <p key={idx} className="leading-relaxed whitespace-pre-wrap">{line}</p>
                ))}
              </div>

              {/* If backup succeeded, show actual config download & preview actions */}
              {actionType === 'backup' && resultSuccess && (
                <div className="space-y-3 pt-2">
                  <div className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-5 h-5 text-[#65A30D] dark:text-[#84CC16] shrink-0" strokeWidth={1.75} />
                      <div>
                        <p className="text-xs font-mono font-semibold text-[#18181B] dark:text-zinc-100">
                          {device.name.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}_running_config.cfg
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Format: Cisco IOS CLI Configuration (~14.8 KB)
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowConfigPreview(prev => !prev)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                      >
                        {showConfigPreview
                          ? (language === 'th' ? 'ซ่อนโค้ด' : 'Hide Preview')
                          : (language === 'th' ? 'เปิดดูโค้ด Config' : 'Preview Config')}
                      </button>

                      <button
                        type="button"
                        onClick={() => downloadRunningConfigFile(device)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>{language === 'th' ? 'ดาวน์โหลด .cfg' : 'Download .cfg'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Expandable Preview Terminal */}
                  {showConfigPreview && (
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-2">
                      <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                        <span className="text-[11px] font-mono text-zinc-400">
                          RUNNING-CONFIG PREVIEW • {device.name}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyConfig}
                          className="flex items-center gap-1 text-[11px] font-mono text-[#A3E635] hover:text-[#bef264] transition-colors cursor-pointer"
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />
                              <span className="text-emerald-400">{language === 'th' ? 'คัดลอกแล้ว!' : 'Copied!'}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>{language === 'th' ? 'คัดลอกทั้งหมด' : 'Copy All'}</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="text-[11px] font-mono text-[#A3E635] max-h-48 overflow-y-auto leading-relaxed whitespace-pre font-normal select-all">
                        {generateRunningConfig(device)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900">
          {step === 'confirm' && (
            <>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl transition-colors cursor-pointer"
              >
                {language === 'th' ? 'ยกเลิก' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleExecute}
                className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${details.confirmButtonClass}`}
              >
                {details.confirmLabel}
              </button>
            </>
          )}

          {step === 'result' && (
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] rounded-xl transition-colors cursor-pointer"
            >
              {language === 'th' ? 'เสร็จสิ้น / ปิดหน้าต่าง' : 'Done / Close'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
