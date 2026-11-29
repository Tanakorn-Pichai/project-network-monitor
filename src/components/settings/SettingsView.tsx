import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Settings,
  Bell,
  Mail,
  Volume2,
  VolumeX,
  Play,
  Save,
  CheckCircle2,
  ShieldCheck,
  Send,
  HelpCircle,
  Activity,
  FlaskConical,
  RotateCcw,
  AlertOctagon,
  Wifi,
  PowerOff,
  Lock,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { UserSettings } from '../../types';
import { TelegramAlertGuideModal } from '../common/TelegramAlertGuideModal';
import { getDownstreamDeviceIds } from '../../utils/networkTopology';

export const SettingsView: React.FC = () => {
  const {
    isDarkMode,
    setTheme,
    language,
    toggleLanguage,
    settings,
    updateSettings,
    alertSoundEnabled,
    toggleAlertSound,
    testAlertSound,
    showToast,
    currentUser,
    isAdmin,
    setCurrentView,
    getUserSettings,
    updateUserSettings,
    devices,
    simulateDeviceOutage,
    triggerTestMatrixEvent,
  } = useApp();

  const userId = currentUser?.id || 'USR-SUPERADMIN';

  // Per-User Settings State
  const [telegramNotifyEnabled, setTelegramNotifyEnabled] = useState<boolean>(true);
  const [telegramChatId, setTelegramChatId] = useState<string>('');
  const [emailNotifyEnabled, setEmailNotifyEnabled] = useState<boolean>(true);
  const [emailAddress, setEmailAddress] = useState<string>('');

  // Event Subscriptions
  const [notifyDeviceDown, setNotifyDeviceDown] = useState<boolean>(true);
  const [notifyLatencyCritical, setNotifyLatencyCritical] = useState<boolean>(true);
  const [notifyApOverload, setNotifyApOverload] = useState<boolean>(true);
  const [notifyUserLogin, setNotifyUserLogin] = useState<boolean>(false);

  // Sound & Thresholds
  const [soundEnabled, setSoundEnabled] = useState<boolean>(alertSoundEnabled);
  const [latencyWarningThreshold, setLatencyWarningThreshold] = useState<number>(
    settings.latencyThresholds?.warning ?? 45
  );
  const [latencyCriticalThreshold, setLatencyCriticalThreshold] = useState<number>(
    settings.latencyThresholds?.critical ?? 120
  );
  const [packetLossThreshold, setPacketLossThreshold] = useState<number>(
    settings.packetLossThreshold ?? 5
  );
  const [apClientThreshold, setApClientThreshold] = useState<number>(
    settings.apClientThreshold ?? 35
  );

  // Display & System
  const [currentTheme, setCurrentTheme] = useState<'light' | 'dark'>(isDarkMode ? 'dark' : 'light');
  const [currentLang, setCurrentLang] = useState<'th' | 'en'>(language);
  const [pollingInterval, setPollingInterval] = useState<number>(settings.pollingIntervalSeconds || 15);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(settings.autoRefresh ?? true);

  // Modal & Test state
  const [isTelegramGuideOpen, setIsTelegramGuideOpen] = useState<boolean>(false);
  const [isTestingTelegram, setIsTestingTelegram] = useState<boolean>(false);
  const [isTestingEmail, setIsTestingEmail] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Simulation State
  const [simTargetDeviceId, setSimTargetDeviceId] = useState<string>(devices[0]?.id || '');
  const [isSimulatingDevice, setIsSimulatingDevice] = useState<boolean>(false);
  const [isTriggeringTest, setIsTriggeringTest] = useState<string | null>(null);

  // Load user settings on mount
  useEffect(() => {
    const userPref = getUserSettings(userId);
    setTelegramNotifyEnabled(userPref.telegramNotifyEnabled ?? true);
    setTelegramChatId(userPref.personalTelegramChatId || currentUser?.telegramChatId || '');
    setEmailNotifyEnabled(userPref.emailNotifyEnabled ?? true);
    setEmailAddress(userPref.personalEmail || currentUser?.email || 's6706022511022@email.kmutnb.ac.th');

    if (userPref.notificationTriggers) {
      setNotifyDeviceDown(userPref.notificationTriggers.onDeviceDown ?? true);
      setNotifyLatencyCritical(userPref.notificationTriggers.onLatencyCritical ?? true);
      setNotifyApOverload(userPref.notificationTriggers.onApOverload ?? true);
      setNotifyUserLogin(userPref.notificationTriggers.onUserLogin ?? false);
    }

    setSoundEnabled(userPref.alertSoundEnabled ?? alertSoundEnabled);
    if (userPref.latencyThresholds?.warning) {
      setLatencyWarningThreshold(userPref.latencyThresholds.warning);
    } else if (settings.latencyThresholds?.warning) {
      setLatencyWarningThreshold(settings.latencyThresholds.warning);
    }
    if (userPref.latencyThresholds?.critical) {
      setLatencyCriticalThreshold(userPref.latencyThresholds.critical);
    } else if (settings.latencyThresholds?.critical) {
      setLatencyCriticalThreshold(settings.latencyThresholds.critical);
    }
    if (userPref.packetLossThreshold) {
      setPacketLossThreshold(userPref.packetLossThreshold);
    }
    if (userPref.apClientThreshold) {
      setApClientThreshold(userPref.apClientThreshold);
    }

    setPollingInterval(userPref.pollingIntervalSeconds || settings.pollingIntervalSeconds || 15);
    setAutoRefresh(userPref.autoRefresh ?? settings.autoRefresh ?? true);
  }, [userId, currentUser]);

  // Handle Save All Settings
  const handleSaveAll = async () => {
    const safePolling = Math.max(5, Math.min(300, Number(pollingInterval) || 15));
    const safeWarning = Math.max(5, Number(latencyWarningThreshold) || 45);
    const safeCritical = Math.max(safeWarning + 5, Number(latencyCriticalThreshold) || 120);

    if (latencyWarningThreshold >= latencyCriticalThreshold) {
      setLatencyCriticalThreshold(safeCritical);
      showToast(
        language === 'th' ? 'ปรับค่าเกณฑ์อัตโนมัติ' : 'Threshold Adjusted',
        language === 'th'
          ? `ค่า Critical Latency ต้องมากกว่า Warning จึงปรับเป็น ${safeCritical} ms อัตโนมัติ`
          : `Critical latency must exceed warning threshold; adjusted to ${safeCritical} ms`,
        'warning'
      );
    }

    setPollingInterval(safePolling);
    setLatencyWarningThreshold(safeWarning);
    setIsSaving(true);

    const payload: Partial<UserSettings> = {
      theme: currentTheme,
      language: currentLang,
      alertSoundEnabled: soundEnabled,
      pollingIntervalSeconds: safePolling,
      autoRefresh,
      telegramNotifyEnabled,
      personalTelegramChatId: telegramChatId.trim(),
      emailNotifyEnabled,
      personalEmail: emailAddress.trim(),
      notificationTriggers: {
        onDeviceDown: notifyDeviceDown,
        onLatencyCritical: notifyLatencyCritical,
        onApOverload: notifyApOverload,
        onUserLogin: notifyUserLogin,
      },
      latencyThresholds: {
        warning: safeWarning,
        critical: safeCritical,
      },
      packetLossThreshold,
      apClientThreshold,
    };

    // Save to user settings
    await updateUserSettings(userId, payload);

    // Apply immediate UI state
    setTheme(currentTheme);
    if (currentLang !== language) {
      toggleLanguage();
    }
    if (soundEnabled !== alertSoundEnabled) {
      toggleAlertSound();
    }

    // Update global system settings (Polling Interval, Latency Thresholds, Channels)
    updateSettings({
      pollingIntervalSeconds: safePolling,
      autoRefresh,
      latencyThresholds: {
        warning: safeWarning,
        critical: safeCritical,
      },
      packetLossThreshold,
      apClientThreshold,
      telegramNotifyEnabled,
      emailNotifyEnabled,
      notificationTriggers: {
        ...settings.notificationTriggers,
        onDeviceDown: notifyDeviceDown,
        onLatencyCritical: notifyLatencyCritical,
        onApOverload: notifyApOverload,
        onUserLogin: notifyUserLogin,
      },
    });

    setIsSaving(false);

    showToast(
      language === 'th' ? 'บันทึกการตั้งค่าระบบสำเร็จ' : 'System Settings Saved',
      language === 'th'
        ? `รอบตรวจเช็กทุก ${safePolling} วินาที • Latency Warning ≥ ${safeWarning} ms / Critical ≥ ${safeCritical} ms`
        : `Polling every ${safePolling}s • Latency Warning ≥ ${safeWarning} ms / Critical ≥ ${safeCritical} ms`,
      'success'
    );
  };

  // Test Personal Telegram
  const handleTestTelegram = async () => {
    setIsTestingTelegram(true);
    const target = telegramChatId.trim();

    try {
      const res = await fetch('/api/notifications/test-telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetChatId: target || undefined,
          message: `🧪 [KMUTNB FBA NOC] การทดสอบแจ้งเตือน Telegram สำเร็จ เวลา ${new Date().toLocaleTimeString('th-TH')}`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          language === 'th' ? 'ส่งข้อความ Telegram สำเร็จ' : 'Telegram Test Success',
          target
            ? `${language === 'th' ? 'ส่งตรงเข้า Telegram Chat ID:' : 'Sent to:'} ${target}`
            : (language === 'th' ? 'ส่งแจ้งเตือนผ่าน Telegram Bot สำเร็จ' : 'Sent via Telegram Bot'),
          'success'
        );
      } else {
        showToast(
          language === 'th' ? 'ส่ง Telegram ไม่สำเร็จ' : 'Telegram Test Failed',
          data.error || 'โปรดตรวจสอบ Telegram Chat ID หรือกด Start ที่บอทก่อนทดสอบ',
          'error'
        );
      }
    } catch (err: any) {
      showToast('Error', err.message, 'error');
    } finally {
      setIsTestingTelegram(false);
    }
  };

  // Test Personal Email
  const handleTestEmail = async () => {
    setIsTestingEmail(true);
    const recipient = emailAddress.trim() || currentUser?.email || '';

    try {
      const res = await fetch('/api/notifications/test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient,
          subject: '[KMUTNB FBA NOC] ทดสอบการรับแจ้งเตือนระบบเครือข่าย',
          message: `เรียนผู้ดูแลระบบ,\n\nนี่คืออีเมลทดสอบการแจ้งเตือนจากระบบ FBA KMUTNB Network Monitor\nเวลาส่ง: ${new Date().toLocaleString('th-TH')}`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          language === 'th' ? 'ส่งอีเมลทดสอบสำเร็จ' : 'Email Test Success',
          `${language === 'th' ? 'ส่งไปยัง' : 'Sent to'} ${recipient}`,
          'success'
        );
      } else {
        showToast(
          language === 'th' ? 'ส่งอีเมลไม่สำเร็จ' : 'Email Test Failed',
          data.error || 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เมลได้',
          'error'
        );
      }
    } catch (err: any) {
      showToast('Error', err.message, 'error');
    } finally {
      setIsTestingEmail(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="p-10 text-center rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 max-w-xl mx-auto my-12">
        <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-7 h-7" strokeWidth={1.75} />
        </div>
        <h2 className="text-xl font-bold text-[#18181B] dark:text-zinc-100">
          {language === 'th' ? 'ไม่มีสิทธิ์เข้าถึงหน้าตั้งค่าระบบส่วนกลาง' : 'Access Restricted'}
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
          {language === 'th'
            ? 'หน้านี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น บัญชีระดับผู้ใช้งานทั่วไป (User) ไม่สามารถเข้าถึงการตั้งค่าระบบส่วนกลางได้'
            : 'Global system settings are restricted to Admin accounts only.'}
        </p>
        <button
          onClick={() => setCurrentView('dashboard')}
          className="mt-6 px-5 py-2.5 rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] font-semibold text-sm cursor-pointer transition-colors"
        >
          {language === 'th' ? 'กลับสู่หน้าแดชบอร์ด' : 'Return to Dashboard'}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Header: Mobile only, on Desktop it is in Header */}
      <div className="lg:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E4E4E7] dark:border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <Settings className="w-6 h-6 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
            <h2 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-zinc-100 tracking-tight">
              {language === 'th' ? 'การตั้งค่าระบบ' : 'System Settings'}
            </h2>
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {language === 'th'
              ? 'จัดการการแจ้งเตือน Telegram / Email, เสียงเตือน, เกณฑ์ตรวจวัด และรูปแบบการแสดงผลในหน้าเดียว'
              : 'Configure Telegram / Email notifications, audio alerts, telemetry thresholds, and preferences'}
          </p>
        </div>
      </div>

      {/* Section 1: ช่องทางการรับแจ้งเตือน (Telegram & Email) */}
      <div className="p-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-5">
        <div className="flex items-center gap-2.5 pb-3.5 border-b border-[#E4E4E7] dark:border-zinc-800">
          <div className="w-8 h-8 rounded-xl bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#4D7C0F] dark:text-[#A3E635] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#18181B] dark:text-zinc-100">
            {language === 'th' ? '1. ช่องทางการรับแจ้งเตือน (Notifications)' : '1. Notification Channels'}
          </h3>
        </div>

        {/* Telegram Notification */}
        <div className="space-y-3 p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#18181B] dark:bg-zinc-800 text-[#84CC16] flex items-center justify-center shrink-0 border border-zinc-800 dark:border-zinc-700">
                <Send className="w-4 h-4 -ml-0.5" strokeWidth={1.75} />
              </div>
              <div>
                <span className="text-sm sm:text-base font-bold text-[#18181B] dark:text-zinc-100 block">
                  {language === 'th' ? 'แจ้งเตือนผ่าน Telegram' : 'Telegram Bot Notification'}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {language === 'th' ? 'รับข้อความแจ้งเตือนความผิดปกติของอุปกรณ์เครือข่ายเข้าสู่ Telegram ทันที' : 'Receive instant network incident alerts directly on Telegram'}
                </span>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={telegramNotifyEnabled}
                onChange={e => setTelegramNotifyEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-zinc-600 peer-checked:bg-[#84CC16]"></div>
            </label>
          </div>

          {telegramNotifyEnabled && (
            <div className="pt-3 border-t border-[#E4E4E7] dark:border-zinc-700/80 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {language === 'th' ? 'Telegram Chat ID ส่วนตัว (ตัวเลข หรือ Group ID เช่น -100...):' : 'Personal Telegram Chat ID (or Group ID):'}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={telegramChatId}
                    onChange={e => setTelegramChatId(e.target.value)}
                    placeholder="เช่น 123456789 หรือ -1001234567890"
                    className="flex-1 px-3.5 py-2 text-sm font-mono tabular-nums border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] rounded-xl"
                  />
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsTelegramGuideOpen(true)}
                      className="px-3.5 py-2 text-xs font-semibold bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-xl cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
                      <span>{language === 'th' ? 'วิธีดู Chat ID' : 'Chat ID Guide'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleTestTelegram}
                      disabled={isTestingTelegram}
                      className="px-4 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white disabled:opacity-50 text-white dark:text-[#18181B] rounded-xl cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{isTestingTelegram ? (language === 'th' ? 'กำลังส่ง...' : 'Sending...') : (language === 'th' ? 'ทดสอบ Telegram' : 'Test Telegram')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Email Notification */}
        <div className="space-y-3 p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#4D7C0F] dark:text-[#A3E635] flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <span className="text-sm sm:text-base font-bold text-[#18181B] dark:text-zinc-100 block">
                  {language === 'th' ? 'แจ้งเตือนผ่านอีเมล (Email)' : 'Email Notification'}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {language === 'th' ? 'ส่งอีเมลแจ้งรายงานเหตุขัดข้องและสถิติเครือข่าย' : 'Receive incident reports and status updates via email'}
                </span>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={emailNotifyEnabled}
                onChange={e => setEmailNotifyEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-zinc-600 peer-checked:bg-[#84CC16]"></div>
            </label>
          </div>

          {emailNotifyEnabled && (
            <div className="pt-3 border-t border-[#E4E4E7] dark:border-zinc-700/80 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {language === 'th' ? 'ที่อยู่อีเมลสำหรับรับแจ้งเตือน:' : 'Notification Recipient Email:'}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    value={emailAddress}
                    onChange={e => setEmailAddress(e.target.value)}
                    placeholder="your-name@email.kmutnb.ac.th"
                    className="flex-1 px-3.5 py-2 text-sm font-mono border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={handleTestEmail}
                    disabled={isTestingEmail}
                    className="px-4 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white disabled:opacity-50 text-white dark:text-[#18181B] rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{isTestingEmail ? (language === 'th' ? 'กำลังส่ง...' : 'Sending...') : (language === 'th' ? 'ทดสอบส่งอีเมล' : 'Test Email')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Section 2: เหตุการณ์ที่ต้องการรับการแจ้งเตือน */}
      <div className="p-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4">
        <div className="flex items-center gap-2.5 pb-3.5 border-b border-[#E4E4E7] dark:border-zinc-800">
          <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#18181B] dark:text-zinc-100">
            {language === 'th' ? '2. เหตุการณ์ที่ต้องการรับแจ้งเตือน (Event Triggers)' : '2. Alert Subscriptions'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-start gap-3 p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/40 cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
            <input
              type="checkbox"
              checked={notifyDeviceDown}
              onChange={e => setNotifyDeviceDown(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#84CC16] rounded cursor-pointer"
            />
            <div>
              <span className="text-sm font-semibold text-[#18181B] dark:text-zinc-100 block">
                {language === 'th' ? 'อุปกรณ์หยุดทำงาน / ขาดการติดต่อ (Device Down)' : 'Device Down / Offline'}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 block">
                {language === 'th' ? 'เตือนทันทีเมื่อ Switch, Router หรือ AP หยุดตอบสนอง ICMP Ping' : 'Alert immediately when a device stops responding'}
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/40 cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
            <input
              type="checkbox"
              checked={notifyLatencyCritical}
              onChange={e => setNotifyLatencyCritical(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#84CC16] rounded cursor-pointer"
            />
            <div>
              <span className="text-sm font-semibold text-[#18181B] dark:text-zinc-100 block">
                {language === 'th' ? 'ค่า Latency สูงผิดปกติ (Warning / Critical)' : 'High Latency (Warning / Critical)'}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 block tabular-nums">
                {language === 'th'
                  ? `เตือนภัย ≥ ${latencyWarningThreshold} ms • วิกฤต ≥ ${latencyCriticalThreshold} ms`
                  : `Warning ≥ ${latencyWarningThreshold} ms • Critical ≥ ${latencyCriticalThreshold} ms`}
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/40 cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
            <input
              type="checkbox"
              checked={notifyApOverload}
              onChange={e => setNotifyApOverload(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#84CC16] rounded cursor-pointer"
            />
            <div>
              <span className="text-sm font-semibold text-[#18181B] dark:text-zinc-100 block">
                {language === 'th' ? 'Access Point มีผู้ใช้งานหนาแน่น (AP Overload)' : 'AP High Client Load'}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 block tabular-nums">
                {language === 'th' ? `เตือนเมื่อจำนวนเครื่องที่ต่อ AP เกิน ${apClientThreshold} เครื่อง` : `Alert when clients on AP exceed ${apClientThreshold}`}
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/40 cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
            <input
              type="checkbox"
              checked={notifyUserLogin}
              onChange={e => setNotifyUserLogin(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#84CC16] rounded cursor-pointer"
            />
            <div>
              <span className="text-sm font-semibold text-[#18181B] dark:text-zinc-100 block">
                {language === 'th' ? 'การเข้าสู่ระบบและสั่งการ (Audit Event)' : 'Admin Login & Audit Events'}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 block">
                {language === 'th' ? 'เตือนเมื่อมีผู้ดูแลระบบเข้าสู่ระบบหรือสั่ง Reboot/Shutdown พอร์ต' : 'Alert on administrative control actions'}
              </span>
            </div>
          </label>
        </div>
      </div>

      {/* Section 3: รอบการตรวจสอบอัตโนมัติ เสียงเตือน และเกณฑ์ตรวจวัด (Polling, Sound & Thresholds) */}
      <div className="p-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-5">
        <div className="flex items-center gap-2.5 pb-3.5 border-b border-[#E4E4E7] dark:border-zinc-800">
          <div className="w-8 h-8 rounded-xl bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#4D7C0F] dark:text-[#A3E635] flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#18181B] dark:text-zinc-100">
            {language === 'th'
              ? '3. รอบเวลาตรวจสอบอัตโนมัติ เสียงเตือน และเกณฑ์ตรวจวัด (Polling & Thresholds)'
              : '3. Polling Interval, Audio & Telemetry Thresholds'}
          </h3>
        </div>

        {/* Automatic Status Polling Interval */}
        <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#18181B] dark:bg-zinc-800 text-[#84CC16] flex items-center justify-center shrink-0 border border-zinc-800 dark:border-zinc-700">
                <Clock className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <span className="text-sm sm:text-base font-bold text-[#18181B] dark:text-zinc-100 block">
                  {language === 'th'
                    ? 'รอบเวลาการตรวจเช็กสถานะอัตโนมัติ (Polling Interval)'
                    : 'Automatic Status Polling Interval'}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {language === 'th'
                    ? 'กำหนดความถี่ในการส่ง ICMP Ping / SNMP Poll เพื่อตรวจสอบสถานะอุปกรณ์ทั้งหมดในเครือข่าย'
                    : 'Configure how frequently the system polls all network devices via ICMP / SNMP'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5">
                <RefreshCw className={`w-3.5 h-3.5 ${autoRefresh ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400'}`} strokeWidth={1.75} />
                {language === 'th' ? 'ตรวจอัตโนมัติ' : 'Auto-Poll'}
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={e => setAutoRefresh(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-zinc-600 peer-checked:bg-[#84CC16]"></div>
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E4E4E7] dark:border-zinc-700/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Preset Quick Intervals */}
            <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
              {[5, 15, 30, 60, 120, 300].map(sec => (
                <button
                  key={sec}
                  type="button"
                  disabled={!autoRefresh}
                  onClick={() => setPollingInterval(sec)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                    pollingInterval === sec
                      ? 'bg-[#18181B] text-white border-[#18181B] dark:bg-[#84CC16] dark:text-[#18181B] dark:border-[#84CC16]'
                      : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-[#E4E4E7] dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {sec < 60
                    ? `${sec}${language === 'th' ? ' วิ' : 's'}`
                    : `${sec / 60}${language === 'th' ? ' นาที' : 'm'}`}
                </button>
              ))}
            </div>

            {/* Custom Seconds Input */}
            <div className="flex items-center gap-2 tabular-nums">
              <label
                htmlFor="input-polling-interval"
                className="text-xs font-semibold text-zinc-600 dark:text-zinc-300 whitespace-nowrap"
              >
                {language === 'th' ? 'กำหนดเอง:' : 'Custom:'}
              </label>
              <input
                id="input-polling-interval"
                type="number"
                min="5"
                max="300"
                disabled={!autoRefresh}
                value={pollingInterval}
                onChange={e => setPollingInterval(Number(e.target.value))}
                className="w-24 px-3 py-1.5 text-sm font-mono tabular-nums border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] disabled:opacity-50"
              />
              <span className="text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                {language === 'th' ? 'วินาที (5–300)' : 'sec (5–300)'}
              </span>
            </div>
          </div>
        </div>

        {/* Web Audio Siren */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#4D7C0F] dark:text-[#A3E635] flex items-center justify-center shrink-0">
              {soundEnabled ? <Volume2 className="w-4 h-4" strokeWidth={1.75} /> : <VolumeX className="w-4 h-4" strokeWidth={1.75} />}
            </div>
            <div>
              <span className="text-sm sm:text-base font-bold text-[#18181B] dark:text-zinc-100 block">
                {language === 'th' ? 'เสียงเตือนผ่านเบราว์เซอร์ (Web Audio Siren)' : 'Web Audio Siren Alert'}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {language === 'th' ? 'ส่งเสียงเตือนอัตโนมัติเมื่ออุปกรณ์ล่มหรือเกิดเหตุการณ์วิกฤต' : 'Play audio siren when high/critical incidents occur'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={testAlertSound}
              className="px-3.5 py-1.5 text-xs font-semibold bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-xl cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
              <span>{language === 'th' ? 'ทดสอบเสียง' : 'Test Audio'}</span>
            </button>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={e => setSoundEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-zinc-600 peer-checked:bg-[#84CC16]"></div>
            </label>
          </div>
        </div>

        {/* Telemetry Thresholds Grid (Warning & Critical Latency separated) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {/* Warning Latency Threshold */}
          <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-white dark:bg-zinc-900">
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="input-latency-warning"
                className="text-xs font-semibold text-amber-700 dark:text-amber-400"
              >
                {language === 'th' ? 'Latency เตือนภัย' : 'Warning Latency'}
              </label>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
                WARN
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="input-latency-warning"
                type="number"
                min="5"
                max="900"
                value={latencyWarningThreshold}
                onChange={e => setLatencyWarningThreshold(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500"
              />
              <span className="text-xs font-mono text-zinc-400">ms</span>
            </div>
          </div>

          {/* Critical Latency Threshold */}
          <div className="p-4 rounded-xl border border-red-200 dark:border-red-500/30 bg-white dark:bg-zinc-900">
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="input-latency-critical"
                className="text-xs font-semibold text-red-700 dark:text-red-400"
              >
                {language === 'th' ? 'Latency วิกฤต' : 'Critical Latency'}
              </label>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300">
                CRIT
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="input-latency-critical"
                type="number"
                min="10"
                max="1000"
                value={latencyCriticalThreshold}
                onChange={e => setLatencyCriticalThreshold(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/25 focus:border-red-500"
              />
              <span className="text-xs font-mono text-zinc-400">ms</span>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-2">
              {language === 'th' ? 'Packet Loss สูงสุด' : 'Max Packet Loss'}
            </span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                max="100"
                value={packetLossThreshold}
                onChange={e => setPacketLossThreshold(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
              />
              <span className="text-xs font-mono text-zinc-400">%</span>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-2">
              {language === 'th' ? 'ผู้ใช้งานสูงสุดต่อ AP' : 'Max Clients per AP'}
            </span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="5"
                max="200"
                value={apClientThreshold}
                onChange={e => setApClientThreshold(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
              />
              <span className="text-xs text-zinc-400 whitespace-nowrap">{language === 'th' ? 'เครื่อง' : 'clients'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: การทดสอบระบบและการแจ้งเตือน (System & Alert Testing) */}
      <div className="p-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-5">
        <div className="flex items-start gap-2.5 pb-3.5 border-b border-[#E4E4E7] dark:border-zinc-800">
          <div className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center shrink-0 mt-0.5">
            <FlaskConical className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#18181B] dark:text-zinc-100">
              {language === 'th' ? '4. การทดสอบระบบและการแจ้งเตือน (System Testing)' : '4. System & Alert Testing'}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {language === 'th'
                ? 'จำลองเหตุการณ์ขัดข้องเพื่อทดสอบการตอบสนองของระบบแจ้งเตือน Telegram, Email, เสียงเตือน และแผนผังเครือข่าย'
                : 'Simulate network incidents to test Telegram notifications, email alerts, sirens, and topology updates'}
            </p>
          </div>
        </div>

        {/* 1. Device Outage Simulation */}
        <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-sm font-bold text-[#18181B] dark:text-zinc-100 block">
                {language === 'th' ? 'จำลองสถานะอุปกรณ์จริง (Device Outage / Recovery)' : 'Simulate Device Outage / Recovery'}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {language === 'th'
                  ? 'เลือกอุปกรณ์ที่ต้องการทดสอบเพื่อสั่งให้กลายเป็น DOWN หรือกู้คืนกลับเป็น ONLINE ทันที'
                  : 'Select an actual device to toggle DOWN or recover ONLINE in real-time'}
              </span>
            </div>

            {/* Current Target Device Selector */}
            <div className="flex items-center gap-2">
              <select
                value={simTargetDeviceId}
                onChange={e => setSimTargetDeviceId(e.target.value)}
                className="px-3 py-2 text-xs font-mono font-semibold bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] cursor-pointer"
              >
                {devices.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.ipAddress}) - [{d.status.toUpperCase()}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Action Button for Selected Device */}
          {(() => {
            const targetDev = devices.find(d => d.id === simTargetDeviceId) || devices[0];
            const isDown = targetDev?.status === 'down';
            const downstreamCount = targetDev ? getDownstreamDeviceIds(targetDev.id, devices).length : 0;
            return (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#E4E4E7] dark:border-zinc-700/80">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-zinc-500 dark:text-zinc-400 font-medium">{language === 'th' ? 'สถานะปัจจุบัน:' : 'Current Status:'}</span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold uppercase text-[11px] ${
                      isDown
                        ? 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-500/15'
                        : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${isDown ? 'bg-red-500' : 'bg-emerald-500'}`} />
                    <span>{isDown ? 'OFFLINE / DOWN' : 'ONLINE / NORMAL'}</span>
                  </span>

                  {downstreamCount > 0 && (
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 bg-white dark:bg-zinc-900 px-2.5 py-0.5 rounded-full border border-[#E4E4E7] dark:border-zinc-700 tabular-nums">
                      {language === 'th'
                        ? `(มีอุปกรณ์ข้างล่าง ${downstreamCount} เครื่องที่จะดาวน์ตามแบบ Cascading)`
                        : `(${downstreamCount} downstream devices will cascade)`}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    if (!targetDev) return;
                    setIsSimulatingDevice(true);
                    await simulateDeviceOutage(targetDev.id);
                    setIsSimulatingDevice(false);
                  }}
                  disabled={isSimulatingDevice}
                  className={`w-full sm:w-auto px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer flex items-center justify-center gap-2 transition-colors border whitespace-nowrap ${
                    isDown
                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25 dark:border-emerald-500/30'
                      : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25 dark:border-red-500/30'
                  }`}
                >
                  {isDown ? (
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  ) : (
                    <PowerOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                  )}
                  <span>
                    {isDown
                      ? (language === 'th' ? 'กู้คืนอุปกรณ์ให้กลับมา Online' : 'Recover Device to Online')
                      : (language === 'th' ? 'จำลองให้อุปกรณ์ Down (ทดสอบระบบ)' : 'Simulate Device Down')}
                  </span>
                </button>
              </div>
            );
          })()}
        </div>

        {/* 2. Rapid Scenario Triggers */}
        <div className="space-y-3">
          <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 block">
            {language === 'th' ? 'ทดสอบจำลองส่งการแจ้งเตือนตามเหตุการณ์ (Trigger Test Alerts):' : 'Trigger Incident Alert Simulations:'}
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* 1. Device Offline Alert */}
            <button
              type="button"
              disabled={isTriggeringTest !== null}
              onClick={async () => {
                setIsTriggeringTest('device_offline');
                await triggerTestMatrixEvent('device_offline');
                setIsTriggeringTest(null);
              }}
              className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-red-300 dark:hover:border-red-500/40 hover:bg-red-50/30 dark:hover:bg-red-500/5 text-left transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                    <AlertOctagon className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <span className="text-xs font-bold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'อุปกรณ์ล่มฉุกเฉิน' : 'Device Outage'}
                  </span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300 font-semibold uppercase">
                  Critical
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {language === 'th' ? 'ยิงการแจ้งเตือนระดับวิกฤต ทดสอบเสียงเตือนและ Telegram' : 'Dispatch critical outage alert to Telegram & Audio'}
              </p>
            </button>

            {/* 2. Latency Spike Alert */}
            <button
              type="button"
              disabled={isTriggeringTest !== null}
              onClick={async () => {
                setIsTriggeringTest('latency_spike');
                await triggerTestMatrixEvent('latency_spike');
                setIsTriggeringTest(null);
              }}
              className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-amber-300 dark:hover:border-amber-500/40 hover:bg-amber-50/30 dark:hover:bg-amber-500/5 text-left transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Activity className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <span className="text-xs font-bold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'ความหน่วงเครือข่ายสูง' : 'Latency Spike'}
                  </span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 font-semibold uppercase">
                  Warning
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {language === 'th' ? 'จำลองค่าความหน่วงพุ่งเกิน 300 ms ทดสอบเกณฑ์เตือน' : 'Simulate high latency threshold violation'}
              </p>
            </button>

            {/* 3. AP Overload Alert */}
            <button
              type="button"
              disabled={isTriggeringTest !== null}
              onClick={async () => {
                setIsTriggeringTest('ap_overload');
                await triggerTestMatrixEvent('ap_overload');
                setIsTriggeringTest(null);
              }}
              className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-[#84CC16] dark:hover:border-[#84CC16]/50 hover:bg-[#ECFCCB]/30 dark:hover:bg-[#84CC16]/5 text-left transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#4D7C0F] dark:text-[#A3E635] flex items-center justify-center shrink-0">
                    <Wifi className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <span className="text-xs font-bold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'การใช้งาน Wi-Fi หนาแน่น' : 'AP Overload'}
                  </span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 font-semibold uppercase">
                  Warning
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {language === 'th' ? 'จำลองจำนวนผู้ใช้งานบน AP เกินกำหนด ทดสอบแจ้งเตือน' : 'Simulate high client connection congestion'}
              </p>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Save Button Bar */}
      <div className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={1.75} />
          <span>{language === 'th' ? 'การตั้งค่าทั้งหมดจะถูกบันทึกและมีผลทันทีสำหรับบัญชีของคุณ' : 'All preferences are applied immediately upon saving'}</span>
        </div>

        <button
          onClick={handleSaveAll}
          disabled={isSaving}
          className="w-full sm:w-auto px-7 py-2.5 bg-[#18181B] hover:bg-[#27272A] dark:bg-[#84CC16] dark:hover:bg-[#a3e635] disabled:opacity-50 text-white dark:text-[#18181B] font-semibold text-sm cursor-pointer transition-colors rounded-xl flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Save className="w-4 h-4" strokeWidth={1.75} />
          <span>{isSaving ? (language === 'th' ? 'กำลังบันทึก...' : 'Saving Changes...') : (language === 'th' ? 'บันทึกการตั้งค่าทั้งหมด' : 'Save All Settings')}</span>
        </button>
      </div>

      {/* Telegram Guide Modal */}
      {isTelegramGuideOpen && (
        <TelegramAlertGuideModal
          isOpen={isTelegramGuideOpen}
          onClose={() => setIsTelegramGuideOpen(false)}
        />
      )}
    </div>
  );
};
