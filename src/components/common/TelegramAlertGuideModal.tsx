import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { useApp } from '../../context/AppContext';
import {
  CheckCircle2,
  ExternalLink,
  Users,
  Copy,
  Check,
  X,
  Send,
  Hash,
} from 'lucide-react';

interface TelegramAlertGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TelegramAlertGuideModal: React.FC<TelegramAlertGuideModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, bindUserTelegram, language, showToast } = useApp();

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedBot, setCopiedBot] = useState(false);
  const [manualChatId, setManualChatId] = useState(currentUser?.telegramChatId || '');

  const telegramBotUsername = '@fba_noc_kmutnb_bot';
  const telegramBotUrl = 'https://t.me/fba_noc_kmutnb_bot';

  useEffect(() => {
    setManualChatId(currentUser?.telegramChatId || '');
  }, [currentUser?.telegramChatId, isOpen]);

  useEffect(() => {
    QRCode.toDataURL(telegramBotUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#18181b',
        light: '#ffffff',
      },
    })
      .then(url => setQrDataUrl(url))
      .catch(err => console.error(err));
  }, [telegramBotUrl]);

  const handleCopyBot = () => {
    navigator.clipboard.writeText(telegramBotUsername);
    setCopiedBot(true);
    setTimeout(() => setCopiedBot(false), 2000);
  };

  const handleSaveManualChatId = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualChatId.trim();
    if (!currentUser || !cleaned) return;

    if (!/^-?\d+$/.test(cleaned) && !cleaned.startsWith('@')) {
      showToast(
        language === 'th' ? 'รูปแบบ Chat ID ไม่ถูกต้อง' : 'Invalid Chat ID Format',
        language === 'th'
          ? 'กรุณากรอกเป็นตัวเลข เช่น 123456789 หรือ Group ID เช่น -1001234567890'
          : 'Please enter a numeric Chat ID (e.g., 123456789 or -1001234567890)',
        'warning'
      );
      return;
    }

    bindUserTelegram(currentUser.id, {
      chatId: cleaned,
      username: currentUser.telegramUsername || currentUser.name,
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden animate-in fade-in duration-150 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-white dark:bg-zinc-900 border-b border-[#E4E4E7] dark:border-zinc-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#ECFCCB] dark:bg-lime-950/60 text-[#3F6212] dark:text-[#84CC16] flex items-center justify-center shrink-0">
              <Send className="w-4 h-4 -ml-0.5" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#18181B] dark:text-zinc-100">
                {language === 'th' ? 'วิธีเชื่อมต่อและรับการแจ้งเตือนผ่าน Telegram' : 'How to Receive Alerts via Telegram Bot'}
              </h3>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                Telegram Bot API • Chat ID Setup & Notification Guide
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Quick Summary Banner */}
          <div className="p-4 rounded-xl bg-[#ECFCCB]/60 dark:bg-lime-950/20 border border-lime-300/60 dark:border-lime-900/50 text-xs">
            <div className="font-semibold text-[#3F6212] dark:text-[#84CC16] mb-1 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
              <span>
                {language === 'th'
                  ? 'ขั้นตอนการผูกบัญชีเพื่อรับแจ้งเตือนผ่าน Telegram (2 ขั้นตอนง่ายๆ):'
                  : 'Steps to connect and receive Telegram alerts (2 simple steps):'}
              </span>
            </div>
            <p className="text-zinc-600 dark:text-zinc-300 text-xs leading-relaxed">
              {language === 'th'
                ? 'เปิดแอป Telegram เพื่อกด Start บอทแจ้งเตือนของระบบ จากนั้นนำตัวเลข Chat ID ของคุณมากรอกและบันทึก ระบบจะส่งข้อความแจ้งเตือนปัญหาเครือข่ายเข้า Telegram ทันทีแบบเรียลไทม์'
                : 'Start the NOC Telegram Bot in your Telegram app, then copy your numeric Chat ID and save it below to receive real-time network alerts.'}
            </p>
          </div>

          {/* Sequential 2-Step Binding Flow */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Step 1: Start Telegram Bot via QR Code */}
            <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9]/70 dark:bg-zinc-800/40 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#18181B] dark:bg-[#84CC16] text-white dark:text-[#18181B] text-xs font-bold tabular-nums flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span className="font-semibold text-xs text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'เปิดแชทกับ Telegram Bot แล้วกด Start' : 'Open Telegram Bot & Press Start'}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  {language === 'th'
                    ? 'สแกน QR Code ด้านล่าง หรือคลิกลิงก์เพื่อเปิดแชทกับบอทในแอป Telegram จากนั้นกดปุ่ม Start (/start) เพื่ออนุญาตให้บอทส่งข้อความแจ้งเตือนถึงคุณ:'
                    : 'Scan the QR code below or click the link to open the NOC bot in Telegram, then tap Start (/start) so the bot can message you:'}
                </p>

                <div className="flex flex-col items-center justify-center py-3 bg-white dark:bg-zinc-900 rounded-xl border border-[#E4E4E7] dark:border-zinc-700">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="Telegram Bot QR Code" className="w-36 h-36 rounded-lg" />
                  ) : (
                    <div className="w-36 h-36 flex items-center justify-center text-xs text-zinc-400">
                      {language === 'th' ? 'กำลังสร้าง QR Code...' : 'Generating QR Code...'}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 mt-2">
                    <span className="text-xs font-mono text-[#18181B] dark:text-zinc-200 font-semibold">
                      {telegramBotUsername}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyBot}
                      className="p-1 text-zinc-400 hover:text-[#18181B] dark:hover:text-[#84CC16] cursor-pointer"
                      title="Copy Bot Username"
                    >
                      {copiedBot ? <Check className="w-3.5 h-3.5 text-[#10B981]" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    </button>
                  </div>
                </div>

                <a
                  href={telegramBotUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2 px-3 rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{language === 'th' ? 'เปิดบอทใน Telegram' : 'Open Bot in Telegram'}</span>
                </a>
              </div>

              <div className="text-[11px] text-[#3F6212] dark:text-[#84CC16] flex items-start gap-1.5 pt-1">
                <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" strokeWidth={1.75} />
                <span>
                  {language === 'th'
                    ? 'ต้องกด Start กับบอทอย่างน้อย 1 ครั้งก่อน เพื่อให้ Telegram อนุญาตให้ส่งข้อความได้'
                    : 'You must tap Start at least once before the bot can deliver messages.'}
                </span>
              </div>
            </div>

            {/* Step 2: Find Chat ID & Bind */}
            <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9]/70 dark:bg-zinc-800/40 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#18181B] dark:bg-[#84CC16] text-white dark:text-[#18181B] text-xs font-bold tabular-nums flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="font-semibold text-xs text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'ดู Telegram Chat ID และบันทึกผูกบัญชี' : 'Get Your Chat ID & Bind Account'}
                  </span>
                </div>

                <div className="p-3 bg-white dark:bg-zinc-900 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 text-xs space-y-1.5 text-zinc-600 dark:text-zinc-300">
                  <div className="font-semibold text-[#18181B] dark:text-zinc-100 flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
                    <span>{language === 'th' ? 'วิธีดูเลข Chat ID ของคุณ:' : 'How to find your Chat ID:'}</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-[11px]">
                    <li>
                      {language === 'th' ? (
                        <>ค้นหาบอท <code className="px-1.5 py-0.5 rounded bg-[#F6F7F9] dark:bg-zinc-800 font-mono text-[#3F6212] dark:text-[#84CC16]">@userinfobot</code> ใน Telegram</>
                      ) : (
                        <>Search for <code className="px-1.5 py-0.5 rounded bg-[#F6F7F9] dark:bg-zinc-800 font-mono text-[#3F6212] dark:text-[#84CC16]">@userinfobot</code> in Telegram</>
                      )}
                    </li>
                    <li>
                      {language === 'th'
                        ? 'กด Start บอทจะตอบกลับพร้อมตัวเลข Id: เช่น 123456789'
                        : 'Tap Start and copy the numeric Id (e.g., 123456789)'}
                    </li>
                    <li>
                      {language === 'th'
                        ? 'นำตัวเลข Chat ID มากรอกในช่องด้านล่างแล้วกดบันทึก'
                        : 'Paste your Chat ID below and click Save'}
                    </li>
                  </ol>
                </div>

                {/* Status indicator */}
                <div className="p-3 bg-white dark:bg-zinc-900 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 text-xs">
                  <div className="text-zinc-500 text-[11px]">
                    {language === 'th' ? 'สถานะการผูกบัญชีของคุณ:' : 'Your Binding Status:'}
                  </div>
                  <div className="font-semibold text-[#18181B] dark:text-zinc-100 mt-1 flex items-center gap-2">
                    {currentUser?.telegramChatId ? (
                      <span className="text-[#059669] dark:text-[#10B981] flex items-center gap-1.5 font-mono">
                        <CheckCircle2 className="w-4 h-4 text-[#10B981]" strokeWidth={1.75} />
                        <span>
                          {language === 'th' ? 'ผูกสำเร็จ:' : 'Bound:'} {currentUser.telegramChatId}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[#D97706] dark:text-amber-400">
                        {language === 'th' ? 'ยังไม่ได้ผูก Telegram Chat ID' : 'Telegram Chat ID Not Linked'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Manual Chat ID input */}
                <form onSubmit={handleSaveManualChatId} className="space-y-2">
                  <label className="text-[11px] text-zinc-500 block">
                    {language === 'th'
                      ? `กรอก Telegram Chat ID สำหรับบัญชี ${currentUser?.name || ''}:`
                      : `Enter Telegram Chat ID for ${currentUser?.name || ''}:`}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={manualChatId}
                      onChange={e => setManualChatId(e.target.value)}
                      placeholder="เช่น 123456789 หรือ -1001234567890"
                      className="flex-1 px-3 py-2 text-xs font-mono rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] rounded-xl cursor-pointer transition-colors"
                    >
                      {language === 'th' ? 'บันทึก' : 'Save'}
                    </button>
                  </div>
                </form>
              </div>

              <div className="text-[11px] text-zinc-500 pt-1">
                {currentUser?.telegramChatId
                  ? (language === 'th' ? 'ผูกบัญชี Telegram เสร็จสมบูรณ์แล้ว' : 'Telegram account bound successfully')
                  : (language === 'th' ? 'กรอก Chat ID แล้วกดบันทึกเพื่อเริ่มรับการแจ้งเตือน' : 'Enter Chat ID and save to enable alerts')}
              </div>
            </div>
          </div>

          {/* Option 3: Telegram Group for IT Team */}
          <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9]/70 dark:bg-zinc-800/30 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#18181B] dark:text-zinc-100 mb-1">
              <Users className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
              <span>
                {language === 'th'
                  ? 'วิธีที่ 3: รับแจ้งเตือนผ่านกลุ่ม Telegram ทีมวิศวกรไอที (Telegram Group / Channel)'
                  : 'Option 3: Receive Alerts in an IT Team Telegram Group / Channel'}
              </span>
            </div>
            <p className="text-xs text-zinc-500 leading-relaxed">
              {language === 'th'
                ? 'หากต้องการให้แจ้งเตือนเข้าห้องกลุ่ม Telegram ของทีมงาน: สร้างกลุ่มใน Telegram แล้วเชิญบอท @fba_noc_kmutnb_bot เข้าร่วมกลุ่ม จากนั้นนำ Group Chat ID (ตัวเลขติดลบ เช่น -1001234567890) มากรอกในช่อง Chat ID การแจ้งเตือนทั้งหมดจะส่งเข้ากลุ่มให้ทุกคนเห็นพร้อมกันทันที'
                : 'To broadcast alerts to your NOC team group, invite @fba_noc_kmutnb_bot to your Telegram Group and enter the Group Chat ID (starts with -100...) in the Chat ID field.'}
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-[#F6F7F9] dark:bg-zinc-900/80 border-t border-[#E4E4E7] dark:border-zinc-800 flex items-center justify-between shrink-0">
          <span className="text-xs text-zinc-500">
            KMUTNB Faculty of Business Administration NOC
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] rounded-xl cursor-pointer transition-colors"
          >
            {language === 'th' ? 'เข้าใจแล้ว (Close)' : 'Got it (Close)'}
          </button>
        </div>
      </div>
    </div>
  );
};
