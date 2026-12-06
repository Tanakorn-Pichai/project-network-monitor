import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import apiRouter from './server/api';

dotenv.config();

// Ensure HMR is disabled in AI Studio dev environment to prevent WebSocket errors
process.env.DISABLE_HMR = 'true';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
// Prisma BigInt fields (for example uptime and audit IDs) must be JSON-safe.
app.set('json replacer', (_key: string, value: unknown) => typeof value === 'bigint' ? Number(value) : value);
const PORT = parseInt(process.env.PORT || '3000', 10);
const isProd = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '15mb' }));
app.use('/api', apiRouter);

// In-memory runtime notification configuration
// (Can be updated via Superadmin Notification & Mail Settings)
interface NotificationConfig {
  telegramBotToken: string;
  telegramDefaultChatId: string;
  telegramNotifyEnabled: boolean;
  emailNotifyEnabled: boolean;
  notificationTriggers: {
    onDeviceDown: boolean;
    onLatencyCritical: boolean;
    onApOverload: boolean;
    onUserLogin: boolean;
    onConfigChange: boolean;
    onDeviceControl?: boolean;
  };
  mailConfig: {
    serviceType: 'api' | 'smtp';
    apiProvider: 'resend' | 'sendgrid' | 'brevo' | 'custom';
    apiKey: string;
    apiUrl?: string;
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPass: string;
    smtpSecure: boolean;
    senderEmail: string;
    defaultRecipientEmail: string;
  };
}

// Telegram Bot Token from environment (created via @BotFather)
const DEFAULT_TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const DEFAULT_TELEGRAM_CHAT_ID = process.env.TELEGRAM_DEFAULT_CHAT_ID || '';

let notificationSettings: NotificationConfig = {
  telegramBotToken: DEFAULT_TELEGRAM_BOT_TOKEN,
  telegramDefaultChatId: DEFAULT_TELEGRAM_CHAT_ID,
  telegramNotifyEnabled: true,
  emailNotifyEnabled: true,
  notificationTriggers: {
    onDeviceDown: true,
    onLatencyCritical: true,
    onApOverload: true,
    onUserLogin: false,
    onConfigChange: true,
    onDeviceControl: true,
  },
  mailConfig: {
    serviceType: 'api',
    apiProvider: 'resend',
    apiKey: process.env.RESEND_API_KEY || '',
    smtpHost: process.env.SMTP_HOST || 'smtp.kmutnb.ac.th',
    smtpPort: parseInt(process.env.SMTP_PORT || '587', 10),
    smtpUser: process.env.SMTP_USER || '',
    smtpPass: process.env.SMTP_PASS || '',
    smtpSecure: false,
    senderEmail: process.env.SENDER_EMAIL || 'fba-noc-alert@kmutnb.ac.th',
    defaultRecipientEmail: process.env.DEFAULT_ALERT_EMAIL || 's6706022511022@email.kmutnb.ac.th',
  },
};

// Helper for dynamic App URL
const getBaseAppUrl = (req: Request) => {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  return `${protocol}://${host}`;
};

// Health Check API
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auth & Bot Configuration Status API
app.get('/api/auth/config', (req: Request, res: Response) => {
  const baseAppUrl = getBaseAppUrl(req);
  res.json({
    appUrl: baseAppUrl,
    hasTelegramBotToken: !!notificationSettings.telegramBotToken,
    hasTelegramDefaultChatId: !!notificationSettings.telegramDefaultChatId,
    telegramBotUsername: process.env.TELEGRAM_BOT_USERNAME || '@fba_noc_kmutnb_bot',
  });
});

// -------------------------------------------------------------
// NOTIFICATION & MAIL SETTINGS ENDPOINTS
// -------------------------------------------------------------

// GET current notification & mail settings
app.get('/api/notifications/settings', (_req: Request, res: Response) => {
  res.json({
    success: true,
    settings: {
      hasTelegramBotToken: !!notificationSettings.telegramBotToken,
      telegramDefaultChatId: notificationSettings.telegramDefaultChatId,
      telegramNotifyEnabled: notificationSettings.telegramNotifyEnabled,
      emailNotifyEnabled: notificationSettings.emailNotifyEnabled,
      notificationTriggers: notificationSettings.notificationTriggers,
      mailConfig: {
        ...notificationSettings.mailConfig,
        // Mask secret password for security
        smtpPass: notificationSettings.mailConfig.smtpPass ? '••••••••' : '',
        apiKey: notificationSettings.mailConfig.apiKey
          ? `${notificationSettings.mailConfig.apiKey.slice(0, 4)}...${notificationSettings.mailConfig.apiKey.slice(-4)}`
          : '',
      },
    },
  });
});

// POST & PUT update notification & mail settings
const handleUpdateSettings = (req: Request, res: Response) => {
  try {
    const {
      telegramBotToken,
      telegramDefaultChatId,
      telegramNotifyEnabled,
      emailNotifyEnabled,
      telegramConfig,
      mailConfig,
      notificationTriggers,
    } = req.body;

    if (telegramBotToken !== undefined) {
      notificationSettings.telegramBotToken = String(telegramBotToken).trim();
    } else if (telegramConfig?.botToken !== undefined) {
      notificationSettings.telegramBotToken = String(telegramConfig.botToken).trim();
    }

    if (telegramDefaultChatId !== undefined) {
      notificationSettings.telegramDefaultChatId = String(telegramDefaultChatId).trim();
    } else if (telegramConfig?.defaultChatId !== undefined) {
      notificationSettings.telegramDefaultChatId = String(telegramConfig.defaultChatId).trim();
    }

    if (telegramNotifyEnabled !== undefined) {
      notificationSettings.telegramNotifyEnabled = Boolean(telegramNotifyEnabled);
    } else if (telegramConfig?.enabled !== undefined) {
      notificationSettings.telegramNotifyEnabled = Boolean(telegramConfig.enabled);
    }

    if (emailNotifyEnabled !== undefined) {
      notificationSettings.emailNotifyEnabled = Boolean(emailNotifyEnabled);
    } else if (mailConfig?.enabled !== undefined) {
      notificationSettings.emailNotifyEnabled = Boolean(mailConfig.enabled);
    }

    if (notificationTriggers) {
      notificationSettings.notificationTriggers = {
        ...notificationSettings.notificationTriggers,
        ...notificationTriggers,
        onDeviceControl:
          notificationTriggers.onDeviceControl !== undefined
            ? notificationTriggers.onDeviceControl
            : notificationTriggers.onConfigChange !== undefined
            ? notificationTriggers.onConfigChange
            : notificationSettings.notificationTriggers.onDeviceControl,
      };
    }

    if (mailConfig) {
      const existing = notificationSettings.mailConfig;
      notificationSettings.mailConfig = {
        serviceType: mailConfig.serviceType || mailConfig.provider || existing.serviceType,
        apiProvider: mailConfig.apiProvider || mailConfig.provider || existing.apiProvider,
        apiKey: mailConfig.apiKey && !mailConfig.apiKey.includes('••••') ? mailConfig.apiKey : existing.apiKey,
        apiUrl: mailConfig.apiUrl || existing.apiUrl,
        smtpHost: mailConfig.smtp?.host || mailConfig.smtpHost || existing.smtpHost,
        smtpPort: mailConfig.smtp?.port || mailConfig.smtpPort ? parseInt(mailConfig.smtp?.port || mailConfig.smtpPort, 10) : existing.smtpPort,
        smtpUser: mailConfig.smtp?.user !== undefined ? mailConfig.smtp.user : mailConfig.smtpUser !== undefined ? mailConfig.smtpUser : existing.smtpUser,
        smtpPass: mailConfig.smtp?.pass && !mailConfig.smtp.pass.includes('••••') ? mailConfig.smtp.pass : mailConfig.smtpPass && !mailConfig.smtpPass.includes('••••') ? mailConfig.smtpPass : existing.smtpPass,
        smtpSecure: mailConfig.smtp?.secure !== undefined ? Boolean(mailConfig.smtp.secure) : mailConfig.smtpSecure !== undefined ? Boolean(mailConfig.smtpSecure) : existing.smtpSecure,
        senderEmail: mailConfig.fromEmail || mailConfig.senderEmail || existing.senderEmail,
        defaultRecipientEmail: mailConfig.defaultRecipient || mailConfig.defaultRecipientEmail || existing.defaultRecipientEmail,
      };
    }

    console.log('[Notification Settings Updated]:', {
      telegramNotifyEnabled: notificationSettings.telegramNotifyEnabled,
      emailNotifyEnabled: notificationSettings.emailNotifyEnabled,
      hasBotToken: !!notificationSettings.telegramBotToken,
      triggers: notificationSettings.notificationTriggers,
    });

    return res.json({
      success: true,
      message: 'Notification, event matrix triggers, and email settings updated successfully',
      settings: {
        telegramNotifyEnabled: notificationSettings.telegramNotifyEnabled,
        emailNotifyEnabled: notificationSettings.emailNotifyEnabled,
        notificationTriggers: notificationSettings.notificationTriggers,
      },
    });
  } catch (error: any) {
    console.error('Update notification settings error:', error);
    res.status(500).json({ error: error.message || 'Failed to update notification settings' });
  }
};

app.post('/api/notifications/settings', handleUpdateSettings);
app.put('/api/notifications/settings', handleUpdateSettings);

// -------------------------------------------------------------
// PER-USER SETTINGS STORE & APIS (ใครตั้งค่าคนนั้น)
// -------------------------------------------------------------
const perUserSettingsStore: Record<string, any> = {
  'USR-SUPERADMIN': {
    userId: 'USR-SUPERADMIN',
    theme: 'light',
    language: 'th',
    alertSoundEnabled: true,
    pollingIntervalSeconds: 15,
    autoRefresh: true,
    defaultViewMode: 'table',
    telegramNotifyEnabled: true,
    personalTelegramChatId: '',
    emailNotifyEnabled: true,
    personalEmail: 'superadmin@fba.kmutnb.ac.th',
    notificationTriggers: {
      onDeviceDown: true,
      onLatencyCritical: true,
      onApOverload: true,
      onUserLogin: true,
      onConfigChange: true,
      onDeviceControl: true,
    },
    latencyThresholds: { warning: 45, critical: 120 },
    packetLossThreshold: 5,
    apClientThreshold: 35,
  },
  'USR-000': {
    userId: 'USR-000',
    theme: 'dark',
    language: 'th',
    alertSoundEnabled: true,
    pollingIntervalSeconds: 30,
    autoRefresh: true,
    defaultViewMode: 'table',
    telegramNotifyEnabled: true,
    personalTelegramChatId: '',
    emailNotifyEnabled: true,
    personalEmail: 's6706022511022@email.kmutnb.ac.th',
    notificationTriggers: {
      onDeviceDown: true,
      onLatencyCritical: true,
      onApOverload: true,
      onUserLogin: false,
      onConfigChange: true,
      onDeviceControl: true,
    },
    latencyThresholds: { warning: 40, critical: 100 },
    packetLossThreshold: 5,
    apClientThreshold: 30,
  },
  'USR-001': {
    userId: 'USR-001',
    theme: 'light',
    language: 'th',
    alertSoundEnabled: true,
    pollingIntervalSeconds: 30,
    autoRefresh: true,
    defaultViewMode: 'grid',
    telegramNotifyEnabled: true,
    personalTelegramChatId: '',
    emailNotifyEnabled: true,
    personalEmail: 'somchai.p@fba.kmutnb.ac.th',
    notificationTriggers: {
      onDeviceDown: true,
      onLatencyCritical: true,
      onApOverload: false,
      onUserLogin: false,
      onConfigChange: true,
      onDeviceControl: true,
    },
    latencyThresholds: { warning: 50, critical: 150 },
    packetLossThreshold: 10,
    apClientThreshold: 40,
  },
};

app.get('/api/users/:userId/settings', (req: Request, res: Response) => {
  const { userId } = req.params;
  const userSettings = perUserSettingsStore[userId] || null;
  res.json({ success: true, settings: userSettings });
});

app.post('/api/users/:userId/settings', (req: Request, res: Response) => {
  const { userId } = req.params;
  const updates = req.body;
  perUserSettingsStore[userId] = {
    ...(perUserSettingsStore[userId] || { userId }),
    ...updates,
    userId,
    updatedAt: new Date().toISOString(),
  };
  console.log(`[Per-User Settings Saved] for user ${userId}:`, perUserSettingsStore[userId]);
  res.json({
    success: true,
    message: `บันทึกการตั้งค่าสำหรับ User ${userId} สำเร็จ`,
    settings: perUserSettingsStore[userId],
  });
});

app.get('/api/users-settings', (_req: Request, res: Response) => {
  res.json({ success: true, allSettings: perUserSettingsStore });
});

// -------------------------------------------------------------
// TELEGRAM BOT API DISPATCH HELPER
// -------------------------------------------------------------
async function dispatchTelegramMessage(options: {
  text: string;
  chatIds?: string[];
  botToken?: string;
}): Promise<{ success: boolean; error?: string; targetCount: number; details?: any }> {
  const token = (options.botToken || notificationSettings.telegramBotToken || '').trim();
  if (!token) {
    return {
      success: false,
      error: 'ยังไม่ได้ตั้งค่า TELEGRAM_BOT_TOKEN ในเซิร์ฟเวอร์ (สร้าง Bot ผ่าน @BotFather แล้วกำหนดค่าใน Environment)',
      targetCount: 0,
    };
  }

  // Gather unique valid Telegram Chat IDs (numeric user/group IDs like 123456789, -1001234567890, or @channelusername)
  const rawIds = [
    ...(options.chatIds || []),
    ...(options.chatIds && options.chatIds.length > 0 ? [] : [notificationSettings.telegramDefaultChatId]),
  ];

  // Also check any saved personalTelegramChatId from perUserSettingsStore if none provided
  if (rawIds.filter(Boolean).length === 0) {
    Object.values(perUserSettingsStore).forEach((s: any) => {
      if (s?.telegramNotifyEnabled !== false && s?.personalTelegramChatId) {
        rawIds.push(String(s.personalTelegramChatId));
      }
    });
  }

  const validChatIds = Array.from(
    new Set(
      rawIds
        .map(id => String(id || '').trim())
        .filter(id => id.length > 0 && (/^-?\d+$/.test(id) || id.startsWith('@')))
    )
  );

  if (validChatIds.length === 0) {
    return {
      success: false,
      error: 'กรุณาระบุ Telegram Chat ID (ตัวเลข เช่น 123456789 หรือ Group ID เช่น -100...)',
      targetCount: 0,
    };
  }

  try {
    const apiUrl = `https://api.telegram.org/bot${token}/sendMessage`;
    const results = await Promise.all(
      validChatIds.map(async chatId => {
        const resp = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: options.text,
            disable_web_page_preview: true,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        return {
          chatId,
          ok: resp.ok && data.ok !== false,
          status: resp.status,
          description: data.description,
          data,
        };
      })
    );

    const succeeded = results.filter(r => r.ok);
    const failed = results.filter(r => !r.ok);

    if (succeeded.length === 0) {
      const firstErr = failed[0];
      return {
        success: false,
        error: firstErr?.description || `Telegram API responded with HTTP ${firstErr?.status || 400}`,
        targetCount: 0,
        details: results,
      };
    }

    return {
      success: true,
      targetCount: succeeded.length,
      details: results,
    };
  } catch (err: any) {
    console.error('Error calling Telegram Bot API:', err);
    return {
      success: false,
      error: err.message || 'Network error reaching Telegram Bot API',
      targetCount: 0,
    };
  }
}

// -------------------------------------------------------------
// EMAIL DISPATCH HELPER (API or SMTP)
// -------------------------------------------------------------
async function dispatchEmailMessage(options: {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}): Promise<{ success: boolean; error?: string; details?: any }> {
  const { mailConfig } = notificationSettings;
  const toRecipients = Array.isArray(options.to) ? options.to.filter(Boolean) : [options.to].filter(Boolean);

  if (toRecipients.length === 0) {
    if (mailConfig.defaultRecipientEmail) {
      toRecipients.push(mailConfig.defaultRecipientEmail);
    } else {
      return { success: false, error: 'No email recipient specified' };
    }
  }

  const sender = mailConfig.senderEmail || 'fba-noc-alert@kmutnb.ac.th';

  // 1. Email API Service (Resend / SendGrid / Custom)
  if (mailConfig.serviceType === 'api') {
    if (!mailConfig.apiKey) {
      // Graceful logging if API Key not yet supplied
      console.warn('[Email API Notice]: No API Key configured yet. Email dispatch simulated.');
      return {
        success: false,
        error: 'Email API Key is not configured in Notification & Mail Settings',
        details: { simulated: true, recipients: toRecipients },
      };
    }

    try {
      if (mailConfig.apiProvider === 'resend') {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${mailConfig.apiKey}`,
          },
          body: JSON.stringify({
            from: sender.includes('<') ? sender : `FBA Network NOC <${sender}>`,
            to: toRecipients,
            subject: options.subject,
            html: options.html,
            text: options.text || options.subject,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return { success: false, error: data.message || `Resend API returned HTTP ${resp.status}`, details: data };
        }
        return { success: true, details: data };
      } else if (mailConfig.apiProvider === 'sendgrid') {
        const resp = await fetch('https://api.sendgrid.com/v3/mail/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${mailConfig.apiKey}`,
          },
          body: JSON.stringify({
            personalizations: [{ to: toRecipients.map(e => ({ email: e })) }],
            from: { email: sender },
            subject: options.subject,
            content: [{ type: 'text/html', value: options.html }],
          }),
        });
        if (!resp.ok) {
          const text = await resp.text();
          return { success: false, error: `SendGrid returned HTTP ${resp.status}: ${text}` };
        }
        return { success: true };
      } else {
        // Custom Webhook or other API provider
        const apiUrl = mailConfig.apiUrl || 'https://api.resend.com/emails';
        const resp = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${mailConfig.apiKey}`,
          },
          body: JSON.stringify({
            to: toRecipients,
            from: sender,
            subject: options.subject,
            html: options.html,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        return { success: resp.ok, details: data };
      }
    } catch (apiErr: any) {
      console.error('Email API Dispatch Error:', apiErr);
      return { success: false, error: apiErr.message || 'Error communicating with Email API' };
    }
  }

  // 2. SMTP Transport via Nodemailer
  try {
    if (!mailConfig.smtpHost) {
      return { success: false, error: 'SMTP Host is not configured' };
    }

    const transporter = nodemailer.createTransport({
      host: mailConfig.smtpHost,
      port: mailConfig.smtpPort || 587,
      secure: mailConfig.smtpSecure || mailConfig.smtpPort === 465,
      auth: mailConfig.smtpUser
        ? {
            user: mailConfig.smtpUser,
            pass: mailConfig.smtpPass,
          }
        : undefined,
      tls: {
        rejectUnauthorized: false,
      },
    });

    const info = await transporter.sendMail({
      from: `"${sender.split('@')[0]}" <${sender}>`,
      to: toRecipients.join(', '),
      subject: options.subject,
      text: options.text || options.subject,
      html: options.html,
    });

    return { success: true, details: { messageId: info.messageId } };
  } catch (smtpErr: any) {
    console.error('SMTP Dispatch Error:', smtpErr);
    return { success: false, error: smtpErr.message || 'Failed to send via SMTP relay' };
  }
}

// -------------------------------------------------------------
// UNIFIED NOTIFICATION DISPATCH API (TELEGRAM + EMAIL)
// -------------------------------------------------------------
app.post('/api/notifications/dispatch', async (req: Request, res: Response) => {
  try {
    const {
      title,
      message,
      severity = 'warning',
      deviceId,
      deviceName,
      telegramChatIds,
      recipientEmails,
      event = 'telemetry_alert',
      forceDispatch = false,
    } = req.body;

    // Check if this specific trigger is disabled in matrix
    if (!forceDispatch && notificationSettings.notificationTriggers) {
      const triggers = notificationSettings.notificationTriggers;
      if (event === 'device_offline' && triggers.onDeviceDown === false) {
        return res.json({ success: false, skipped: true, message: 'Device Offline trigger is disabled in settings' });
      }
      if (event === 'latency_spike' && triggers.onLatencyCritical === false) {
        return res.json({ success: false, skipped: true, message: 'Latency Spike trigger is disabled in settings' });
      }
      if (event === 'ap_overload' && triggers.onApOverload === false) {
        return res.json({ success: false, skipped: true, message: 'AP Overload trigger is disabled in settings' });
      }
      if (event === 'device_control' && triggers.onDeviceControl === false && triggers.onConfigChange === false) {
        return res.json({ success: false, skipped: true, message: 'Device Control trigger is disabled in settings' });
      }
      if (event === 'login_audit' && triggers.onUserLogin === false) {
        return res.json({ success: false, skipped: true, message: 'Login Audit trigger is disabled in settings' });
      }
    }

    const timestamp = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
    const severityIcons: Record<string, string> = {
      disaster: '🚨 [CRITICAL DISASTER]',
      high: '🔴 [HIGH ALERT]',
      warning: '⚠️ [WARNING ALERT]',
      average: '⚡ [TELEMETRY NOTICE]',
      info: 'ℹ️ [INFO NOTICE]',
    };

    const prefix = severityIcons[severity] || '🔔 [FBA NOC]';
    const formattedTelegramText = `${prefix}\n` +
      `📌 หัวข้อ: ${title || 'แจ้งเตือนสถานะเครือข่าย'}\n` +
      (deviceName ? `📡 อุปกรณ์: ${deviceName} (${deviceId || '-'})\n` : '') +
      `📝 รายละเอียด: ${message || 'พบเหตุการณ์ผิดปกติในระบบเครือข่าย'}\n` +
      `🏢 คณะบริหารธุรกิจ มจพ. (KMUTNB)\n` +
      `🕒 เวลา: ${timestamp}`;

    const htmlEmail = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; background: #ffffff;">
        <div style="background: #1e3a8a; padding: 20px; color: #ffffff; text-align: left;">
          <h2 style="margin: 0; font-size: 18px; font-weight: bold; letter-spacing: 0.5px;">KMUTNB FBA // Network Operations Center</h2>
          <p style="margin: 4px 0 0 0; font-size: 12px; color: #93c5fd;">Faculty of Business Administration - Automated Telemetry Alert</p>
        </div>
        <div style="padding: 24px;">
          <div style="display: inline-block; padding: 4px 10px; font-size: 12px; font-weight: bold; text-transform: uppercase; background: ${
            severity === 'disaster' || severity === 'high' ? '#fee2e2; color: #991b1b;' : '#fef3c7; color: #92400e;'
          } margin-bottom: 16px;">
            ${severity.toUpperCase()} ALERT
          </div>
          <h3 style="margin: 0 0 12px 0; font-size: 18px; color: #0f172a;">${title || 'แจ้งเตือนสถานะอุปกรณ์เครือข่าย'}</h3>
          <p style="color: #334155; font-size: 14px; line-height: 1.6; margin: 0 0 16px 0;">
            ${message}
          </p>
          ${
            deviceName
              ? `<div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; margin-bottom: 16px; font-family: monospace; font-size: 12px;">
                  <div><strong>Device Name:</strong> ${deviceName}</div>
                  ${deviceId ? `<div><strong>Device ID:</strong> ${deviceId}</div>` : ''}
                  <div><strong>Event Type:</strong> ${event}</div>
                  <div><strong>Reported At:</strong> ${timestamp}</div>
                </div>`
              : ''
          }
          <p style="font-size: 12px; color: #64748b; margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 12px;">
            ระบบนี้เป็นข้อความอัตโนมัติจากศูนย์เฝ้าระวังเครือข่าย คณะบริหารธุรกิจ มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ (KMUTNB FBA NOC)
          </p>
        </div>
      </div>
    `;

    // 1. Dispatch Telegram Bot API
    let telegramResult = { success: false, message: 'Telegram notifications disabled' };
    if (notificationSettings.telegramNotifyEnabled) {
      const tgRes = await dispatchTelegramMessage({
        text: formattedTelegramText,
        chatIds: telegramChatIds,
      });
      telegramResult = {
        success: tgRes.success,
        message: tgRes.success
          ? `Telegram Message sent to ${tgRes.targetCount} chat(s)`
          : tgRes.error || 'Failed to dispatch Telegram message',
      };
    }

    // 2. Dispatch Email
    let emailResult = { success: false, message: 'Email notifications disabled' };
    if (notificationSettings.emailNotifyEnabled) {
      const emailRes = await dispatchEmailMessage({
        to: recipientEmails || notificationSettings.mailConfig.defaultRecipientEmail,
        subject: `[FBA NOC] ${prefix} - ${title || 'Network Alert'}`,
        html: htmlEmail,
        text: formattedTelegramText,
      });
      emailResult = {
        success: emailRes.success,
        message: emailRes.success ? 'Email dispatched successfully' : emailRes.error || 'Failed to dispatch Email',
      };
    }

    console.log('[Notification Dispatch Completed]:', { telegram: telegramResult, email: emailResult });

    return res.json({
      success: telegramResult.success || emailResult.success,
      channels: {
        telegram: telegramResult,
        email: emailResult,
      },
      timestamp,
    });
  } catch (error: any) {
    console.error('Unified notification dispatch error:', error);
    res.status(500).json({ error: error.message || 'Error processing unified notification dispatch' });
  }
});

// TEST TELEGRAM BOT API
app.post('/api/notifications/test-telegram', async (req: Request, res: Response) => {
  try {
    const { botToken, targetChatId, message } = req.body;
    const chatId = (targetChatId || notificationSettings.telegramDefaultChatId || '').trim();

    if (!chatId) {
      return res.status(400).json({
        success: false,
        error: 'กรุณาระบุ Telegram Chat ID ก่อนทดสอบการส่งข้อความ',
      });
    }

    const testMessage =
      message ||
      `🧪 [KMUTNB FBA NOC] การทดสอบระบบแจ้งเตือน Telegram Bot API\n` +
        `✅ ระบบเชื่อมต่อกับ Telegram Bot สำเร็จแล้ว!\n` +
        `📡 เครือข่าย: Faculty of Business Administration\n` +
        `🕒 เวลาทดสอบ: ${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`;

    const result = await dispatchTelegramMessage({
      text: testMessage,
      chatIds: [chatId],
      botToken,
    });

    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: result.error || 'ไม่สามารถส่งข้อความผ่าน Telegram Bot API ได้',
        details: result.details,
      });
    }

    return res.json({
      success: true,
      message: `ส่งข้อความทดสอบไปยัง Telegram Chat ID: ${chatId} สำเร็จแล้ว`,
      details: result.details,
    });
  } catch (error: any) {
    console.error('Test Telegram error:', error);
    res.status(500).json({ success: false, error: error.message || 'Error executing test Telegram push' });
  }
});

// TEST EMAIL SENDING (API or SMTP)
app.post('/api/notifications/test-email', async (req: Request, res: Response) => {
  try {
    const { recipientEmail, mailConfig } = req.body;
    const targetEmail = recipientEmail || notificationSettings.mailConfig.defaultRecipientEmail;

    if (!targetEmail) {
      return res.status(400).json({
        success: false,
        error: 'Recipient email is required for test send',
      });
    }

    // Temporary override settings if provided in test request
    if (mailConfig) {
      notificationSettings.mailConfig = {
        ...notificationSettings.mailConfig,
        ...mailConfig,
      };
    }

    const testSubject = '🧪 [KMUTNB FBA NOC] ทดสอบการส่งอีเมลแจ้งเตือนระบบเครือข่าย';
    const testHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; background: #ffffff;">
        <div style="background: #1e3a8a; padding: 20px; color: #ffffff;">
          <h2 style="margin: 0; font-size: 18px;">KMUTNB FBA // Network Operations Center</h2>
          <p style="margin: 4px 0 0 0; font-size: 12px; color: #93c5fd;">Test Email Notification Service</p>
        </div>
        <div style="padding: 24px;">
          <div style="padding: 10px; background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; font-size: 13px; font-weight: bold; margin-bottom: 16px;">
            ✅ การส่งอีเมลแจ้งเตือนเชื่อมต่อสำเร็จแล้ว (Test Success)
          </div>
          <p style="color: #334155; font-size: 14px; line-height: 1.6;">
            อีเมลฉบับนี้ส่งขึ้นเพื่อตรวจสอบความถูกต้องของระบบแจ้งเตือนอัตโนมัติ (Email Alert Relay) 
            สำหรับเฝ้าระวังอุปกรณ์ Switch, Router และ Wireless Access Points ของคณะบริหารธุรกิจ มจพ.
          </p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; font-family: monospace; font-size: 12px; color: #475569;">
            <div><strong>Recipient:</strong> ${targetEmail}</div>
            <div><strong>Mode:</strong> ${notificationSettings.mailConfig.serviceType.toUpperCase()}</div>
            <div><strong>Timestamp:</strong> ${new Date().toISOString()}</div>
          </div>
        </div>
      </div>
    `;

    const result = await dispatchEmailMessage({
      to: targetEmail,
      subject: testSubject,
      html: testHtml,
    });

    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: result.error || 'Failed to send test email',
        details: result.details,
      });
    }

    return res.json({
      success: true,
      message: `ส่งอีเมลทดสอบไปยัง ${targetEmail} สำเร็จแล้ว`,
      details: result.details,
    });
  } catch (error: any) {
    console.error('Test Email error:', error);
    res.status(500).json({ success: false, error: error.message || 'Error executing test email' });
  }
});

// Telegram quick notify endpoint
app.post('/api/telegram/notify', async (req: Request, res: Response) => {
  try {
    const { message, user, role, method, chatIds } = req.body;
    const formattedMessage =
      message ||
      `🔔 [FBA NOC] มีการเข้าสู่ระบบเครือข่าย\n👤 ผู้ใช้งาน: ${user || 'ไม่ระบุ'}\n🛡️ บทบาท: ${role || 'Staff'}\n🔑 ช่องทาง: ${method || 'Password Authentication'}\n🕒 เวลา: ${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`;

    console.log('[Security Audit Login Event]:', formattedMessage);

    if (notificationSettings.telegramBotToken) {
      await dispatchTelegramMessage({
        text: formattedMessage,
        chatIds,
      });
    }

    return res.json({
      success: true,
      message: 'Audit notification logged and dispatched via Telegram',
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error processing notification' });
  }
});

// TRIGGER TEST FOR SPECIFIC MATRIX EVENT
app.post('/api/notifications/test-matrix-trigger', async (req: Request, res: Response) => {
  try {
    const { triggerType, deviceName = 'SW-CORE-01 (Building A)', deviceId = 'SW-01' } = req.body;
    let title = '';
    let message = '';
    let severity = 'warning';

    switch (triggerType) {
      case 'device_offline':
        title = '🚨 [ทดสอบ] อุปกรณ์ตัดการเชื่อมต่อ (Device Offline)';
        message = `อุปกรณ์ Switch หลัก ${deviceName} ขาดการตอบสนอง ICMP Ping Timed out (ทดสอบระบบแจ้งเตือนความปลอดภัย)`;
        severity = 'disaster';
        break;
      case 'latency_spike':
        title = '⚠️ [ทดสอบ] ค่าความหน่วงเครือข่ายวิกฤต (Latency Spike)';
        message = `อุปกรณ์ ${deviceName} มีค่า Ping Latency พุ่งสูงถึง 148.5 ms (เกินเกณฑ์ Critical 50 ms)`;
        severity = 'high';
        break;
      case 'ap_overload':
        title = '📶 [ทดสอบ] ผู้ใช้งาน Access Point หนาแน่น (AP Overload)';
        message = `จุดกระจายสัญญาณ ${deviceName} มีเครื่องลูกข่ายเชื่อมต่อ 58 เครื่อง (เกินเกณฑ์ความจุ AP)`;
        severity = 'high';
        break;
      case 'device_control':
        title = '⚙️ [ทดสอบ] สั่งการอุปกรณ์ / รีบูต (Device Control)';
        message = `มีการสั่งการ Soft Reboot หรือเปิด/ปิดพอร์ตบนอุปกรณ์ ${deviceName} โดย Superadmin`;
        severity = 'warning';
        break;
      case 'login_audit':
        title = '👤 [ทดสอบ] ตรวจสอบการเข้าสู่ระบบ (Login Audit)';
        message = `ผู้ใช้งาน Superadmin เข้าสู่ระบบควบคุม NOC FBA KMUTNB สำเร็จ`;
        severity = 'info';
        break;
      default:
        title = '🔔 [ทดสอบ] การแจ้งเตือนระบบเครือข่าย';
        message = `ทดสอบการส่งสัญญาณแจ้งเตือนอัตโนมัติจากศูนย์เฝ้าระวังเครือข่าย FBA NOC`;
        severity = 'warning';
        break;
    }

    const timestamp = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
    const formattedTelegramText = `${title}\n` +
      `📡 อุปกรณ์: ${deviceName}\n` +
      `📝 รายละเอียด: ${message}\n` +
      `🏢 คณะบริหารธุรกิจ มจพ. (KMUTNB)\n` +
      `🕒 เวลา: ${timestamp}`;

    const { chatIds } = req.body;
    let telegramResult = { success: false, message: 'Telegram disabled or TELEGRAM_BOT_TOKEN not configured' };
    if (notificationSettings.telegramNotifyEnabled && notificationSettings.telegramBotToken) {
      const tgRes = await dispatchTelegramMessage({
        text: formattedTelegramText,
        chatIds,
      });
      telegramResult = {
        success: tgRes.success,
        message: tgRes.success ? 'ส่งข้อความแจ้งเตือนทดสอบเข้า Telegram เรียบร้อยแล้ว' : tgRes.error || 'Failed to dispatch Telegram message',
      };
    }

    return res.json({
      success: telegramResult.success,
      triggerType,
      title,
      message,
      telegramResult,
      timestamp,
    });
  } catch (err: any) {
    console.error('Test matrix trigger error:', err);
    res.status(500).json({ success: false, error: err.message || 'Error processing test trigger' });
  }
});

// Mounting Vite in development or static files in production
async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'disable-vite-hmr-websocket',
          enforce: 'post',
          transform(code: string, id: string) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code.replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR WebSocket connection disabled when server.hmr is false */'
              );
            }
            return null;
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Running on http://0.0.0.0:${PORT} (Node env: ${process.env.NODE_ENV || 'development'})`);
  });
}

startServer().catch(err => {
  console.error('[Server] Failed to start:', err);
  process.exit(1);
});
