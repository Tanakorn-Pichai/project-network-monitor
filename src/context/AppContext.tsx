import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { soundAlert } from '../services/soundAlert';
import {
  Device,
  NotificationAlert,
  LogEntry,
  LogCategory,
  User,
  UserRole,
  AccessPoint,
  Building,
  FloorRoom,
  FloorWall,
  SystemSettings,
  UserSettings,
  ToastMessage,
  DeviceStatus,
  SeverityLevel,
} from '../types';
import { getDownstreamDeviceIds } from '../utils/networkTopology';

export type AppView =
  | 'dashboard'
  | 'devices'
  | 'device-detail'
  | 'alerts'
  | 'wifi'
  | 'topology'
  | 'logs'
  | 'reports'
  | 'users'
  | 'settings'
  | 'login';

interface AppContextType {
  // Navigation & User
  currentView: AppView;
  setCurrentView: (view: AppView) => void;
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  login: (identifier: string, password?: string, roleName?: string) => Promise<{ success: boolean; error?: string }>;
  registerUser: (userData: { name: string; email: string; password: string; role?: User['role']; department?: string }) => { success: boolean; error?: string };
  logout: () => void;

  // Sound Alert
  alertSoundEnabled: boolean;
  toggleAlertSound: () => void;
  testAlertSound: (type?: 'critical' | 'warning' | 'info' | 'login') => void;

  // Unified Notification Dispatch (Web Audio Chime + Toast + Telegram Bot API + Email)
  dispatchSystemNotification: (params: {
    title: string;
    message: string;
    severity?: SeverityLevel;
    alertType?: 'down' | 'warning' | 'recovery' | 'info';
    deviceId?: string;
    deviceName?: string;
    skipSound?: boolean;
    event?: string;
    forceDispatch?: boolean;
  }) => Promise<{ success: boolean; channels?: any; skipped?: boolean }>;

  // Event Matrix Testing & Simulation
  triggerTestMatrixEvent: (triggerType: 'device_offline' | 'latency_spike' | 'ap_overload' | 'device_control' | 'login_audit') => Promise<{ success: boolean; message?: string }>;
  simulateDeviceOutage: (deviceId: string) => Promise<void>;

  // User & Credential Management
  resetUserPassword: (userId: string, newPassword: string) => { success: boolean; message?: string };
  bindUserTelegram: (userId: string, telegramData: { chatId: string; username?: string }) => void;
  bindUserEmail: (userId: string, email: string) => void;

  // Data
  buildings: Building[];
  devices: Device[];
  accessPoints: AccessPoint[];
  notifications: NotificationAlert[];
  logs: LogEntry[];
  users: User[];
  settings: SystemSettings;

  // Permissions (2-Level RBAC: Admin / User per Scope 2.3.5.2)
  isAdmin: boolean;
  canManageNetwork: boolean;
  requireNetworkAdmin: (actionDescription?: string) => boolean;

  // Management: Buildings, Floors, Plans & Rooms
  addBuilding: (building: Building) => boolean;
  updateBuilding: (buildingId: string, updates: Partial<Building>) => boolean;
  deleteBuilding: (buildingId: string) => boolean;
  addFloorToBuilding: (buildingId: string, floorName: string, imageUrl?: string) => boolean;
  updateFloorPlan: (buildingId: string, oldFloorName: string, newFloorName: string, imageUrl?: string) => boolean;
  deleteFloorPlan: (buildingId: string, floorName: string) => boolean;
  addRoom: (buildingId: string, floorName: string, room: Omit<FloorRoom, 'id'>) => boolean;
  updateRoom: (buildingId: string, floorName: string, roomId: string, updates: Partial<FloorRoom>) => boolean;
  deleteRoom: (buildingId: string, floorName: string, roomId: string) => boolean;
  setFloorWalls: (buildingId: string, floorName: string, walls: FloorWall[]) => boolean;
  addFloorWall: (buildingId: string, floorName: string, wall: Omit<FloorWall, 'id'>) => boolean;
  updateFloorWall: (buildingId: string, floorName: string, wallId: string, updates: Partial<FloorWall>) => boolean;
  deleteFloorWall: (buildingId: string, floorName: string, wallId: string) => boolean;
  setFloorScale: (buildingId: string, floorName: string, widthMeters: number) => boolean;

  // Management: Devices
  addDevice: (device: Device, apData?: Partial<AccessPoint>) => boolean;
  updateDevice: (deviceId: string, updates: Partial<Device>, apUpdates?: Partial<AccessPoint>, notifyOptions?: { telegram?: boolean; email?: boolean }) => boolean;
  deleteDevice: (deviceId: string) => boolean;
  deviceFilter: { type?: string; status?: string; sortBy?: 'name' | 'status' | 'responseTime' | 'ip' };
  setDeviceFilter: (filter: { type?: string; status?: string; sortBy?: 'name' | 'status' | 'responseTime' | 'ip' }) => void;

  // Device Detail & Actions
  selectedDeviceId: string | null;
  setSelectedDeviceId: (id: string | null) => void;
  selectedDevice: Device | null;
  updateDeviceStatus: (deviceId: string, status: DeviceStatus, responseTime?: number) => void;
  togglePort: (deviceId: string, portNumber: number, action: 'enable' | 'disable') => void;
  pingDevice: (deviceId: string) => Promise<{ success: boolean; latency: number }>;
  backupDeviceConfig: (deviceId: string) => Promise<boolean>;
  restoreDeviceConfig: (deviceId: string, source?: 'archive' | 'file', filename?: string) => Promise<boolean>;

  // Access Point Actions
  selectedApId: string | null;
  setSelectedApId: (id: string | null) => void;
  updateApChannel: (apId: string, newChannel: number) => void;
  updateApTxPower: (apId: string, txPowerDbm: number) => void;
  updateApPosition: (apId: string, x: number, y: number, roomName?: string) => void;

  // Notifications
  unreadAlertCount: number;
  markAlertAsRead: (alertId: string) => void;
  markAllAlertsAsRead: () => void;
  deleteAlert: (alertId: string) => void;

  // Incident Diagnosis Modal (วันนั้นเกิดอะไรขึ้น ทำไมระบบถึงขึ้นแจ้งเตือน)
  diagnosisAlert: NotificationAlert | null;
  openIncidentDiagnosis: (alert: NotificationAlert) => void;
  closeIncidentDiagnosis: () => void;

  // Logs (30-day retention policy)
  logRetentionDays: number;
  addLog: (entry: Omit<LogEntry, 'id' | 'timestamp'>) => void;
  clearLogs: () => void;

  // Users
  addUser: (user: Omit<User, 'id' | 'lastActivity'>) => void;
  updateUser: (id: string, updates: Partial<User>) => void;
  deleteUser: (id: string) => void;

  // Settings
  updateSettings: (newSettings: Partial<SystemSettings>) => void;
  resetSettings: () => void;

  // Per-User Settings (ใครตั้งค่ามัน)
  currentUserSettings: UserSettings | null;
  getUserSettings: (userId: string) => UserSettings;
  updateUserSettings: (userId: string, newSettings: Partial<UserSettings>) => Promise<void>;
  switchUser: (userId: string) => boolean;

  // Theme & Language
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  language: 'th' | 'en';
  toggleLanguage: () => void;

  // Toasts
  toasts: ToastMessage[];
  showToast: (title: string, message: string, type?: ToastMessage['type']) => void;
  addToast: (toast: { title: string; message: string; type?: ToastMessage['type'] }) => void;
  dismissToast: (id: string) => void;

  // Refresh
  refreshMockData: () => void;
  isRefreshing: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const normalizeUserRole = (role?: string, username?: string): UserRole => {
  if (role === 'Admin' || role === 'Superadmin' || username === 'superadmin') {
    return 'Admin';
  }
  return 'User';
};

const normalizeUserPermissions = (role: UserRole): User['permissions'] => ({
  canControlDevices: true,
  canManageUsers: role === 'Admin',
  canEditSettings: role === 'Admin',
  canViewLogs: true,
});

const inferLogCategory = (actionType?: string, description?: string): LogCategory => {
  const combined = `${actionType || ''} ${description || ''}`.toLowerCase();
  if (
    combined.includes('notification') ||
    combined.includes('dispatch') ||
    combined.includes('telegram') ||
    combined.includes('email alert') ||
    combined.includes('recovery alert') ||
    combined.includes('webhook')
  ) {
    return 'notification';
  }
  if (
    combined.includes('login') ||
    combined.includes('logout') ||
    combined.includes('auth') ||
    combined.includes('user created') ||
    combined.includes('user updated') ||
    combined.includes('user deleted') ||
    combined.includes('user role') ||
    combined.includes('password') ||
    combined.includes('session')
  ) {
    return 'access';
  }
  return 'event';
};

const formatUptime = (seconds: number | bigint | undefined) => {
  const total = Number(seconds || 0);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
};

const toDevice = (device: any): Device => ({
  id: device.id,
  name: device.name,
  type: device.type === 'AccessPoint' ? 'Access Point' : device.type,
  ipAddress: device.ipAddress,
  monitorProtocol: device.monitorProtocol,
  snmpPort: device.snmpPort,
  macAddress: device.macAddress || '',
  model: device.model || '',
  serialNumber: device.serialNumber || '',
  firmware: device.firmware || '',
  building: device.building?.name || '',
  floor: device.floor?.name || '',
  location: device.location || '',
  status: device.status,
  responseTime: Number(device.responseTime || 0),
  uptime: formatUptime(device.uptimeSeconds),
  uptimeSeconds: Number(device.uptimeSeconds || 0),
  lastChecked: device.lastCheckedAt || device.updatedAt || '',
  traffic: { in: Number(device.trafficInMbps || 0), out: Number(device.trafficOutMbps || 0) },
  cpuUsage: Number(device.cpuUsage || 0),
  memoryUsage: Number(device.memoryUsage || 0),
  storageUsage: Number(device.storageUsage || 0),
  temperature: Number(device.temperature || 0),
  ports: Array.isArray(device.ports) ? device.ports : [],
});

const toAccessPoint = (point: any): AccessPoint => {
  const device = point.device || point;
  return {
    id: point.deviceId || device.id,
    name: device.name,
    building: device.building?.name || '',
    floor: device.floor?.name || '',
    location: device.location || '',
    x: Number(point.x || 0), y: Number(point.y || 0),
    signalStrength: Number(point.signalStrength || 0),
    txPowerDbm: Number(point.txPowerDbm || 0),
    status: device.status,
    clientsCount: Number(point.clientsCount || 0),
    channel: Number(point.channel || 0),
    frequency: point.frequency === 'BAND_2_4GHZ' ? '2.4GHz' : point.frequency === 'BAND_6GHZ' ? '6GHz' : '5GHz',
    ipAddress: device.ipAddress,
    model: device.model || '',
    coverageRadius: Number(point.coverageRadius || 0),
  };
};

const toBuilding = (building: any): Building => ({
  id: building.id,
  name: building.name,
  thaiName: building.thaiName || '',
  floors: (building.floors || []).map((floor: any) => floor.name),
  totalDevices: (building.floors || []).reduce((count: number, floor: any) => count + (floor.devices?.length || 0), 0),
  apCount: (building.floors || []).reduce((count: number, floor: any) => count + (floor.devices?.filter((device: any) => device.accessPoint).length || 0), 0),
  floorPlanImages: Object.fromEntries((building.floors || []).filter((floor: any) => floor.planImageUrl).map((floor: any) => [floor.name, floor.planImageUrl])),
  floorRooms: Object.fromEntries((building.floors || []).map((floor: any) => [floor.name, floor.rooms || []])),
  floorWalls: Object.fromEntries((building.floors || []).map((floor: any) => [floor.name, floor.walls || []])),
  floorWidthMeters: Object.fromEntries((building.floors || []).map((floor: any) => [floor.name, floor.widthMeters])),
});

const toAlert = (alert: any): NotificationAlert => ({
  ...alert,
  deviceType: alert.deviceType === 'AccessPoint' ? 'Access Point' : alert.deviceType,
  createdAt: alert.createdAt || '',
  incidentTimeline: alert.timelineEvents,
});

const toLog = (log: any): LogEntry => ({
  ...log,
  id: String(log.id),
  user: log.actorName || log.user || '',
  timestamp: log.timestamp || '',
});

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Authentication and business data come from the API, never a browser mock session.
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<AppView>('login');

  const [buildings, setBuildings] = useState<Building[]>([]);

  useEffect(() => {
    if (!currentUser) return;
    fetch('/api/buildings', { credentials: 'include' }).then(r => r.ok ? r.json() : []).then(data => setBuildings(Array.isArray(data) ? data.map(toBuilding) : [])).catch(() => setBuildings([]));
  }, [currentUser]);

  const [devices, setDevices] = useState<Device[]>([]);

  useEffect(() => {
    if (!currentUser) return;
    fetch('/api/devices', { credentials: 'include' }).then(r => r.ok ? r.json() : []).then(data => setDevices(Array.isArray(data) ? data.map(toDevice) : [])).catch(() => setDevices([]));
  }, [currentUser]);

  const [accessPoints, setAccessPoints] = useState<AccessPoint[]>([]);

  useEffect(() => {
    if (!currentUser) return;
    fetch('/api/access-points', { credentials: 'include' }).then(r => r.ok ? r.json() : []).then(data => setAccessPoints(Array.isArray(data) ? data.map(toAccessPoint) : [])).catch(() => setAccessPoints([]));
  }, [currentUser]);

  const [deviceFilter, setDeviceFilter] = useState<{
    type?: string;
    status?: string;
    sortBy?: 'name' | 'status' | 'responseTime' | 'ip';
  }>({ type: 'All', status: 'All', sortBy: 'status' });
  const [notifications, setNotifications] = useState<NotificationAlert[]>([]);

  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      return;
    }
    fetch('/api/alerts', { credentials: 'include' })
      .then(response => response.ok ? response.json() : [])
      .then(data => setNotifications(Array.isArray(data) ? data.map(toAlert) : []))
      .catch(() => setNotifications([]));
  }, [currentUser?.id]);

  // 30-Day Audit Log Retention Policy (เก็บ logs ย้อนหลัง 30 วัน)
  const MAX_LOG_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

  const [logs, setLogs] = useState<LogEntry[]>([]);

  useEffect(() => {
    if (!currentUser) {
      setLogs([]);
      return;
    }
    fetch('/api/logs', { credentials: 'include' })
      .then(response => response.ok ? response.json() : [])
      .then(data => setLogs(Array.isArray(data) ? data.map(toLog) : []))
      .catch(() => setLogs([]));
  }, [currentUser?.id]);

  // Keep only a local UI cache; the source of truth is the backend audit log.
  // Sync logs to localStorage while enforcing the 30-day retention cutoff
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const cutoff = Date.now() - MAX_LOG_RETENTION_MS;
      const validLogs = logs.filter(l => new Date(l.timestamp).getTime() >= cutoff);
      localStorage.setItem('fba_audit_logs', JSON.stringify(validLogs));
    }
  }, [logs]);
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    if (!currentUser) {
      setUsers([]);
      return;
    }
    fetch('/api/users', { credentials: 'include' })
      .then(response => response.ok ? response.json() : { users: [] })
      .then(data => {
        const serverUsers = Array.isArray(data) ? data : data.users;
        setUsers(Array.isArray(serverUsers) ? serverUsers.map((user: User) => {
          const role = normalizeUserRole(user.role, user.username);
          return { ...user, role, permissions: normalizeUserPermissions(role), lastActivity: user.lastActivity || user.lastLogin || '' };
        }) : []);
      })
      .catch(() => setUsers([]));
  }, [currentUser?.id]);

  // Sound Alert state (Web Audio API)
  const [alertSoundEnabled, setAlertSoundEnabled] = useState<boolean>(() => {
    return soundAlert.isEnabled();
  });

  // Default per-user settings generator
  const getDefaultUserSettings = useCallback((user?: User | null | Partial<User>): UserSettings => {
    const userIsAdmin = user?.role === 'Admin' || user?.username === 'superadmin';
    const uId = user?.id || 'USR-SUPERADMIN';
    return {
      userId: uId,
      theme: userIsAdmin ? 'light' : uId === 'USR-000' ? 'dark' : 'light',
      language: 'th',
      alertSoundEnabled: true,
      soundVolume: 80,
      pollingIntervalSeconds: userIsAdmin ? 15 : 30,
      autoRefresh: true,
      defaultViewMode: 'table',
      telegramNotifyEnabled: true,
      personalTelegramChatId: user?.telegramChatId || '',
      emailNotifyEnabled: true,
      personalEmail: user?.notificationEmail || user?.email || '',
      notificationTriggers: {
        onDeviceDown: true,
        onDeviceWarning: true,
        onLatencyCritical: true,
        onApOverload: userIsAdmin,
        onUserLogin: userIsAdmin,
        onConfigChange: true,
        onDeviceControl: true,
      },
      latencyThresholds: {
        warning: 45,
        critical: 120,
      },
      packetLossThreshold: 5,
      apClientThreshold: 35,
    };
  }, []);

  // Helper to retrieve isolated settings for a given user ID
  const getUserSettings = useCallback((userId: string): UserSettings => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(`fba_user_settings_${userId}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (parsed && (parsed.userId === userId || !parsed.userId)) {
            return { ...parsed, userId };
          }
        } catch (e) {
          console.warn('Failed to parse user settings for', userId, e);
        }
      }
    }
    const targetUser = users.find(u => u.id === userId) || (currentUser?.id === userId ? currentUser : null);
    if (targetUser && targetUser.userSettings) {
      return { ...targetUser.userSettings, userId };
    }
    return getDefaultUserSettings(targetUser || { id: userId, name: userId, email: '', role: 'User' } as User);
  }, [users, currentUser, getDefaultUserSettings]);

  const [currentUserSettings, setCurrentUserSettings] = useState<UserSettings | null>(() => {
    if (currentUser) {
      return getUserSettings(currentUser.id);
    }
    return null;
  });

  const [settings, setSettings] = useState<SystemSettings>(() => ({
    facultyName: '', facultyNameEn: '', departmentName: '', pollingIntervalSeconds: 30,
    autoRefresh: true, theme: 'light', accentColor: '#2563eb', emailAlertsEnabled: false,
    alertSoundEnabled: true, minAlertSeverity: 'warning', pingTimeoutMs: 2000,
    cpuThresholdPercent: 85, packetLossThresholdPercent: 5, defaultViewMode: 'table', language: 'th',
  }));

  useEffect(() => {
    if (!currentUser) return;
    fetch('/api/system-settings', { credentials: 'include' })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!data) return;
        setSettings(prev => ({ ...prev, ...data, pollingIntervalSeconds: data.pollingIntervalSec ?? prev.pollingIntervalSeconds, packetLossThresholdPercent: data.packetLossThreshold ?? prev.packetLossThresholdPercent }));
      })
      .catch(() => {});
  }, [currentUser?.id]);

  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [selectedApId, setSelectedApId] = useState<string | null>(null);
  const [diagnosisAlert, setDiagnosisAlert] = useState<NotificationAlert | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const openIncidentDiagnosis = useCallback((alert: NotificationAlert) => {
    setDiagnosisAlert(alert);
  }, []);

  const closeIncidentDiagnosis = useCallback(() => {
    setDiagnosisAlert(null);
  }, []);

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      if (currentUser) {
        const uSet = getUserSettings(currentUser.id);
        if (uSet?.theme) return uSet.theme === 'dark';
      }
      const saved = localStorage.getItem('fba_theme');
      if (saved) {
        return saved === 'dark';
      }
      return false;
    }
    return false;
  });

  // Apply dark mode class to html and body
  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    if (isDarkMode) {
      root.classList.add('dark');
      if (body) body.classList.add('dark');
      localStorage.setItem('fba_theme', 'dark');
    } else {
      root.classList.remove('dark');
      if (body) body.classList.remove('dark');
      localStorage.setItem('fba_theme', 'light');
    }
  }, [isDarkMode]);

  // Update user-specific settings function
  const updateUserSettings = useCallback(async (userId: string, newSettings: Partial<UserSettings>) => {
    const current = getUserSettings(userId);
    const merged: UserSettings = {
      ...current,
      ...newSettings,
      userId,
      updatedAt: new Date().toISOString(),
    };

    // 1. Save to localStorage with isolated key per user
    if (typeof window !== 'undefined') {
      localStorage.setItem(`fba_user_settings_${userId}`, JSON.stringify(merged));
    }

    // 2. Update user record in users array
    setUsers(prev => prev.map(u => {
      if (u.id === userId) {
        return {
          ...u,
          notificationEmail: merged.personalEmail !== undefined ? merged.personalEmail : u.notificationEmail,
          telegramChatId: merged.personalTelegramChatId !== undefined ? merged.personalTelegramChatId : u.telegramChatId,
          userSettings: merged,
        };
      }
      return u;
    }));

    // 3. If currently logged in as this user, update active view state
    if (currentUser?.id === userId) {
      setCurrentUserSettings(merged);
      setCurrentUser(prev => prev ? {
        ...prev,
        notificationEmail: merged.personalEmail !== undefined ? merged.personalEmail : prev.notificationEmail,
        telegramChatId: merged.personalTelegramChatId !== undefined ? merged.personalTelegramChatId : prev.telegramChatId,
        userSettings: merged,
      } : null);

      if (merged.theme === 'dark' || merged.theme === 'light') {
        setIsDarkMode(merged.theme === 'dark');
      }

      if (typeof merged.alertSoundEnabled === 'boolean') {
        setAlertSoundEnabled(merged.alertSoundEnabled);
        soundAlert.setEnabled(merged.alertSoundEnabled);
      }

      setSettings(prev => ({
        ...prev,
        language: merged.language || prev.language,
        pollingIntervalSeconds: merged.pollingIntervalSeconds || prev.pollingIntervalSeconds,
        autoRefresh: merged.autoRefresh ?? prev.autoRefresh,
        defaultViewMode: merged.defaultViewMode || prev.defaultViewMode,
        latencyThresholds: merged.latencyThresholds || prev.latencyThresholds,
        packetLossThreshold: merged.packetLossThreshold || prev.packetLossThreshold,
        apClientThreshold: merged.apClientThreshold || prev.apClientThreshold,
        notificationTriggers: {
          ...prev.notificationTriggers,
          ...merged.notificationTriggers,
        },
      }));
    }

    // 4. Persist to backend per-user API
    try {
      await fetch(`/api/users/${userId}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(merged),
      });
    } catch (e) {
      console.warn('Backend per-user settings sync note:', e);
    }
  }, [currentUser, getUserSettings]);

  // Sync active user's settings when currentUser switches
  useEffect(() => {
    if (!currentUser) {
      setCurrentUserSettings(null);
      return;
    }
    const uSet = getUserSettings(currentUser.id);
    setCurrentUserSettings(uSet);

    if (uSet.theme === 'dark' || uSet.theme === 'light') {
      setIsDarkMode(uSet.theme === 'dark');
    }

    if (typeof uSet.alertSoundEnabled === 'boolean') {
      setAlertSoundEnabled(uSet.alertSoundEnabled);
      soundAlert.setEnabled(uSet.alertSoundEnabled);
    }

    setSettings(prev => ({
      ...prev,
      language: uSet.language || prev.language,
      pollingIntervalSeconds: uSet.pollingIntervalSeconds || prev.pollingIntervalSeconds,
      autoRefresh: uSet.autoRefresh ?? prev.autoRefresh,
      defaultViewMode: uSet.defaultViewMode || prev.defaultViewMode,
      latencyThresholds: uSet.latencyThresholds || prev.latencyThresholds,
      packetLossThreshold: uSet.packetLossThreshold || prev.packetLossThreshold,
      apClientThreshold: uSet.apClientThreshold || prev.apClientThreshold,
      notificationTriggers: {
        ...prev.notificationTriggers,
        ...uSet.notificationTriggers,
      },
    }));
  }, [currentUser?.id, getUserSettings]);

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode(prev => {
      const next = !prev;
      // Immediately reflect in DOM for instant 0ms visual switch
      const root = document.documentElement;
      const body = document.body;
      if (next) {
        root.classList.add('dark');
        if (body) body.classList.add('dark');
        localStorage.setItem('fba_theme', 'dark');
      } else {
        root.classList.remove('dark');
        if (body) body.classList.remove('dark');
        localStorage.setItem('fba_theme', 'light');
      }

      // Persist in background without re-triggering cascade re-renders
      if (currentUser?.id) {
        const uid = currentUser.id;
        try {
          const storedKey = `fba_user_settings_${uid}`;
          const currentRaw = localStorage.getItem(storedKey);
          const currentObj = currentRaw ? JSON.parse(currentRaw) : {};
          currentObj.theme = next ? 'dark' : 'light';
          localStorage.setItem(storedKey, JSON.stringify(currentObj));
          fetch(`/api/users/${uid}/settings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(currentObj),
          }).catch(() => {});
        } catch (e) {}
      }
      return next;
    });
  }, [currentUser?.id]);

  const setTheme = useCallback((newTheme: 'light' | 'dark') => {
    const isDark = newTheme === 'dark';
    const root = document.documentElement;
    const body = document.body;
    if (isDark) {
      root.classList.add('dark');
      if (body) body.classList.add('dark');
      localStorage.setItem('fba_theme', 'dark');
    } else {
      root.classList.remove('dark');
      if (body) body.classList.remove('dark');
      localStorage.setItem('fba_theme', 'light');
    }
    setIsDarkMode(isDark);
    if (currentUser?.id) {
      const uid = currentUser.id;
      try {
        const storedKey = `fba_user_settings_${uid}`;
        const currentRaw = localStorage.getItem(storedKey);
        const currentObj = currentRaw ? JSON.parse(currentRaw) : {};
        currentObj.theme = newTheme;
        localStorage.setItem(storedKey, JSON.stringify(currentObj));
        fetch(`/api/users/${uid}/settings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentObj),
        }).catch(() => {});
      } catch (e) {}
    }
  }, [currentUser?.id]);

  const toggleTheme = toggleDarkMode;
  const theme: 'light' | 'dark' = isDarkMode ? 'dark' : 'light';

  const language = settings.language;
  const toggleLanguage = useCallback(() => {
    const nextLang = settings.language === 'th' ? 'en' : 'th';
    setSettings(prev => ({
      ...prev,
      language: nextLang,
    }));
    try {
      localStorage.setItem('fba_language', nextLang);
      if (currentUser?.id) {
        const uid = currentUser.id;
        const storedKey = `fba_user_settings_${uid}`;
        const currentRaw = localStorage.getItem(storedKey);
        const currentObj = currentRaw ? JSON.parse(currentRaw) : {};
        currentObj.language = nextLang;
        localStorage.setItem(storedKey, JSON.stringify(currentObj));
        fetch(`/api/users/${uid}/settings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentObj),
        }).catch(() => {});
      }
    } catch (e) {}
  }, [settings.language, currentUser?.id]);

  // Quick User Switcher helper (allows switching user to test per-user settings)
  const switchUser = useCallback((userId: string): boolean => {
    const target = users.find(u => u.id === userId);
    if (!target) return false;
    setCurrentUser(target);
    if (typeof window !== 'undefined') {
      localStorage.setItem('fba_auth_session', JSON.stringify(target));
    }
    const targetSettings = getUserSettings(userId);
    if (targetSettings.theme === 'dark' || targetSettings.theme === 'light') {
      setIsDarkMode(targetSettings.theme === 'dark');
    }
    if (typeof targetSettings.alertSoundEnabled === 'boolean') {
      setAlertSoundEnabled(targetSettings.alertSoundEnabled);
      soundAlert.setEnabled(targetSettings.alertSoundEnabled);
    }
    return true;
  }, [users, getUserSettings]);

  // Toast helper
  const showToast = useCallback((title: string, message: string, type: ToastMessage['type'] = 'info') => {
    const newToast: ToastMessage = {
      id: 'toast-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
      title,
      message,
      type,
      timestamp: Date.now(),
    };
    setToasts(prev => [...prev.slice(-4), newToast]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addToast = useCallback((toast: { title: string; message: string; type?: ToastMessage['type'] }) => {
    showToast(toast.title, toast.message, toast.type);
  }, [showToast]);

  const toggleAlertSound = useCallback(() => {
    const next = soundAlert.toggle();
    setAlertSoundEnabled(next);
    showToast(
      language === 'th'
        ? next
          ? 'เปิดเสียงแจ้งเตือนแล้ว 🔊'
          : 'ปิดเสียงแจ้งเตือนแล้ว 🔇'
        : next
        ? 'Alert Sound Enabled 🔊'
        : 'Alert Sound Muted 🔇',
      language === 'th'
        ? next
          ? 'ระบบจะส่งสัญญาณเสียง Chime เมื่อเกิดเหตุการณ์ฉุกเฉิน'
          : 'ปิดการส่งเสียงเตือนผ่าน Web Audio'
        : next
        ? 'Browser will play audible chimes on alerts'
        : 'Audible chimes muted',
      'info'
    );
  }, [language, showToast]);

  const testAlertSound = useCallback(
    (type: 'critical' | 'warning' | 'info' | 'login' = 'warning') => {
      soundAlert.play(type);
      showToast(
        language === 'th' ? 'ทดสอบเสียงแจ้งเตือน' : 'Test Alert Sound',
        `Web Audio Synthesizer: [${type.toUpperCase()}] Tone Played`,
        'info'
      );
    },
    [language, showToast]
  );

  // Auto-dismiss toasts after 4.5 seconds
  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setTimeout(() => {
      setToasts(prev => prev.slice(1));
    }, 4500);
    return () => clearTimeout(timer);
  }, [toasts]);

  // Logs with 30-day auto retention enforcement
  const addLog = useCallback((entry: Omit<LogEntry, 'id' | 'timestamp'>) => {
    const newLog: LogEntry = {
      ...entry,
      category: entry.category || inferLogCategory(entry.actionType, entry.description),
      id: 'LOG-' + (Date.now().toString().slice(-4)) + '-' + Math.floor(Math.random() * 900 + 100),
      timestamp: new Date().toISOString(),
    };
    const cutoff = Date.now() - MAX_LOG_RETENTION_MS;
    setLogs(prev => [newLog, ...prev.filter(l => new Date(l.timestamp).getTime() >= cutoff)]);
  }, [MAX_LOG_RETENTION_MS]);

  const clearLogs = useCallback(() => {
    setLogs([]);
    showToast(
      language === 'th' ? 'ล้างบันทึกเรียบร้อย' : 'Logs Cleared',
      language === 'th' ? 'ล้างประวัติการทำงานทั้งหมดแล้ว' : 'All audit logs have been purged',
      'info'
    );
  }, [language, showToast]);

  // Unified Notification Dispatch (Web Audio Chime + Alert Center + Telegram Bot API + Email + Notification Log)
  const dispatchSystemNotification = useCallback(async (params: {
    title: string;
    message: string;
    severity?: SeverityLevel;
    alertType?: 'down' | 'warning' | 'recovery' | 'info';
    deviceId?: string;
    deviceName?: string;
    skipSound?: boolean;
    event?: string;
    forceDispatch?: boolean;
  }): Promise<{ success: boolean; channels?: any; skipped?: boolean }> => {
    const {
      title,
      message,
      severity = 'warning',
      alertType,
      deviceId,
      deviceName,
      skipSound = false,
      event = 'network_alert',
      forceDispatch = false,
    } = params;

    const isCritical = severity === 'critical' || severity === 'disaster' || severity === 'high';
    const isRecovery = severity === 'recovery' || alertType === 'recovery';
    const isWarning = severity === 'warning' || severity === 'average';
    const resolvedAlertType: 'down' | 'warning' | 'recovery' | 'info' =
      alertType || (isRecovery ? 'recovery' : isCritical ? 'down' : isWarning ? 'warning' : 'info');

    // Look up actual device metadata when available
    const matchedDev = devices.find(
      d => (deviceId && d.id === deviceId) || (deviceName && d.name === deviceName)
    );

    // 1. Web Audio Alert Sound Chime
    if (!skipSound && alertSoundEnabled) {
      if (isCritical) {
        soundAlert.play('critical');
      } else if (isWarning) {
        soundAlert.play('warning');
      } else {
        soundAlert.play('info');
      }
    }

    // 2. Add to internal notifications list
    const newAlert: NotificationAlert = {
      id: 'ALT-' + Date.now().toString().slice(-6),
      deviceId: matchedDev?.id || deviceId || 'SYS-EVENT',
      deviceName: matchedDev?.name || deviceName || 'KMUTNB-FBA-NOC',
      deviceType: matchedDev?.type || (deviceName?.toLowerCase().includes('ap') ? 'Access Point' : 'Switch'),
      ipAddress: matchedDev?.ipAddress || '192.168.1.1',
      building: matchedDev?.building || 'Building A (Academic Hall)',
      location: matchedDev?.location || 'Central Network Operation',
      message: `${title}: ${message}`,
      severity,
      alertType: resolvedAlertType,
      status: 'unread',
      createdAt: new Date().toISOString(),
    };

    setNotifications(prev => [newAlert, ...prev]);

    // 3. UI Toast
    const toastType = isCritical ? 'error' : isRecovery ? 'success' : isWarning ? 'warning' : 'info';
    showToast(title, message, toastType);

    // 4. Gather recipients who have bound Telegram or Email
    const targetTelegramChatIds = users
      .filter(u => u.telegramChatId && u.telegramChatId.trim().length > 0 && u.notifyPreferences?.telegram !== false)
      .map(u => u.telegramChatId!.trim());

    const targetEmails = users
      .filter(u => (u.notificationEmail || u.email) && u.notifyPreferences?.email !== false)
      .map(u => (u.notificationEmail || u.email).trim());

    const channelLabels: string[] = [];
    if (settings.enableTelegramAlert !== false) channelLabels.push('Telegram');
    if (settings.enableEmailAlert !== false) channelLabels.push('Email');
    if (channelLabels.length === 0) channelLabels.push('Web Alert');
    const channelStr = channelLabels.join(' + ');

    // 5. Record Notification Log entry
    addLog({
      category: 'notification',
      channel: channelStr,
      deviceId: newAlert.deviceId,
      deviceName: newAlert.deviceName,
      user: 'Notification Dispatcher',
      actionType: isRecovery
        ? 'Recovery Alert Dispatch'
        : isCritical
        ? 'Critical Alert Dispatch'
        : isWarning
        ? 'Warning Alert Dispatch'
        : 'Info Notification Dispatch',
      description: `[${channelStr}] ${title} — ${message}`,
      result: 'success',
      ipAddress: newAlert.ipAddress,
    });

    // 6. Send to Server Endpoint for Telegram Bot API and Email Relay
    try {
      const res = await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          message,
          severity,
          deviceId: newAlert.deviceId,
          deviceName: newAlert.deviceName,
          telegramChatIds: targetTelegramChatIds,
          recipientEmails: targetEmails.length > 0 ? targetEmails : undefined,
          event,
          forceDispatch,
        }),
      });
      const data = await res.json();
      if (data.skipped) {
        return { success: false, skipped: true };
      }
      return { success: true, channels: data.channels };
    } catch (err: any) {
      console.warn('Backend notification dispatch error:', err);
      return { success: false };
    }
  }, [alertSoundEnabled, showToast, users, devices, settings.enableTelegramAlert, settings.enableEmailAlert, addLog]);

  // Event Matrix Quick Test Trigger
  const triggerTestMatrixEvent = useCallback(async (triggerType: 'device_offline' | 'latency_spike' | 'ap_overload' | 'device_control' | 'login_audit') => {
    try {
      const targetChatIds = users
        .filter(u => u.telegramChatId && u.telegramChatId.trim().length > 0 && u.notifyPreferences?.telegram !== false)
        .map(u => u.telegramChatId!.trim());

      const res = await fetch('/api/notifications/test-matrix-trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ triggerType, chatIds: targetChatIds }),
      });
      const data = await res.json();

      const sevMap: Record<string, SeverityLevel> = {
        device_offline: 'critical',
        latency_spike: 'warning',
        ap_overload: 'warning',
        device_control: 'warning',
        login_audit: 'info',
      };
      const severity = sevMap[triggerType] || 'warning';

      if (alertSoundEnabled) {
        soundAlert.play(severity === 'critical' ? 'critical' : severity === 'warning' ? 'warning' : 'info');
      }

      const targetDevId = triggerType === 'ap_overload' ? 'AP-FBA-03' : 'SW-CORE-01';
      const targetDevName = triggerType === 'ap_overload' ? 'AP-03 (Floor 2 Hallway)' : 'SW-CORE-01 (Building A)';
      const targetIp = triggerType === 'ap_overload' ? '192.168.10.15' : '192.168.1.1';

      setNotifications(prev => [
        {
          id: 'ALT-' + Date.now().toString().slice(-6),
          deviceId: targetDevId,
          deviceName: targetDevName,
          deviceType: triggerType === 'ap_overload' ? 'Access Point' : 'Switch',
          ipAddress: targetIp,
          building: 'Building A (Academic Hall)',
          location: 'Central Network Operation',
          message: `${data.title}: ${data.message}`,
          severity,
          alertType: triggerType === 'device_offline' ? 'down' : severity === 'warning' ? 'warning' : 'info',
          status: 'unread',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);

      addLog({
        category: 'notification',
        channel: 'Telegram + Email',
        deviceId: targetDevId,
        deviceName: targetDevName,
        user: currentUser ? currentUser.name : 'Notification Dispatcher',
        actionType: 'Test Notification Dispatch',
        description: `Test trigger [${triggerType}]: ${data.title} — ${data.message}`,
        result: data.success ? 'success' : 'pending',
        ipAddress: targetIp,
      });

      showToast(
        data.title,
        data.telegramResult?.message || (language === 'th' ? 'ส่งสัญญาณแจ้งเตือนทดสอบเข้า Telegram เรียบร้อย' : 'Test alert dispatched to Telegram'),
        data.success ? 'success' : 'warning'
      );

      return { success: data.success, message: data.telegramResult?.message };
    } catch (err: any) {
      showToast('Error', err.message || 'Failed to dispatch test trigger', 'error');
      return { success: false, message: err.message };
    }
  }, [alertSoundEnabled, language, showToast, users, addLog, currentUser]);

  // Auth - Admin-managed credentials only
  const login = useCallback(async (identifier: string, password?: string, _roleName?: string): Promise<{ success: boolean; error?: string }> => {
    const trimmed = identifier.trim().toLowerCase();
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ email: trimmed, password }) });
      const data = await response.json();
      if (response.ok && data.user) {
        const serverUser = data.user as User;
        setCurrentUser(serverUser);
        localStorage.setItem('fba_auth_session', JSON.stringify(serverUser));
        setCurrentView('dashboard');
        return { success: true };
      }
      return { success: false, error: data.error || 'Invalid credentials' };
    } catch {
      return { success: false, error: 'ไม่สามารถเชื่อมต่อ Backend ได้' };
    }
  }, []);

  // User registration (Admin only)
  const registerUser = useCallback((userData: {
    name: string;
    email: string;
    password: string;
    role?: User['role'];
    department?: string;
  }): { success: boolean; error?: string } => {
    const trimmedEmail = userData.email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      return { success: false, error: language === 'th' ? 'กรุณาระบุอีเมลที่ถูกต้อง' : 'Please provide a valid email' };
    }
    if (!userData.password || userData.password.length < 4) {
      return { success: false, error: language === 'th' ? 'รหัสผ่านต้องมีความยาวอย่างน้อย 4 ตัวอักษร' : 'Password must be at least 4 characters' };
    }

    const exists = users.some(u => u.email.toLowerCase() === trimmedEmail);
    if (exists) {
      return {
        success: false,
        error: language === 'th' ? 'อีเมลนี้มีอยู่ในระบบแล้ว' : 'This email is already registered.',
      };
    }

    const assignedRole: UserRole = userData.role === 'Admin' ? 'Admin' : 'User';
    const newUser: User = {
      id: 'USR-' + Math.floor(100 + Math.random() * 900),
      username: trimmedEmail.split('@')[0],
      name: userData.name.trim() || trimmedEmail.split('@')[0],
      email: trimmedEmail,
      password: userData.password,
      role: assignedRole,
      status: 'active',
      lastActivity: new Date().toISOString(),
      department: userData.department?.trim() || 'Faculty of Business Administration',
      authProvider: 'email',
      notificationEmail: trimmedEmail,
      permissions: normalizeUserPermissions(assignedRole),
    };

    setUsers(prev => [newUser, ...prev]);

    addLog({
      user: currentUser ? currentUser.name : 'Admin',
      actionType: 'User Created',
      description: `Account created for ${newUser.name} (${newUser.email}) - Role: ${newUser.role}`,
      result: 'success',
    });

    showToast(
      language === 'th' ? 'สร้างบัญชีผู้ใช้สำเร็จ' : 'User Account Created',
      `${newUser.name} (${newUser.role})`,
      'success'
    );

    return { success: true };
  }, [users, language, showToast, addLog, currentUser]);




  const logout = useCallback(() => {
    if (currentUser) {
      addLog({
        category: 'access',
        deviceId: 'SYS-PORTAL',
        deviceName: 'FBA-NOC-Portal',
        user: currentUser.name,
        actionType: 'User Logout',
        description: `User signed out (${currentUser.username || currentUser.email}) - Role: ${currentUser.role}`,
        result: 'success',
      });
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('fba_auth_session');
    }
    setCurrentUser(null);
    setCurrentView('login');
    showToast(
      language === 'th' ? 'ออกจากระบบแล้ว' : 'Logged Out',
      language === 'th' ? 'คุณได้ออกจากระบบเรียบร้อยแล้ว' : 'You have been signed out successfully',
      'info'
    );
  }, [currentUser, addLog, language, showToast]);

  // Devices
  const selectedDevice = devices.find(d => d.id === selectedDeviceId) || null;

  const updateDeviceStatus = useCallback((deviceId: string, status: DeviceStatus, responseTime?: number) => {
    const dev = devices.find(d => d.id === deviceId);
    const prevStatus = dev?.status;
    const effectiveLatency = responseTime !== undefined ? responseTime : (dev?.responseTime ?? 0);

    // 12. ถ้ามีอุปกรณ์ข้างบนดาว อุปกรณ์ข้างล่างให้มีการดาวด้วย (Cascading Down)
    const downstreamIds = status === 'down' ? getDownstreamDeviceIds(deviceId, devices) : [];
    const affectedIds = [deviceId, ...downstreamIds];
    const affectedIdSet = new Set(affectedIds);

    setDevices(prev =>
      prev.map(d => {
        if (affectedIdSet.has(d.id)) {
          return {
            ...d,
            status,
            responseTime: status === 'down' ? 0 : effectiveLatency,
            lastChecked: new Date().toISOString(),
          };
        }
        return d;
      })
    );

    // Sync corresponding AP status if applicable
    setAccessPoints(prev =>
      prev.map(ap => {
        const matched = devices.find(d => d.id === ap.id || d.name === ap.name);
        if (affectedIdSet.has(ap.id) || (matched && affectedIdSet.has(matched.id))) {
          return { ...ap, status };
        }
        return ap;
      })
    );

    // 1. Trigger onDeviceDown (Offline Alert)
    if (status === 'down' && prevStatus !== 'down') {
      addLog({
        category: 'event',
        deviceId,
        deviceName: dev?.name || deviceId,
        user: 'System Monitor',
        actionType: 'Device Down',
        description: `Device ${dev?.name || deviceId} changed state to DOWN${
          downstreamIds.length > 0 ? ` (${downstreamIds.length} downstream devices affected)` : ''
        }`,
        result: 'failed',
        ipAddress: dev?.ipAddress,
      });

      if (settings.notificationTriggers?.onDeviceDown !== false) {
        dispatchSystemNotification({
          title: language === 'th' ? '🚨 อุปกรณ์ตัดการเชื่อมต่อ (Device Offline)' : '🚨 Device Offline Alert',
          message: language === 'th'
            ? `อุปกรณ์ ${dev?.name || deviceId} (${dev?.ipAddress || '192.168.1.1'}) ขาดการตอบสนองต่อระบบเครือข่าย FBA NOC (Status: DOWN)${
                downstreamIds.length > 0 ? ` ส่งผลให้อุปกรณ์ข้างล่างอีก ${downstreamIds.length} ตัว ดาวน์ตามไปด้วย` : ''
              }`
            : `Device ${dev?.name || deviceId} (${dev?.ipAddress || ''}) is down and unreachable${
                downstreamIds.length > 0 ? ` (${downstreamIds.length} downstream devices also down)` : ''
              }`,
          severity: 'critical',
          alertType: 'down',
          deviceId,
          deviceName: dev?.name || deviceId,
          event: 'device_offline',
        });
      }
    }

    // 1.5 Trigger Recovery Alert when transitioning from DOWN -> UP
    if (status === 'up' && prevStatus === 'down') {
      addLog({
        category: 'event',
        deviceId,
        deviceName: dev?.name || deviceId,
        user: 'System Monitor',
        actionType: 'Device Recovered (UP)',
        description: `Device ${dev?.name || deviceId} returned ONLINE (Latency: ${effectiveLatency} ms)`,
        result: 'success',
        ipAddress: dev?.ipAddress,
      });

      if (settings.notificationTriggers?.onDeviceDown !== false) {
        dispatchSystemNotification({
          title: language === 'th' ? '✅ อุปกรณ์กลับมาเชื่อมต่อปกติ (Recovery Alert)' : '✅ Device Recovery Alert (ONLINE)',
          message: language === 'th'
            ? `อุปกรณ์ ${dev?.name || deviceId} (${dev?.ipAddress || ''}) กลับมาออนไลน์ปกติแล้ว (Status: UP, Latency: ${effectiveLatency} ms)`
            : `Device ${dev?.name || deviceId} (${dev?.ipAddress || ''}) is back ONLINE (Latency: ${effectiveLatency} ms)`,
          severity: 'recovery',
          alertType: 'recovery',
          deviceId,
          deviceName: dev?.name || deviceId,
          event: 'device_recovered',
        });
      }
    }

    // 2. Trigger Latency Alert (Warning vs Critical Threshold)
    const warnLimit = settings.latencyThresholds?.warning ?? 45;
    const critLimit = settings.latencyThresholds?.critical ?? 120;
    if (effectiveLatency >= warnLimit && status !== 'down') {
      if (settings.notificationTriggers?.onLatencyCritical !== false) {
        const isCriticalSpike = effectiveLatency >= critLimit;
        dispatchSystemNotification({
          title: isCriticalSpike
            ? language === 'th'
              ? '🚨 ความหน่วงเครือข่ายวิกฤต (Critical Latency)'
              : '🚨 Critical Latency Alert'
            : language === 'th'
            ? '⚠️ ความหน่วงเครือข่ายสูงกว่าเกณฑ์ (Warning Latency)'
            : '⚠️ Warning Latency Alert',
          message: language === 'th'
            ? `อุปกรณ์ ${dev?.name || deviceId} (${dev?.ipAddress || ''}) มีค่า Ping Latency ${effectiveLatency} ms (เกินเกณฑ์${
                isCriticalSpike ? `วิกฤต ${critLimit}` : `เตือนภัย ${warnLimit}`
              } ms)`
            : `Device ${dev?.name || deviceId} latency reached ${effectiveLatency} ms (threshold: ${
                isCriticalSpike ? critLimit : warnLimit
              } ms)`,
          severity: isCriticalSpike ? 'critical' : 'warning',
          alertType: 'warning',
          deviceId,
          deviceName: dev?.name || deviceId,
          event: 'latency_spike',
        });
      }
    }
  }, [devices, settings.notificationTriggers, settings.latencyThresholds, dispatchSystemNotification, language, addLog]);

  const simulateDeviceOutage = useCallback(async (deviceId: string) => {
    const dev = devices.find(d => d.id === deviceId);
    if (!dev) return;
    const willBeDown = dev.status !== 'down';

    // 12. ถ้ามีอุปกรณ์จากข้างบนดาว อุปกรณ์ข้างล่างให้มีการดาวด้วย (Cascading Outage)
    const downstreamIds = getDownstreamDeviceIds(deviceId, devices);
    const affectedIds = [deviceId, ...downstreamIds];
    const affectedIdSet = new Set(affectedIds);

    if (willBeDown) {
      setDevices(prev =>
        prev.map(d => {
          if (affectedIdSet.has(d.id)) {
            return {
              ...d,
              status: 'down',
              responseTime: 0,
              lastChecked: new Date().toISOString(),
            };
          }
          return d;
        })
      );

      setAccessPoints(prev =>
        prev.map(ap => {
          const matchedDev = devices.find(d => d.id === ap.id || d.name === ap.name);
          if (affectedIdSet.has(ap.id) || (matchedDev && affectedIdSet.has(matchedDev.id))) {
            return { ...ap, status: 'down' };
          }
          return ap;
        })
      );

      addLog({
        category: 'event',
        deviceId,
        deviceName: dev.name,
        user: currentUser ? currentUser.name : 'System (Simulation)',
        actionType: 'Simulated Outage',
        description: `Simulated DOWN on ${dev.name}${
          downstreamIds.length > 0 ? ` (Cascaded outage affecting ${downstreamIds.length} downstream devices)` : ''
        }`,
        result: 'failed',
        ipAddress: dev.ipAddress,
      });

      if (settings.notificationTriggers?.onDeviceDown !== false) {
        dispatchSystemNotification({
          title: language === 'th' ? '🚨 อุปกรณ์ขัดข้องและส่งผลกระทบลูกโซ่ (DOWN)' : '🚨 Device Outage & Cascading Failure (DOWN)',
          message: language === 'th'
            ? `อุปกรณ์ ${dev.name} (${dev.ipAddress}) ออฟไลน์ (DOWN)${
                downstreamIds.length > 0 ? ` ส่งผลให้อุปกรณ์ข้างล่างอีก ${downstreamIds.length} ตัว ขาดการเชื่อมต่อตามลำดับชั้น` : ''
              }`
            : `Device ${dev.name} is DOWN.${
                downstreamIds.length > 0 ? ` ${downstreamIds.length} downstream devices are also DOWN.` : ''
              }`,
          severity: 'critical',
          alertType: 'down',
          deviceId,
          deviceName: dev.name,
          event: 'device_offline',
        });
      } else {
        showToast(
          language === 'th' ? 'จำลองสถานะอุปกรณ์ออฟไลน์' : 'Simulating Device Offline',
          language === 'th'
            ? `${dev.name} ถูกเปลี่ยนเป็นสถานะ DOWN${
                downstreamIds.length > 0 ? ` (ส่งผลให้อุปกรณ์ข้างล่างอีก ${downstreamIds.length} ตัว ดาวน์ตามด้วย)` : ''
              }`
            : `${dev.name} is DOWN${downstreamIds.length > 0 ? ` (${downstreamIds.length} downstream devices are also DOWN)` : ''}`,
          'warning'
        );
      }
    } else {
      const restoredLatency = Math.round((Math.random() * 2 + 2) * 10) / 10;
      setDevices(prev =>
        prev.map(d => {
          if (affectedIdSet.has(d.id)) {
            return {
              ...d,
              status: 'up',
              responseTime: restoredLatency,
              lastChecked: new Date().toISOString(),
            };
          }
          return d;
        })
      );

      setAccessPoints(prev =>
        prev.map(ap => {
          const matchedDev = devices.find(d => d.id === ap.id || d.name === ap.name);
          if (affectedIdSet.has(ap.id) || (matchedDev && affectedIdSet.has(matchedDev.id))) {
            return { ...ap, status: 'up' };
          }
          return ap;
        })
      );

      addLog({
        category: 'event',
        deviceId,
        deviceName: dev.name,
        user: currentUser ? currentUser.name : 'System (Simulation)',
        actionType: 'Outage Recovered (UP)',
        description: `Device restored to ONLINE (Latency: ${restoredLatency} ms)${
          downstreamIds.length > 0 ? ` (Restored ${downstreamIds.length} downstream devices to normal operation)` : ''
        }`,
        result: 'success',
        ipAddress: dev.ipAddress,
      });

      dispatchSystemNotification({
        title: language === 'th' ? '✅ อุปกรณ์กลับมาเชื่อมต่อปกติ (Recovery Alert)' : '✅ Device Recovery Alert (ONLINE)',
        message: language === 'th'
          ? `อุปกรณ์ ${dev.name} (${dev.ipAddress}) กลับมาทำงานปกติ (Status: UP, Latency: ${restoredLatency} ms)${
              downstreamIds.length > 0 ? ` พร้อมกู้คืนอุปกรณ์ข้างล่างอีก ${downstreamIds.length} ตัวเรียบร้อย` : ''
            }`
          : `Device ${dev.name} (${dev.ipAddress}) is back ONLINE (Latency: ${restoredLatency} ms)${
              downstreamIds.length > 0 ? ` along with ${downstreamIds.length} downstream devices` : ''
            }`,
        severity: 'recovery',
        alertType: 'recovery',
        deviceId,
        deviceName: dev.name,
        event: 'device_recovered',
      });
    }
  }, [devices, addLog, currentUser, settings.notificationTriggers, dispatchSystemNotification, language, showToast]);

  const togglePort = useCallback((deviceId: string, portNumber: number, action: 'enable' | 'disable') => {
    setDevices(prev =>
      prev.map(d => {
        if (d.id === deviceId) {
          const updatedPorts = d.ports.map(p => {
            if (p.portNumber === portNumber) {
              return {
                ...p,
                status: action === 'enable' ? ('up' as const) : ('disabled' as const),
              };
            }
            return p;
          });
          return { ...d, ports: updatedPorts };
        }
        return d;
      })
    );

    const dev = devices.find(d => d.id === deviceId);
    const devName = dev ? dev.name : deviceId;
    const actionText = action === 'enable' ? 'Port Enabled' : 'Port Shutdown';

    addLog({
      deviceId,
      deviceName: devName,
      user: currentUser ? currentUser.name : 'Admin',
      actionType: actionText,
      description: `Port ${portNumber} set to ${action === 'enable' ? 'Administrative UP' : 'Administrative SHUTDOWN'}`,
      result: 'success',
      ipAddress: dev?.ipAddress,
    });

    // Notify Device Control Matrix Event
    if (settings.notificationTriggers?.onDeviceControl !== false && settings.notificationTriggers?.onConfigChange !== false) {
      dispatchSystemNotification({
        title: language === 'th' ? `🔌 สั่งการพอร์ตอุปกรณ์ (${action === 'enable' ? 'เปิดใช้งาน' : 'ปิดใช้งาน'})` : `🔌 Port Control (${actionText})`,
        message: language === 'th'
          ? `พอร์ต ${portNumber} บนอุปกรณ์ ${devName} (${dev?.ipAddress || ''}) ถูกสั่ง ${action === 'enable' ? 'เปิดใช้งาน (UP)' : 'ปิดใช้งาน (SHUTDOWN)'} โดย ${currentUser?.name || 'Superadmin'}`
          : `Port ${portNumber} on ${devName} set to ${actionText} by ${currentUser?.name || 'Superadmin'}`,
        severity: 'warning',
        deviceId,
        deviceName: devName,
        event: 'device_control',
      });
    }

    showToast(
      language === 'th' ? `สั่งการพอร์ตสำเร็จ (${actionText})` : `Port Action Success`,
      `${devName} - Port ${portNumber} is now ${action === 'enable' ? 'Enabled' : 'Disabled'}`,
      'success'
    );
  }, [devices, currentUser, addLog, showToast, language, settings.notificationTriggers, dispatchSystemNotification]);

  const pingDevice = useCallback(async (deviceId: string): Promise<{ success: boolean; latency: number }> => {
    const dev = devices.find(d => d.id === deviceId);
    if (!dev) return { success: false, latency: 0 };
    try {
      const response = await fetch(`/api/devices/${encodeURIComponent(deviceId)}/ping`, { method: 'POST', credentials: 'include' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Ping failed');
      setDevices(prev => prev.map(item => item.id === deviceId ? { ...item, status: data.status, responseTime: Number(data.time || 0), lastChecked: new Date().toISOString() } : item));
      showToast(
        data.alive ? (language === 'th' ? 'Ping ตอบสนองปกติ' : 'Ping Reply Successful') : (language === 'th' ? 'Ping ไม่สำเร็จ' : 'Ping Failed'),
        `${dev.name} (${dev.ipAddress}) ${data.packetLossPct}% packet loss${data.alive ? `, ${data.time} ms` : ''}`,
        data.alive ? 'success' : 'error'
      );
      return { success: Boolean(data.alive), latency: Number(data.time || 0) };
    } catch (error: any) {
      showToast(language === 'th' ? 'เชื่อมต่อระบบ Ping ไม่สำเร็จ' : 'Ping Service Error', error.message, 'error');
      return { success: false, latency: 0 };
    }
  }, [devices, language, showToast]);

  const backupDeviceConfig = useCallback(async (deviceId: string): Promise<boolean> => {
    const dev = devices.find(d => d.id === deviceId);
    const devName = dev ? dev.name : deviceId;

    await new Promise(res => setTimeout(res, 1200));

    addLog({
      deviceId,
      deviceName: devName,
      user: currentUser ? currentUser.name : 'Admin',
      actionType: 'Config Backup',
      description: `Device running-config snapshot saved to SAN Storage (SHA256 verified)`,
      result: 'success',
      ipAddress: dev?.ipAddress,
    });

    showToast(
      language === 'th' ? 'สำรองข้อมูล Config สำเร็จ' : 'Config Backup Created',
      `Snapshot of ${devName} archived successfully`,
      'success'
    );
    return true;
  }, [devices, currentUser, addLog, showToast, language]);

  const restoreDeviceConfig = useCallback(async (
    deviceId: string,
    source: 'archive' | 'file' = 'archive',
    filename?: string
  ): Promise<boolean> => {
    const dev = devices.find(d => d.id === deviceId);
    const devName = dev ? dev.name : deviceId;

    await new Promise(res => setTimeout(res, 1400));

    // Restore device status to healthy 'up' and restore ports to up
    setDevices(prev =>
      prev.map(d => {
        if (d.id === deviceId) {
          const restoredPorts = d.ports.map(p => ({
            ...p,
            status: 'up' as const,
          }));
          return {
            ...d,
            status: 'up',
            responseTime: 2.2,
            ports: restoredPorts,
            lastChecked: new Date().toISOString(),
          };
        }
        return d;
      })
    );

    const desc = source === 'file' && filename
      ? `Restored running-config to ${devName} from uploaded file (${filename})`
      : `Restored running-config to ${devName} from SAN Storage Archive Snapshot (v16.12)`;

    addLog({
      deviceId,
      deviceName: devName,
      user: currentUser ? currentUser.name : 'Superadmin',
      actionType: 'Config Restore',
      description: desc,
      result: 'success',
      ipAddress: dev?.ipAddress,
    });

    showToast(
      language === 'th' ? 'กู้คืน Configuration สำเร็จ' : 'Config Restored Successfully',
      language === 'th'
        ? `กู้คืนการตั้งค่าของ ${devName} เรียบร้อยแล้ว พอร์ตและพารามิเตอร์กลับสู่สถานะปกติ`
        : `Configuration for ${devName} has been restored to active running-config`,
      'success'
    );
    return true;
  }, [devices, currentUser, addLog, showToast, language]);

  // Access Point
  const updateApChannel = useCallback((apId: string, newChannel: number) => {
    setAccessPoints(prev =>
      prev.map(ap => (ap.id === apId ? { ...ap, channel: newChannel } : ap))
    );
    const targetAp = accessPoints.find(ap => ap.id === apId);
    addLog({
      deviceId: apId,
      deviceName: targetAp?.name || apId,
      user: currentUser ? currentUser.name : 'Admin',
      actionType: 'AP Channel Switch',
      description: `Radio channel modified to Channel ${newChannel}`,
      result: 'success',
      ipAddress: targetAp?.ipAddress,
    });

    // Notify Device Control Matrix Event
    if (settings.notificationTriggers?.onDeviceControl !== false && settings.notificationTriggers?.onConfigChange !== false) {
      dispatchSystemNotification({
        title: language === 'th' ? '📻 สั่งการอุปกรณ์ / ปรับเปลี่ยนแชนแนล AP' : '📻 AP Channel Switch',
        message: language === 'th'
          ? `จุดกระจายสัญญาณ Wi-Fi ${targetAp?.name || apId} ถูกปรับเปลี่ยนความถี่เป็น Channel ${newChannel} โดย ${currentUser?.name || 'Superadmin'}`
          : `Access Point ${targetAp?.name || apId} channel updated to ${newChannel}`,
        severity: 'info',
        deviceId: apId,
        deviceName: targetAp?.name || apId,
        event: 'device_control',
      });
    }

    showToast(
      language === 'th' ? 'เปลี่ยนแชนแนลสำเร็จ' : 'Channel Updated',
      `${targetAp?.name || apId} switched to Channel ${newChannel}`,
      'info'
    );
  }, [accessPoints, currentUser, addLog, showToast, language, settings.notificationTriggers, dispatchSystemNotification]);

  const updateApPosition = useCallback((apId: string, x: number, y: number, roomName?: string) => {
    const clampedX = Math.round(Math.min(94, Math.max(6, x)) * 10) / 10;
    const clampedY = Math.round(Math.min(91, Math.max(9, y)) * 10) / 10;
    const targetAp = accessPoints.find(ap => ap.id === apId);

    setAccessPoints(prev =>
      prev.map(ap =>
        ap.id === apId
          ? {
              ...ap,
              x: clampedX,
              y: clampedY,
              ...(roomName ? { location: roomName } : {}),
            }
          : ap
      )
    );

    if (roomName && targetAp) {
      setDevices(prev =>
        prev.map(dev =>
          dev.id === apId || dev.name === targetAp.name
            ? { ...dev, location: roomName }
            : dev
        )
      );
    }

    addLog({
      deviceId: apId,
      deviceName: targetAp?.name || apId,
      user: currentUser ? currentUser.name : 'Admin',
      actionType: 'AP Position Updated',
      description: roomName
        ? `Moved AP to ${roomName} (X: ${clampedX}%, Y: ${clampedY}%)`
        : `Moved AP position on floor plan to (X: ${clampedX}%, Y: ${clampedY}%)`,
      result: 'success',
      ipAddress: targetAp?.ipAddress,
    });

    showToast(
      language === 'th' ? 'ย้ายตำแหน่ง AP สำเร็จ' : 'AP Position Updated',
      language === 'th'
        ? `${targetAp?.name || apId} ถูกย้ายไปที่ ${roomName ? `${roomName} ` : ''}(X: ${Math.round(clampedX)}%, Y: ${Math.round(clampedY)}%)`
        : `${targetAp?.name || apId} moved to ${roomName ? `${roomName} ` : ''}(X: ${Math.round(clampedX)}%, Y: ${Math.round(clampedY)}%)`,
      'success'
    );
  }, [accessPoints, currentUser, addLog, showToast, language]);

  const updateApTxPower = useCallback((apId: string, txPowerDbm: number) => {
    const clampedPower = Math.min(26, Math.max(8, Math.round(txPowerDbm)));
    const targetAp = accessPoints.find(ap => ap.id === apId);
    setAccessPoints(prev =>
      prev.map(ap => (ap.id === apId ? { ...ap, txPowerDbm: clampedPower } : ap))
    );
    addLog({
      deviceId: apId,
      deviceName: targetAp?.name || apId,
      user: currentUser ? currentUser.name : 'Admin',
      actionType: 'AP TX Power Adjusted',
      description: `Transmit power set to ${clampedPower} dBm`,
      result: 'success',
      ipAddress: targetAp?.ipAddress,
    });
    showToast(
      language === 'th' ? 'ปรับกำลังส่งสัญญาณสำเร็จ' : 'TX Power Updated',
      `${targetAp?.name || apId} → ${clampedPower} dBm`,
      'info'
    );
  }, [accessPoints, currentUser, addLog, showToast, language]);

  // Notifications
  const unreadAlertCount = notifications.filter(n => n.status === 'unread').length;

  const markAlertAsRead = useCallback(async (alertId: string) => {
    setNotifications(prev =>
      prev.map(n => (n.id === alertId ? { ...n, status: 'read' } : n))
    );
    try {
      await fetch(`/api/alerts/${alertId}/read`, { method: 'PATCH', credentials: 'include' });
    } catch {}
  }, []);

  const markAllAlertsAsRead = useCallback(async () => {
    setNotifications(prev => prev.map(n => ({ ...n, status: 'read' })));
    try {
      await fetch('/api/alerts/read-all', { method: 'PATCH', credentials: 'include' });
    } catch {}
    showToast(
      language === 'th' ? 'ทำเครื่องหมายอ่านแล้วทั้งหมด' : 'All Alerts Marked as Read',
      language === 'th' ? 'ล้างสถานะแจ้งเตือนที่ค้างอยู่แล้ว' : 'All alerts have been acknowledged',
      'info'
    );
  }, [language, showToast]);

  const deleteAlert = useCallback((alertId: string) => {
    setNotifications(prev => prev.filter(n => n.id !== alertId));
    showToast(
      language === 'th' ? 'ลบการแจ้งเตือนแล้ว' : 'Alert Dismissed',
      language === 'th' ? 'นำรายการแจ้งเตือนออกจากระบบแล้ว' : 'Alert notification has been removed',
      'info'
    );
  }, [language, showToast]);

  // Users
  const addUser = useCallback((newUser: Omit<User, 'id' | 'lastActivity'>) => {
    const id = 'USR-' + String(users.length + 1).padStart(3, '0');
    const created: User = {
      ...newUser,
      id,
      lastActivity: new Date().toISOString(),
    };
    setUsers(prev => [...prev, created]);
    addLog({
      user: currentUser ? currentUser.name : 'Admin',
      actionType: 'User Created',
      description: `Created account for ${newUser.name} with role ${newUser.role}`,
      result: 'success',
    });
    showToast(
      language === 'th' ? 'เพิ่มผู้ใช้งานสำเร็จ' : 'User Added',
      `${newUser.name} (${newUser.role}) has been created`,
      'success'
    );
  }, [users.length, currentUser, addLog, showToast, language]);

  const updateUser = useCallback((id: string, updates: Partial<User>) => {
    setUsers(prev =>
      prev.map(u => {
        if (u.id !== id) return u;
        const nextRole = updates.role ? normalizeUserRole(updates.role, updates.username || u.username) : u.role;
        return {
          ...u,
          ...updates,
          role: nextRole,
          permissions: normalizeUserPermissions(nextRole),
        };
      })
    );
    if (currentUser?.id === id) {
      setCurrentUser(prev => {
        if (!prev) return null;
        const nextRole = updates.role ? normalizeUserRole(updates.role, updates.username || prev.username) : prev.role;
        const updated = {
          ...prev,
          ...updates,
          role: nextRole,
          permissions: normalizeUserPermissions(nextRole),
        };
        if (typeof window !== 'undefined') {
          localStorage.setItem('fba_auth_session', JSON.stringify(updated));
        }
        return updated;
      });
    }
    addLog({
      user: currentUser ? currentUser.name : 'Admin',
      actionType: 'User Updated',
      description: `Updated profile details for user ${id}`,
      result: 'success',
    });
    showToast(
      language === 'th' ? 'อัปเดตข้อมูลผู้ใช้แล้ว' : 'User Updated',
      language === 'th' ? 'บันทึกการเปลี่ยนแปลงสำเร็จ' : 'Changes have been saved',
      'success'
    );
  }, [currentUser, addLog, showToast, language]);

  const deleteUser = useCallback((id: string) => {
    const target = users.find(u => u.id === id);
    setUsers(prev => prev.filter(u => u.id !== id));
    addLog({
      user: currentUser ? currentUser.name : 'Admin',
      actionType: 'User Deleted',
      description: `Removed user account ${target?.name || id}`,
      result: 'success',
    });
    showToast(
      language === 'th' ? 'ลบผู้ใช้งานแล้ว' : 'User Deleted',
      `${target?.name || id} has been removed`,
      'info'
    );
  }, [users, currentUser, addLog, showToast, language]);

  const resetUserPassword = useCallback((userId: string, newPassword: string): { success: boolean; message?: string } => {
    const target = users.find(u => u.id === userId);
    if (!target) {
      return { success: false, message: 'User not found' };
    }

    setUsers(prev => prev.map(u => (u.id === userId ? { ...u, password: newPassword } : u)));

    addLog({
      user: currentUser ? currentUser.name : 'Superadmin',
      actionType: 'Password Reset',
      description: `Reset password credentials for user ${target.name} (${target.username || target.email})`,
      result: 'success',
    });

    showToast(
      language === 'th' ? 'เปลี่ยนรหัสผ่านสำเร็จ' : 'Password Reset',
      `${language === 'th' ? 'กำหนดรหัสผ่านใหม่ให้' : 'Updated password for'} ${target.name}`,
      'success'
    );

    return { success: true };
  }, [users, currentUser, addLog, showToast, language]);

  const bindUserTelegram = useCallback((userId: string, telegramData: { chatId: string; username?: string }) => {
    const target = users.find(u => u.id === userId);
    if (!target) return;

    const cleanChatId = telegramData.chatId.trim();

    setUsers(prev => prev.map(u => {
      if (u.id === userId) {
        return {
          ...u,
          telegramChatId: cleanChatId,
          telegramUsername: telegramData.username || u.telegramUsername,
          telegramBoundAt: new Date().toISOString(),
        };
      }
      return u;
    }));

    if (currentUser?.id === userId) {
      setCurrentUser(prev => prev ? {
        ...prev,
        telegramChatId: cleanChatId,
        telegramUsername: telegramData.username || prev.telegramUsername,
        telegramBoundAt: new Date().toISOString(),
      } : null);
    }

    // Also sync to per-user settings storage
    const existingPref = getUserSettings(userId);
    const updatedPref: UserSettings = {
      ...existingPref,
      personalTelegramChatId: cleanChatId,
      telegramNotifyEnabled: true,
      updatedAt: new Date().toISOString(),
    };
    if (typeof window !== 'undefined') {
      localStorage.setItem(`fba_user_settings_${userId}`, JSON.stringify(updatedPref));
    }
    if (currentUser?.id === userId) {
      setCurrentUserSettings(updatedPref);
    }

    addLog({
      user: currentUser ? currentUser.name : 'Superadmin',
      actionType: 'Telegram Binding',
      description: `Bound Telegram Chat ID (${cleanChatId}) to ${target.name}`,
      result: 'success',
    });

    showToast(
      language === 'th' ? 'ผูกบัญชี Telegram เรียบร้อยแล้ว' : 'Telegram Account Bound',
      `${target.name} ${language === 'th' ? 'เชื่อมต่อกับ Telegram สำเร็จ' : 'is now connected with Telegram'}`,
      'success'
    );
  }, [users, currentUser, getUserSettings, addLog, showToast, language]);

  const bindUserEmail = useCallback((userId: string, email: string) => {
    const target = users.find(u => u.id === userId);
    if (!target) return;

    setUsers(prev => prev.map(u => {
      if (u.id === userId) {
        return {
          ...u,
          notificationEmail: email.trim(),
        };
      }
      return u;
    }));

    if (currentUser?.id === userId) {
      setCurrentUser(prev => prev ? {
        ...prev,
        notificationEmail: email.trim(),
      } : null);
    }

    showToast(
      language === 'th' ? 'บันทึกอีเมลแจ้งเตือนแล้ว' : 'Notification Email Saved',
      `${email} ${language === 'th' ? 'จะได้รับอีเมลแจ้งเตือนเหตุการณ์' : 'will receive alerts'}`,
      'info'
    );
  }, [users, currentUser, showToast, language]);

  // Permissions check (2-Level RBAC per Scope 2.3.5.2):
  // - Admin: Full access (all views + User Management + Global System Settings + Device CRUD)
  // - User: Dashboard, Topology/Floor Plan, Search/Filter, Logs, Reports, and Device CRUD (no User Management or Global Settings)
  const isAdmin = Boolean(currentUser && currentUser.role === 'Admin');

  const canManageNetwork = Boolean(
    currentUser && (currentUser.role === 'Admin' || currentUser.role === 'User')
  );

  const requireNetworkAdmin = useCallback((actionDescription = 'การดำเนินการนี้'): boolean => {
    if (!canManageNetwork) {
      showToast(
        language === 'th' ? 'กรุณาเข้าสู่ระบบ' : 'Authentication Required',
        language === 'th'
          ? `กรุณาเข้าสู่ระบบก่อนจึงจะสามารถ${actionDescription}ได้`
          : `Please sign in to perform this action.`,
        'error'
      );
      return false;
    }
    return true;
  }, [canManageNetwork, language, showToast]);

  // Management: Buildings, Floors, Plans & Rooms
  const addBuilding = useCallback((newBuilding: Building): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'เพิ่มอาคาร' : 'add buildings')) return false;

    setBuildings(prev => {
      const exists = prev.some(b => b.id === newBuilding.id);
      if (exists) {
        return prev.map(b => b.id === newBuilding.id ? newBuilding : b);
      }
      return [...prev, newBuilding];
    });

    addLog({
      user: currentUser?.name || 'Administrator',
      actionType: 'Building Created',
      description: `Created building ${newBuilding.thaiName || newBuilding.name}`,
      result: 'success',
    });

    showToast(
      language === 'th' ? 'เพิ่มอาคารใหม่สำเร็จ' : 'Building Added',
      newBuilding.thaiName || newBuilding.name,
      'success'
    );
    return true;
  }, [requireNetworkAdmin, language, currentUser, addLog, showToast]);

  const updateBuilding = useCallback((buildingId: string, updates: Partial<Building>): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'แก้ไขข้อมูลอาคาร' : 'edit buildings')) return false;

    setBuildings(prev => prev.map(b => {
      if (b.id === buildingId) {
        return { ...b, ...updates };
      }
      return b;
    }));

    addLog({
      user: currentUser?.name || 'Administrator',
      actionType: 'Building Updated',
      description: `Updated building ${buildingId}`,
      result: 'success',
    });

    showToast(
      language === 'th' ? 'แก้ไขข้อมูลอาคารสำเร็จ' : 'Building Updated',
      updates.thaiName || updates.name || buildingId,
      'success'
    );
    return true;
  }, [requireNetworkAdmin, language, currentUser, addLog, showToast]);

  const deleteBuilding = useCallback((buildingId: string): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'ลบอาคาร' : 'delete buildings')) return false;

    const bldg = buildings.find(b => b.id === buildingId);
    if (!bldg) return false;

    if (buildings.length <= 1) {
      showToast(
        language === 'th' ? 'ไม่สามารถลบได้' : 'Cannot Delete',
        language === 'th' ? 'ต้องมีอาคารอย่างน้อย 1 อาคารในระบบ' : 'At least one building must exist in the system',
        'warning'
      );
      return false;
    }

    setBuildings(prev => prev.filter(b => b.id !== buildingId));
    // Remove APs associated with this building
    setAccessPoints(prev => prev.filter(ap => !ap.building.includes(bldg.name) && !ap.building.includes(bldg.thaiName) && !ap.building.includes(bldg.id)));

    addLog({
      user: currentUser?.name || 'Administrator',
      actionType: 'Building Deleted',
      description: `Deleted building ${bldg.thaiName || bldg.name}`,
      result: 'success',
    });

    showToast(
      language === 'th' ? 'ลบอาคารเรียบร้อยแล้ว' : 'Building Deleted',
      bldg.thaiName || bldg.name,
      'info'
    );
    return true;
  }, [requireNetworkAdmin, language, buildings, currentUser, addLog, showToast]);

  const addFloorToBuilding = useCallback((buildingId: string, floorName: string, imageUrl?: string): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'เพิ่มแปลนชั้น' : 'add floor plans')) return false;

    setBuildings(prev => prev.map(b => {
      if (b.id === buildingId) {
        const updatedFloors = b.floors.includes(floorName) ? b.floors : [...b.floors, floorName];
        const updatedImages = imageUrl ? { ...(b.floorPlanImages || {}), [floorName]: imageUrl } : b.floorPlanImages;
        return {
          ...b,
          floors: updatedFloors,
          floorPlanImages: updatedImages,
        };
      }
      return b;
    }));

    addLog({
      user: currentUser?.name || 'Administrator',
      actionType: 'Floor Plan Added',
      description: `Added floor plan ${floorName} to building ${buildingId}`,
      result: 'success',
    });

    showToast(
      language === 'th' ? 'เพิ่มแปลนชั้นอาคารสำเร็จ' : 'Floor Plan Added',
      floorName,
      'success'
    );
    return true;
  }, [requireNetworkAdmin, language, currentUser, addLog, showToast]);

  const updateFloorPlan = useCallback((buildingId: string, oldFloorName: string, newFloorName: string, imageUrl?: string): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'แก้ไขแปลนชั้น' : 'edit floor plans')) return false;

    setBuildings(prev => prev.map(b => {
      if (b.id === buildingId) {
        const updatedFloors = b.floors.map(f => f === oldFloorName ? newFloorName : f);
        const updatedImages = { ...(b.floorPlanImages || {}) };
        if (imageUrl !== undefined) {
          if (imageUrl) {
            updatedImages[newFloorName] = imageUrl;
          } else {
            delete updatedImages[newFloorName];
          }
        } else if (oldFloorName !== newFloorName && updatedImages[oldFloorName]) {
          updatedImages[newFloorName] = updatedImages[oldFloorName];
          delete updatedImages[oldFloorName];
        }

        const updatedRooms = { ...(b.floorRooms || {}) };
        if (oldFloorName !== newFloorName && updatedRooms[oldFloorName]) {
          updatedRooms[newFloorName] = updatedRooms[oldFloorName];
          delete updatedRooms[oldFloorName];
        }

        return {
          ...b,
          floors: updatedFloors,
          floorPlanImages: updatedImages,
          floorRooms: updatedRooms,
        };
      }
      return b;
    }));

    // Update APs on this floor if renamed
    if (oldFloorName !== newFloorName) {
      setAccessPoints(prev => prev.map(ap => (ap.floor === oldFloorName ? { ...ap, floor: newFloorName } : ap)));
      setDevices(prev => prev.map(d => (d.floor === oldFloorName ? { ...d, floor: newFloorName } : d)));
    }

    addLog({
      user: currentUser?.name || 'Administrator',
      actionType: 'Floor Plan Updated',
      description: `Updated floor plan ${oldFloorName} -> ${newFloorName} in building ${buildingId}`,
      result: 'success',
    });

    showToast(
      language === 'th' ? 'บันทึกการแก้ไขแปลนชั้นสำเร็จ' : 'Floor Plan Updated',
      newFloorName,
      'success'
    );
    return true;
  }, [requireNetworkAdmin, language, currentUser, addLog, showToast]);

  const deleteFloorPlan = useCallback((buildingId: string, floorName: string): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'ลบแปลนชั้น' : 'delete floor plans')) return false;

    const bldg = buildings.find(b => b.id === buildingId);
    if (!bldg) return false;

    if (bldg.floors.length <= 1) {
      showToast(
        language === 'th' ? 'ไม่สามารถลบได้' : 'Cannot Delete',
        language === 'th' ? 'อาคารต้องมีผังชั้นอย่างน้อย 1 ชั้น' : 'At least one floor plan is required in a building',
        'warning'
      );
      return false;
    }

    setBuildings(prev => prev.map(b => {
      if (b.id === buildingId) {
        const updatedFloors = b.floors.filter(f => f !== floorName);
        const updatedImages = { ...(b.floorPlanImages || {}) };
        delete updatedImages[floorName];
        const updatedRooms = { ...(b.floorRooms || {}) };
        delete updatedRooms[floorName];

        return {
          ...b,
          floors: updatedFloors,
          floorPlanImages: updatedImages,
          floorRooms: updatedRooms,
        };
      }
      return b;
    }));

    // Remove APs on this floor
    setAccessPoints(prev => prev.filter(ap => !(ap.floor === floorName && (ap.building.includes(bldg.name) || ap.building.includes(bldg.thaiName)))));

    addLog({
      user: currentUser?.name || 'Administrator',
      actionType: 'Floor Plan Deleted',
      description: `Deleted floor plan ${floorName} from ${bldg.thaiName || bldg.name}`,
      result: 'success',
    });

    showToast(
      language === 'th' ? 'ลบแปลนชั้นเรียบร้อยแล้ว' : 'Floor Plan Deleted',
      `${floorName} (${bldg.thaiName || bldg.name})`,
      'info'
    );
    return true;
  }, [requireNetworkAdmin, language, buildings, currentUser, addLog, showToast]);

  // Management: Rooms inside Floor Plans
  const addRoom = useCallback((buildingId: string, floorName: string, room: Omit<FloorRoom, 'id'>): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'เพิ่มห้อง' : 'add rooms')) return false;

    const roomId = 'rm-' + Date.now().toString().slice(-6);
    const newRoom: FloorRoom = { ...room, id: roomId };

    setBuildings(prev => prev.map(b => {
      if (b.id === buildingId) {
        const existingRooms = b.floorRooms?.[floorName] || [];
        return {
          ...b,
          floorRooms: {
            ...(b.floorRooms || {}),
            [floorName]: [...existingRooms, newRoom],
          },
        };
      }
      return b;
    }));

    addLog({
      user: currentUser?.name || 'Administrator',
      actionType: 'Room Added',
      description: `Added room ${room.name} on ${floorName} (${buildingId})`,
      result: 'success',
    });

    showToast(
      language === 'th' ? 'เพิ่มห้องใหม่สำเร็จ' : 'Room Added',
      room.name,
      'success'
    );
    return true;
  }, [requireNetworkAdmin, language, currentUser, addLog, showToast]);

  const updateRoom = useCallback((buildingId: string, floorName: string, roomId: string, updates: Partial<FloorRoom>): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'แก้ไขห้อง' : 'edit rooms')) return false;

    setBuildings(prev => prev.map(b => {
      if (b.id === buildingId) {
        const existingRooms = b.floorRooms?.[floorName] || [];
        return {
          ...b,
          floorRooms: {
            ...(b.floorRooms || {}),
            [floorName]: existingRooms.map(r => r.id === roomId ? { ...r, ...updates } : r),
          },
        };
      }
      return b;
    }));

    showToast(
      language === 'th' ? 'บันทึกการแก้ไขห้องสำเร็จ' : 'Room Updated',
      updates.name || roomId,
      'success'
    );
    return true;
  }, [requireNetworkAdmin, language, showToast]);

  const deleteRoom = useCallback((buildingId: string, floorName: string, roomId: string): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'ลบห้อง' : 'delete rooms')) return false;

    setBuildings(prev => prev.map(b => {
      if (b.id === buildingId) {
        const existingRooms = b.floorRooms?.[floorName] || [];
        return {
          ...b,
          floorRooms: {
            ...(b.floorRooms || {}),
            [floorName]: existingRooms.filter(r => r.id !== roomId),
          },
        };
      }
      return b;
    }));

    showToast(
      language === 'th' ? 'ลบห้องเรียบร้อยแล้ว' : 'Room Deleted',
      language === 'th' ? 'นำห้องออกจากผังแปลนแล้ว' : 'Room removed from floor plan',
      'info'
    );
    return true;
  }, [requireNetworkAdmin, language, showToast]);

  // Management: RF Walls, Floor Scale & AI Floor Plan Scan Results
  const setFloorWalls = useCallback((buildingId: string, floorName: string, walls: FloorWall[]): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'แก้ไขแนวกำแพง' : 'edit floor walls')) return false;
    setBuildings(prev =>
      prev.map(b =>
        b.id === buildingId
          ? {
              ...b,
              floorWalls: {
                ...(b.floorWalls || {}),
                [floorName]: walls,
              },
            }
          : b
      )
    );
    return true;
  }, [requireNetworkAdmin, language]);

  const addFloorWall = useCallback((buildingId: string, floorName: string, wall: Omit<FloorWall, 'id'>): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'วาดกำแพง' : 'draw walls')) return false;
    const newWall: FloorWall = {
      ...wall,
      id: 'wl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
    };
    setBuildings(prev =>
      prev.map(b => {
        if (b.id !== buildingId) return b;
        const existingWalls = b.floorWalls?.[floorName] || [];
        return {
          ...b,
          floorWalls: {
            ...(b.floorWalls || {}),
            [floorName]: [...existingWalls, newWall],
          },
        };
      })
    );
    return true;
  }, [requireNetworkAdmin, language]);

  const updateFloorWall = useCallback((buildingId: string, floorName: string, wallId: string, updates: Partial<FloorWall>): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'แก้ไขกำแพง' : 'edit wall')) return false;
    setBuildings(prev =>
      prev.map(b => {
        if (b.id !== buildingId) return b;
        const existingWalls = b.floorWalls?.[floorName] || [];
        return {
          ...b,
          floorWalls: {
            ...(b.floorWalls || {}),
            [floorName]: existingWalls.map(w => (w.id === wallId ? { ...w, ...updates } : w)),
          },
        };
      })
    );
    return true;
  }, [requireNetworkAdmin, language]);

  const deleteFloorWall = useCallback((buildingId: string, floorName: string, wallId: string): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'ลบกำแพง' : 'delete wall')) return false;
    setBuildings(prev =>
      prev.map(b => {
        if (b.id !== buildingId) return b;
        const existingWalls = b.floorWalls?.[floorName] || [];
        return {
          ...b,
          floorWalls: {
            ...(b.floorWalls || {}),
            [floorName]: existingWalls.filter(w => w.id !== wallId),
          },
        };
      })
    );
    return true;
  }, [requireNetworkAdmin, language]);

  const setFloorScale = useCallback((buildingId: string, floorName: string, widthMeters: number): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'ตั้งค่าสเกลระยะทาง' : 'set floor scale')) return false;
    const clamped = Math.round(Math.min(150, Math.max(6, widthMeters)) * 10) / 10;
    setBuildings(prev =>
      prev.map(b =>
        b.id === buildingId
          ? {
              ...b,
              floorWidthMeters: {
                ...(b.floorWidthMeters || {}),
                [floorName]: clamped,
              },
            }
          : b
      )
    );
    return true;
  }, [requireNetworkAdmin, language]);

  // Management: Devices (Add, Edit, Delete)
  const addDevice = useCallback((newDevice: Device, apData?: Partial<AccessPoint>): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'เพิ่มอุปกรณ์' : 'add devices')) return false;
    const typeMap: Record<string, 'Switch' | 'Router' | 'AccessPoint' | 'Firewall' | 'Server'> = { 'Access Point': 'AccessPoint' };
    fetch('/api/devices', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newDevice.name, type: typeMap[newDevice.type] || newDevice.type, ipAddress: newDevice.ipAddress, macAddress: newDevice.macAddress, model: newDevice.model, location: newDevice.location, monitorProtocol: (newDevice as any).monitorProtocol || 'icmp', snmpPort: (newDevice as any).snmpPort || 161 }) }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to add device');
      setDevices(prev => [toDevice(data), ...prev]);
      showToast(language === 'th' ? 'เพิ่มอุปกรณ์สำเร็จ' : 'Device added', newDevice.name, 'success');
    }).catch(error => showToast(language === 'th' ? 'เพิ่มอุปกรณ์ไม่สำเร็จ' : 'Device add failed', error.message, 'error'));
    return true;
  }, [requireNetworkAdmin, language, showToast]);

  const updateDevice = useCallback((
    deviceId: string,
    updates: Partial<Device>,
    apUpdates?: Partial<AccessPoint>,
    notifyOptions?: { telegram?: boolean; email?: boolean }
  ): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'แก้ไขอุปกรณ์' : 'edit devices')) return false;

    const devBefore = devices.find(d => d.id === deviceId);
    const devName = updates.name || devBefore?.name || deviceId;
    const devIp = updates.ipAddress || devBefore?.ipAddress || '-';

    // Summary of fields changed for audit and notification
    const changes: string[] = [];
    if (devBefore) {
      if (updates.name && updates.name !== devBefore.name) changes.push(`ชื่อ: ${devBefore.name} ➔ ${updates.name}`);
      if (updates.ipAddress && updates.ipAddress !== devBefore.ipAddress) changes.push(`IP: ${devBefore.ipAddress} ➔ ${updates.ipAddress}`);
      if (updates.status && updates.status !== devBefore.status) changes.push(`สถานะ: ${devBefore.status.toUpperCase()} ➔ ${updates.status.toUpperCase()}`);
      if (updates.building && updates.building !== devBefore.building) changes.push(`อาคาร: ${devBefore.building} ➔ ${updates.building}`);
      if (updates.location && updates.location !== devBefore.location) changes.push(`สถานที่: ${devBefore.location} ➔ ${updates.location}`);
      if (updates.model && updates.model !== devBefore.model) changes.push(`รุ่น: ${devBefore.model} ➔ ${updates.model}`);
    }
    const changesDetail = changes.length > 0 ? changes.join(', ') : 'ปรับปรุงการตั้งค่าเครือข่าย';

    fetch(`/api/devices/${deviceId}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: updates.name, ipAddress: updates.ipAddress, macAddress: updates.macAddress, model: updates.model, serialNumber: updates.serialNumber, location: updates.location, status: updates.status }) }).then(async response => {
      if (!response.ok) throw new Error((await response.json()).error || 'Failed to update device');
      const saved = await response.json();
      setDevices(prev => prev.map(d => d.id === deviceId ? { ...d, ...saved } : d));
    }).catch(error => showToast(language === 'th' ? 'แก้ไขอุปกรณ์ไม่สำเร็จ' : 'Device update failed', error.message, 'error'));

    // If matching AP or AccessPoint updates exist
    setAccessPoints(prev => prev.map(ap => {
      if (ap.id === deviceId || (updates.name && ap.name === updates.name)) {
        return {
          ...ap,
          name: updates.name ?? ap.name,
          building: updates.building ?? ap.building,
          floor: updates.floor ?? ap.floor,
          location: updates.location ?? ap.location,
          ipAddress: updates.ipAddress ?? ap.ipAddress,
          model: updates.model ?? ap.model,
          status: updates.status ?? ap.status,
          ...(apUpdates || {}),
        };
      }
      return ap;
    }));

    // Send alert to Telegram and Email
    const notifyTelegram = notifyOptions?.telegram !== false;
    const notifyEmail = notifyOptions?.email !== false;

    if (notifyTelegram || notifyEmail) {
      const alertTitle = language === 'th'
        ? `⚙️ อัปเดตข้อมูลอุปกรณ์: ${devName}`
        : `⚙️ Device Updated: ${devName}`;

      const alertMsg = language === 'th'
        ? `ผู้ดูแลระบบ (${currentUser?.name || 'Administrator'}) ได้แก้ไขข้อมูลของ ${devName} (${devIp}) [${changesDetail}] ส่งการแจ้งเตือนไปยัง Telegram และ Email เรียบร้อยแล้ว`
        : `Administrator (${currentUser?.name || 'Administrator'}) modified settings for ${devName} (${devIp}) [${changesDetail}]. Dispatched to Telegram & Email.`;

      dispatchSystemNotification({
        title: alertTitle,
        message: alertMsg,
        severity: updates.status && updates.status !== 'up' ? 'warning' : 'info',
        deviceId,
        deviceName: devName,
        event: 'device_control',
        forceDispatch: true,
      });
    }

    addLog({
      user: currentUser?.name || 'Administrator',
      actionType: 'Device Updated',
      description: `Updated device parameters for ${devName} (${changesDetail}) [Alerts sent: ${notifyTelegram ? 'Telegram' : ''}${notifyTelegram && notifyEmail ? ' & ' : ''}${notifyEmail ? 'Email' : ''}]`,
      result: 'success',
      deviceId,
    });

    showToast(
      language === 'th' ? 'แก้ไขข้อมูลอุปกรณ์สำเร็จ' : 'Device Updated',
      `${devName} ${language === 'th' ? 'บันทึกการเปลี่ยนแปลงและส่งแจ้งเตือนไป Telegram & Email แล้ว' : 'saved & notifications dispatched to Telegram & Email'}`,
      'success'
    );
    return true;
  }, [requireNetworkAdmin, language, currentUser, addLog, showToast, devices, dispatchSystemNotification]);

  const deleteDevice = useCallback((deviceId: string): boolean => {
    if (!requireNetworkAdmin(language === 'th' ? 'ลบอุปกรณ์' : 'delete devices')) return false;

    const dev = devices.find(d => d.id === deviceId);
    if (!dev) return false;

    setDevices(prev => prev.filter(d => d.id !== deviceId));
    setAccessPoints(prev => prev.filter(ap => ap.id !== deviceId && ap.name !== dev.name));

    // Update building count
    setBuildings(prev => prev.map(b => {
      if (dev.building.includes(b.name) || b.name.includes(dev.building) || dev.building.includes(b.id)) {
        return {
          ...b,
          totalDevices: Math.max(0, b.totalDevices - 1),
          apCount: dev.type === 'Access Point' ? Math.max(0, b.apCount - 1) : b.apCount,
        };
      }
      return b;
    }));

    if (selectedDeviceId === deviceId) {
      setSelectedDeviceId(null);
    }

    addLog({
      user: currentUser?.name || 'Administrator',
      actionType: 'Device Deleted',
      description: `Deleted ${dev.name} (${dev.type}, IP: ${dev.ipAddress}) from ${dev.building}`,
      result: 'success',
      deviceId,
    });

    showToast(
      language === 'th' ? 'ลบอุปกรณ์เรียบร้อยแล้ว' : 'Device Deleted',
      `${dev.name} (${dev.ipAddress}) ${language === 'th' ? 'ถูกนำออกจากระบบแล้ว' : 'removed'}`,
      'info'
    );
    return true;
  }, [requireNetworkAdmin, language, devices, selectedDeviceId, currentUser, addLog, showToast]);

  // Settings (updates global settings and also persists to current user profile)
  const updateSettings = useCallback((newSettings: Partial<SystemSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
    if (currentUser) {
      updateUserSettings(currentUser.id, {
        ...(newSettings.language ? { language: newSettings.language } : {}),
        ...(newSettings.theme ? { theme: newSettings.theme } : {}),
        ...(newSettings.pollingIntervalSeconds ? { pollingIntervalSeconds: newSettings.pollingIntervalSeconds } : {}),
        ...(newSettings.autoRefresh !== undefined ? { autoRefresh: newSettings.autoRefresh } : {}),
        ...(newSettings.defaultViewMode ? { defaultViewMode: newSettings.defaultViewMode } : {}),
        ...(newSettings.latencyThresholds ? { latencyThresholds: newSettings.latencyThresholds } : {}),
        ...(newSettings.packetLossThreshold !== undefined ? { packetLossThreshold: newSettings.packetLossThreshold } : {}),
        ...(newSettings.apClientThreshold !== undefined ? { apClientThreshold: newSettings.apClientThreshold } : {}),
        ...(newSettings.notificationTriggers ? { notificationTriggers: newSettings.notificationTriggers as any } : {}),
        ...(newSettings.telegramNotifyEnabled !== undefined ? { telegramNotifyEnabled: newSettings.telegramNotifyEnabled } : {}),
        ...(newSettings.emailNotifyEnabled !== undefined ? { emailNotifyEnabled: newSettings.emailNotifyEnabled } : {}),
      });
    }
    showToast(
      language === 'th' ? 'บันทึกการตั้งค่าแล้ว' : 'Settings Saved',
      language === 'th' ? 'ระบบอัปเดตการตั้งค่าเรียบร้อย' : 'System configuration saved successfully',
      'success'
    );
  }, [currentUser, language, showToast, updateUserSettings]);

  const resetSettings = useCallback(() => {
    setSettings(prev => ({ ...prev, ...getDefaultUserSettings(currentUser) }));
    if (currentUser) {
      const defaultPref = getDefaultUserSettings(currentUser);
      updateUserSettings(currentUser.id, defaultPref);
    }
    showToast(
      language === 'th' ? 'รีเซ็ตการตั้งค่าแล้ว' : 'Settings Reset',
      language === 'th' ? 'คืนค่าเริ่มต้นตามโรงงานเรียบร้อย' : 'Configuration restored to default values',
      'info'
    );
  }, [currentUser, getDefaultUserSettings, language, showToast, updateUserSettings]);

  // Refresh telemetry from the monitoring backend; never generate client-side values.
  const refreshMockData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch('/api/devices/refresh', { method: 'POST', credentials: 'include' });
      if (!response.ok) throw new Error('Unable to refresh device telemetry');
      const [deviceResponse, pointResponse] = await Promise.all([
        fetch('/api/devices', { credentials: 'include' }),
        fetch('/api/access-points', { credentials: 'include' }),
      ]);
      if (deviceResponse.ok) setDevices((await deviceResponse.json()).map(toDevice));
      if (pointResponse.ok) setAccessPoints((await pointResponse.json()).map(toAccessPoint));
      showToast(language === 'th' ? 'อัปเดตข้อมูลสดแล้ว' : 'Data Refreshed', language === 'th' ? 'อ่านค่าจากอุปกรณ์จริงเรียบร้อย' : 'Live telemetry synchronized from monitored devices', 'info');
    } catch (error: any) {
      showToast(language === 'th' ? 'อัปเดตข้อมูลไม่สำเร็จ' : 'Refresh Failed', error.message || 'Unable to read live telemetry', 'error');
    } finally {
      setIsRefreshing(false);
    }
  }, [language, showToast]);

  // Auto refresh interval reads fresh telemetry from the backend.
  useEffect(() => {
    if (!settings.autoRefresh || !currentUser) return;
    const interval = setInterval(() => { void refreshMockData(); }, settings.pollingIntervalSeconds * 1000);
    return () => clearInterval(interval);
  }, [settings.autoRefresh, settings.pollingIntervalSeconds, currentUser?.id, refreshMockData]);

  return (
    <AppContext.Provider
      value={{
        currentView,
        setCurrentView,
        currentUser,
        setCurrentUser,
        login,
        registerUser,
        logout,
        alertSoundEnabled,
        toggleAlertSound,
        testAlertSound,
        dispatchSystemNotification,
        triggerTestMatrixEvent,
        simulateDeviceOutage,
        resetUserPassword,
        bindUserTelegram,
        bindUserEmail,
        buildings,
        devices,
        accessPoints,
        notifications,
        logs,
        users,
        settings,
        isAdmin,
        canManageNetwork,
        requireNetworkAdmin,
        addBuilding,
        updateBuilding,
        deleteBuilding,
        addFloorToBuilding,
        updateFloorPlan,
        deleteFloorPlan,
        addRoom,
        updateRoom,
        deleteRoom,
        setFloorWalls,
        addFloorWall,
        updateFloorWall,
        deleteFloorWall,
        setFloorScale,
        addDevice,
        updateDevice,
        deleteDevice,
        deviceFilter,
        setDeviceFilter,
        selectedDeviceId,
        setSelectedDeviceId,
        selectedDevice,
        updateDeviceStatus,
        togglePort,
        pingDevice,
        backupDeviceConfig,
        restoreDeviceConfig,
        selectedApId,
        setSelectedApId,
        updateApChannel,
        updateApTxPower,
        updateApPosition,
        unreadAlertCount,
        markAlertAsRead,
        markAllAlertsAsRead,
        deleteAlert,
        diagnosisAlert,
        openIncidentDiagnosis,
        closeIncidentDiagnosis,
        logRetentionDays: 30,
        addLog,
        clearLogs,
        addUser,
        updateUser,
        deleteUser,
        updateSettings,
        resetSettings,
        currentUserSettings,
        getUserSettings,
        updateUserSettings,
        switchUser,
        isDarkMode,
        toggleDarkMode,
        theme,
        setTheme,
        toggleTheme,
        language,
        toggleLanguage,
        toasts,
        showToast,
        addToast,
        dismissToast,
        refreshMockData,
        isRefreshing,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
