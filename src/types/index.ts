export type DeviceType = 'Switch' | 'Router' | 'Access Point' | 'Firewall' | 'Server';

export type DeviceStatus = 'up' | 'down' | 'warning';

export type SeverityLevel = 'critical' | 'warning' | 'recovery' | 'info' | 'average' | 'high' | 'disaster';

export type LogCategory = 'event' | 'notification' | 'access';

export type UserRole = 'Admin' | 'User';

export interface DevicePort {
  portNumber: number;
  name: string;
  status: 'up' | 'down' | 'disabled';
  speed: string;
  vlan: number;
  poeWatts?: number;
}

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  ipAddress: string;
  monitorProtocol?: 'icmp' | 'snmp_v2c' | 'snmp_v3' | 'api';
  snmpPort?: number;
  macAddress: string;
  model: string;
  serialNumber: string;
  firmware: string;
  building: string;
  floor: string;
  location: string;
  status: DeviceStatus;
  responseTime: number; // in ms
  uptime: string;
  uptimeSeconds: number;
  lastChecked: string;
  traffic: {
    in: number; // Mbps
    out: number; // Mbps
  };
  cpuUsage: number; // %
  memoryUsage: number; // %
  storageUsage: number; // %
  temperature: number; // °C
  ports: DevicePort[];
}

export interface IncidentTimelineEvent {
  time: string;
  title: string;
  description: string;
  type: 'normal' | 'anomaly' | 'trigger' | 'action' | 'recovery';
}

export interface MetricTriggerDetail {
  metricName: string;
  threshold: string;
  actualValue: string;
  unit?: string;
  status: 'normal' | 'exceeded' | 'warning' | 'critical';
}

export interface NotificationAlert {
  id: string;
  deviceId: string;
  deviceName: string;
  deviceType: DeviceType;
  ipAddress: string;
  building: string;
  location: string;
  message: string;
  severity: SeverityLevel;
  alertType?: 'down' | 'warning' | 'recovery' | 'info';
  status: 'read' | 'unread';
  createdAt: string;
  details?: string;
  // Incident root cause & day timeline analysis
  rootCause?: string;
  rootCauseEn?: string;
  detectionMethod?: string;
  triggerMetric?: MetricTriggerDetail;
  secondaryMetrics?: MetricTriggerDetail[];
  incidentTimeline?: IncidentTimelineEvent[];
  userImpact?: string;
  recommendedAction?: string;
}

export interface LogEntry {
  id: string;
  category?: LogCategory;
  channel?: string;
  deviceId?: string;
  deviceName?: string;
  user: string;
  actionType: string;
  description: string;
  result: 'success' | 'failed' | 'pending';
  status?: string;
  timestamp: string;
  ipAddress?: string;
  details?: string;
}

export interface User {
  id: string;
  username?: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  status: 'active' | 'suspended' | 'inactive';
  lastActivity: string;
  lastLogin?: string;
  avatarUrl?: string;
  department: string;
  authProvider?: 'email' | 'telegram';
  telegramChatId?: string; // Telegram Chat ID (numeric user ID or -100... group ID)
  telegramUsername?: string;
  telegramBoundAt?: string;
  notificationEmail?: string;
  phone?: string;
  userSettings?: UserSettings;
  notifyPreferences?: {
    telegram: boolean;
    email: boolean;
    sound: boolean;
  };
  permissions: {
    canControlDevices: boolean;
    canManageUsers: boolean;
    canEditSettings: boolean;
    canViewLogs: boolean;
  };
}

export interface UserSettings {
  userId: string;
  theme: 'dark' | 'light' | 'system';
  language: 'th' | 'en';
  alertSoundEnabled: boolean;
  soundVolume?: number;
  pollingIntervalSeconds: number;
  autoRefresh: boolean;
  defaultViewMode: 'table' | 'grid';
  // Notification channels for this specific user
  telegramNotifyEnabled: boolean;
  personalTelegramChatId?: string;
  emailNotifyEnabled: boolean;
  personalEmail?: string;
  // Notification subscriptions (events this user wants to receive)
  notificationTriggers: {
    onDeviceDown: boolean;
    onDeviceWarning?: boolean;
    onLatencyCritical: boolean;
    onApOverload: boolean;
    onUserLogin: boolean;
    onConfigChange?: boolean;
    onDeviceControl?: boolean;
  };
  // Telemetry threshold preferences
  latencyThresholds: {
    warning: number;
    critical: number;
  };
  packetLossThreshold: number;
  apClientThreshold: number;
  updatedAt?: string;
}

export type WallMaterial = 'concrete' | 'brick' | 'wood' | 'drywall' | 'glass' | 'metal';

export interface FloorWall {
  id: string;
  x1: number; // percentage 0-100
  y1: number; // percentage 0-100
  x2: number; // percentage 0-100
  y2: number; // percentage 0-100
  material: WallMaterial;
  label?: string;
}

export interface AccessPoint {
  id: string;
  name: string;
  building: string;
  floor: string;
  location: string;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  signalStrength: number; // dBm (-30 to -90)
  txPowerDbm?: number; // Transmit power in dBm (default 20)
  status: DeviceStatus;
  clientsCount: number;
  channel: number;
  frequency: '2.4GHz' | '5GHz' | '6GHz';
  ipAddress: string;
  model: string;
  coverageRadius: number; // in percentage relative to plan
}

export interface FloorRoom {
  id: string;
  name: string;
  nameEn?: string;
  vlan?: number;
  capacity?: number;
  description?: string;
  x: number; // percentage (0 - 100)
  y: number; // percentage (0 - 100)
  width: number; // percentage (0 - 100)
  height: number; // percentage (0 - 100)
}

export interface Building {
  id: string;
  name: string;
  thaiName: string;
  floors: string[];
  totalDevices: number;
  apCount: number;
  floorPlanImages?: Record<string, string>; // floorName -> image URL or base64
  floorRooms?: Record<string, FloorRoom[]>; // floorName -> list of rooms
  floorWalls?: Record<string, FloorWall[]>; // floorName -> list of wall segments with materials
  floorWidthMeters?: Record<string, number>; // floorName -> real-world width in meters
}

export interface SystemSettings {
  facultyName: string;
  facultyNameEn: string;
  departmentName: string;
  pollingIntervalSeconds: number;
  autoRefresh: boolean;
  theme: 'dark' | 'light' | 'system';
  accentColor: string;
  emailAlertsEnabled: boolean;
  alertSoundEnabled: boolean;
  minAlertSeverity: SeverityLevel;
  pingTimeoutMs: number;
  cpuThresholdPercent: number;
  packetLossThresholdPercent: number;
  defaultViewMode: 'table' | 'grid';
  language: 'th' | 'en';
  // Thresholds
  latencyThresholds?: {
    warning: number;
    critical: number;
  };
  packetLossThreshold?: number;
  apClientThreshold?: number;
  // Telegram Bot API & Email Notifications
  telegramNotifyEnabled?: boolean;
  emailNotifyEnabled?: boolean;
  telegramConfig?: {
    enabled?: boolean;
    botUsername?: string;
    defaultChatId?: string;
  };
  mailConfig?: {
    serviceType?: 'api' | 'smtp';
    provider?: 'smtp' | 'resend' | 'sendgrid' | 'postmark';
    apiProvider?: 'resend' | 'sendgrid' | 'brevo' | 'custom';
    apiKey?: string;
    apiUrl?: string;
    smtpHost?: string;
    smtpPort?: number;
    smtpUser?: string;
    smtpPass?: string;
    smtpSecure?: boolean;
    fromName?: string;
    fromEmail?: string;
    senderEmail?: string;
    defaultRecipient?: string;
    defaultRecipientEmail?: string;
    smtp?: {
      host?: string;
      port?: number;
      secure?: boolean;
      user?: string;
      pass?: string;
    };
  };
  notificationTriggers?: {
    onDeviceDown: boolean;
    onDeviceWarning?: boolean;
    onLatencyCritical?: boolean;
    onApOverload?: boolean;
    onUserLogin: boolean;
    onConfigChange?: boolean;
    onDeviceControl?: boolean;
  };
}

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
  timestamp: number;
}
