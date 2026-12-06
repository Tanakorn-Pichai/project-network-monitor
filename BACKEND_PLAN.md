/plan

# Master Backend & PostgreSQL Implementation Plan — FBA Network NOC

> **วิธีใช้ไฟล์นี้:** ใช้เป็น **Single Source of Truth** และสามารถส่งไฟล์นี้ทั้งไฟล์ให้ AI Coding Agent เพื่อสร้างระบบ Backend + PostgreSQL Database ให้ตรงกับโค้ด Frontend ปัจจุบันทั้งหมด โดยไม่มีข้อขัดแย้งระหว่างสคีมา, API และหน้าจอ

---

## 0. คำสั่งสำหรับ AI Agent (Execution Rules)

เมื่อนำแผนนี้ไปลงมือเขียนโค้ด ให้ปฏิบัติตามกติกาต่อไปนี้อย่างเคร่งครัด:
1. **วิเคราะห์โค้ดที่มีอยู่ก่อนแก้**: อ่าน `src/types/index.ts`, `src/data/mockData.ts`, `src/context/AppContext.tsx`, `src/components/topology/TopologyView.tsx`, `src/components/wifi/WifiHeatmapView.tsx` และ `server.ts` เพื่อรักษา Type Contract ของ Frontend ให้ทำงานต่อได้ทันที
2. **ห้ามเปลี่ยน Tech Stack หลัก**: ใช้ **Node.js + Express + TypeScript + Prisma ORM + PostgreSQL 16 + JWT (`HttpOnly` Cookie) + bcryptjs + Zod**
3. **ย้ายจาก `localStorage` และ Mock Data ทั้งหมดลง PostgreSQL**: ยกเว้นเฉพาะ UI preference เล็กน้อยที่ไม่ได้เป็นข้อมูลธุรกิจ (เช่น `fba_dismissed_metric_dots`)
4. **คงความสามารถเดิมทั้งหมด**: ห้ามทำฟีเจอร์ Notification เดิมใน `server.ts` พัง (Telegram Bot API, Resend/SMTP Email, Event Matrix Test) แต่ให้ย้าย Config จากตัวแปร in-memory ลงตาราง `system_settings` และ `user_settings`
5. **Security by Default**: ห้ามส่ง `passwordHash` หรือ Secret Key (Telegram Token, SMTP Password, API Key, SNMP Community) กลับไปให้ Frontend แบบ Plain Text และบังคับตรวจสิทธิ์ `Admin` ที่ฝั่ง Server ทุก Route ที่มีการแก้ไข/ลบ/สั่งงานอุปกรณ์

---

## 1. Tech Stack & System Architecture

```mermaid
flowchart TB
    FE["Frontend (React + Vite + Tailwind)"]
    API["Express REST API + Zod + Auth/RBAC Middleware"]
    SSE["SSE Real-Time Stream (/api/stream/events)"]
    WORKER["Background Poller (ICMP Ping + SNMP v2c/v3)"]
    TOPO["Topology & Cascading Outage Engine"]
    NOTIF["Notification Service (Telegram Bot + Resend/SMTP)"]
    PG[("PostgreSQL 16 + Prisma ORM")]
    FILES[("File Storage (uploads/plans หรือ S3/MinIO)")]

    FE <-->|"HTTPS JSON + HttpOnly Cookie"| API
    FE <---"Live Telemetry & Alerts"| SSE
    API --> PG
    API --> FILES
    API --> NOTIF
    WORKER --> TOPO
    TOPO --> PG
    TOPO --> NOTIF
    TOPO --> SSE
```

| ส่วนประกอบ | เทคโนโลยี | หมายเหตุ |
|---|---|---|
| **Runtime & Server** | Node.js 20+ / Express / TypeScript (`tsx`) | ต่อยอดจาก `server.ts` เดิม |
| **Database & ORM** | **PostgreSQL 16** + **Prisma ORM** | ใช้ `prisma migrate` + `prisma/seed.ts` |
| **Auth & Security** | `jsonwebtoken` + `bcryptjs` (cost 12) + `cookie-parser` | เก็บ JWT ใน `HttpOnly` Cookie + เข้ารหัส Secrets ด้วย `AES-256-GCM` |
| **Validation** | `zod` | ตรวจ IP, MAC, พิกัด 0–100, ประเภทวัสดุกำแพง, สเกลเมตร |
| **File Upload** | `multer` | อัปโหลดรูปแปลนอาคาร (PNG/JPG/WebP ≤ 10MB) เก็บไฟล์แล้วบันทึก URL ลง DB |
| **Real-Time** | Server-Sent Events (SSE) | ดันการเปลี่ยนสถานะอุปกรณ์และ Alert ใหม่ขึ้นหน้าจอทันที |
| **Network Monitoring** | ICMP (`ping`) + SNMP (`net-snmp`) | รองรับทั้งอุปกรณ์ที่เปิด SNMP และ AP ที่รองรับเฉพาะ ICMP |

---

## 2. Frontend Codebase Audit (Mapping ข้อมูลและทุกหน้าจอ)

### 2.1 Mapping แหล่งข้อมูลเดิม → ตาราง PostgreSQL

| ข้อมูลเดิม (`mockData.ts` / `localStorage` / `server.ts`) | ตาราง PostgreSQL |
|---|---|
| `INITIAL_USERS` / `fba_system_users` | `users` |
| `perUserSettingsStore` / `fba_user_settings_*` | `user_settings` |
| `fba_auth_session` | JWT ใน `HttpOnly` Cookie (`GET /api/auth/me`) |
| `INITIAL_BUILDINGS` / `fba_buildings` | `buildings`, `floors`, `floor_rooms`, `floor_walls` |
| `INITIAL_DEVICES` / `fba_devices` | `devices`, `device_ports` |
| `INITIAL_ACCESS_POINTS` / `fba_access_points` | `access_points` (1:1 กับ `devices`) |
| `fba_topology_node_positions` | `topology_node_positions` |
| `fba_topology_custom_links` | `topology_links` |
| `INITIAL_NOTIFICATIONS` | `alerts`, `alert_timeline_events` |
| `INITIAL_LOGS` / `fba_audit_logs` | `audit_logs` (Retention 30 วัน) |
| `INITIAL_SETTINGS` / `notificationSettings` | `system_settings` |
| Backup/Restore Config ใน `AppContext.tsx` | `device_config_backups` |
| กราฟ Telemetry & Stability รายวัน | `device_metrics_history` |

### 2.2 Component-to-API Mapping

| หน้าจอ / Component | Read (`GET`) | Create / Update / Action (`POST` / `PUT` / `PATCH`) | Delete (`DELETE`) |
|---|---|---|---|
| `LoginView.tsx` | `GET /api/auth/me` | `POST /api/auth/login`, `POST /api/auth/register` | `POST /api/auth/logout` |
| `DashboardView.tsx` & `DayStabilityModal.tsx` | `GET /api/dashboard/summary`, `GET /api/devices`, `GET /api/alerts`, `GET /api/reports/stability/:date`, `GET /api/stream/events` | `POST /api/devices/refresh` | — |
| `DeviceListView.tsx`, `AddDeviceModal.tsx`, `EditDeviceModal.tsx` | `GET /api/devices`, `GET /api/buildings` | `POST /api/devices`, `PATCH /api/devices/:id`, `POST /api/devices/refresh` | `DELETE /api/devices/:id` |
| `DeviceDetailModal.tsx` & `DeviceControlModal.tsx` | `GET /api/devices/:id`, `GET /api/devices/:id/metrics`, `GET /api/devices/:id/backups` | `POST /api/devices/:id/ping`, `POST /api/devices/:id/reboot`, `PATCH /api/devices/:id/ports/:portNo`, `PATCH /api/devices/:id/status`, `POST /api/devices/:id/backups`, `POST /api/devices/:id/restore` | `DELETE /api/devices/:id` |
| `TopologyView.tsx` | `GET /api/topology` | `PUT /api/topology/positions`, `POST /api/topology/links`, `PATCH /api/devices/:id/status` | `DELETE /api/topology/positions`, `DELETE /api/topology/links/:id`, `POST /api/topology/links/reset`, `DELETE /api/devices/:id` |
| `WifiHeatmapView.tsx`, `AddFloorPlanModal.tsx`, `ManageFloorPlanModal.tsx` | `GET /api/buildings`, `GET /api/access-points` | `POST /api/buildings`, `PATCH /api/buildings/:id`, `POST /api/buildings/:id/floors`, `PATCH /api/floors/:floorId`, `PATCH /api/floors/:floorId/scale`, `POST /api/floors/:floorId/rooms`, `PATCH /api/floors/:floorId/rooms/:roomId`, `POST /api/floors/:floorId/walls`, `PATCH /api/floors/:floorId/walls/:wallId`, `PATCH /api/access-points/:deviceId`, `POST /api/access-points/:deviceId/reboot` | `DELETE /api/buildings/:id`, `DELETE /api/floors/:floorId`, `DELETE /api/floors/:floorId/rooms/:roomId`, `DELETE /api/floors/:floorId/walls/:wallId`, `DELETE /api/floors/:floorId/walls` |
| `AlertsView.tsx` & `IncidentDiagnosisModal.tsx` | `GET /api/alerts`, `GET /api/alerts/:id` | `PATCH /api/alerts/:id/read`, `PATCH /api/alerts/read-all`, `POST /api/devices/:id/simulate-outage` | `DELETE /api/alerts/:id` |
| `LogsView.tsx` | `GET /api/logs` | — (Backend บันทึกอัตโนมัติทุก Action) | `DELETE /api/logs` |
| `ReportsView.tsx` | `GET /api/reports/overview`, `GET /api/reports/export` | — | — |
| `UsersView.tsx` | `GET /api/users` | `POST /api/users`, `PATCH /api/users/:id`, `PATCH /api/users/:id/password`, `PATCH /api/users/:id/bindings` | `DELETE /api/users/:id` |
| `SettingsView.tsx` | `GET /api/settings`, `GET /api/users/:id/settings` | `PATCH /api/settings`, `PUT /api/users/:id/settings`, `POST /api/notifications/test-telegram`, `POST /api/notifications/test-email`, `POST /api/notifications/test-matrix-trigger` | `POST /api/settings/reset` |

---

## 3. Unified Database Schema (`prisma/schema.prisma` สำหรับ PostgreSQL)

> สคีมานี้รวมทุกฟิลด์ที่ดีที่สุดเข้าด้วยกันเป็นมาตรฐานเดียว: ใช้ชื่อฟิลด์ตรงกับ `src/types/index.ts`, รองรับ ICMP-only AP (ผูก `connectedMac` และ `sourcePortId` จาก Switch), รองรับ Cascading Outage (`isCascaded`, `rootCauseDeviceId`), Backup Checksum (`checksumSha256`) และเวลาทุกคอลัมน์เป็น `TIMESTAMPTZ` อัตโนมัติใน PostgreSQL

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ==================== ENUMS ====================

enum UserRole {
  Admin
  User
}

enum UserStatus {
  active
  suspended
  inactive
}

enum DeviceType {
  Switch
  Router
  AccessPoint @map("Access Point")
  Firewall
  Server
}

enum DeviceStatus {
  up
  down
  warning
}

enum MonitorProtocol {
  icmp
  snmp_v2c
  snmp_v3
  api
}

enum PortStatus {
  up
  down
  disabled
}

enum WallMaterial {
  concrete
  brick
  wood
  drywall
  glass
  metal
}

enum WifiBand {
  BAND_2_4GHZ @map("2.4GHz")
  BAND_5GHZ   @map("5GHz")
  BAND_6GHZ   @map("6GHz")
}

enum SeverityLevel {
  critical
  warning
  recovery
  info
  average
  high
  disaster
}

enum AlertStatus {
  read
  unread
}

enum LogCategory {
  event
  notification
  access
}

enum ActionResult {
  success
  failed
  pending
}

// ==================== 1. USERS & SETTINGS ====================

model User {
  id                String        @id @default(uuid())
  username          String?       @unique
  name              String
  email             String        @unique
  passwordHash      String        @map("password_hash")
  role              UserRole      @default(User)
  status            UserStatus    @default(active)
  department        String        @default("")
  phone             String?
  avatarUrl         String?       @map("avatar_url")
  authProvider      String        @default("email") @map("auth_provider")
  telegramChatId    String?       @map("telegram_chat_id")
  telegramUsername  String?       @map("telegram_username")
  telegramBoundAt   DateTime?     @map("telegram_bound_at")
  notificationEmail String?       @map("notification_email")
  permissions       Json          @default("{\"canControlDevices\":false,\"canManageUsers\":false,\"canEditSettings\":false,\"canViewLogs\":true}")
  lastLoginAt       DateTime?     @map("last_login_at")
  lastActivityAt    DateTime      @default(now()) @map("last_activity_at")
  createdAt         DateTime      @default(now()) @map("created_at")
  updatedAt         DateTime      @updatedAt @map("updated_at")

  settings          UserSettings?
  auditLogs         AuditLog[]
  configBackups     DeviceConfigBackup[]

  @@map("users")
}

model UserSettings {
  userId                 String   @id @map("user_id")
  user                   User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  theme                  String   @default("light")
  language               String   @default("th")
  alertSoundEnabled      Boolean  @default(true) @map("alert_sound_enabled")
  soundVolume            Int      @default(80) @map("sound_volume")
  pollingIntervalSeconds Int      @default(30) @map("polling_interval_seconds")
  autoRefresh            Boolean  @default(true) @map("auto_refresh")
  defaultViewMode        String   @default("table") @map("default_view_mode")
  telegramNotifyEnabled  Boolean  @default(true) @map("telegram_notify_enabled")
  personalTelegramChatId String?  @map("personal_telegram_chat_id")
  emailNotifyEnabled     Boolean  @default(true) @map("email_notify_enabled")
  personalEmail          String?  @map("personal_email")
  notificationTriggers   Json     @default("{\"onDeviceDown\":true,\"onDeviceWarning\":true,\"onLatencyCritical\":true,\"onApOverload\":true,\"onUserLogin\":false,\"onConfigChange\":true,\"onDeviceControl\":true}") @map("notification_triggers")
  latencyWarningMs       Int      @default(50) @map("latency_warning_ms")
  latencyCriticalMs      Int      @default(120) @map("latency_critical_ms")
  packetLossThreshold    Float    @default(5.0) @map("packet_loss_threshold")
  apClientThreshold      Int      @default(35) @map("ap_client_threshold")
  updatedAt              DateTime @updatedAt @map("updated_at")

  @@map("user_settings")
}

// ==================== 2. BUILDINGS, FLOORS, ROOMS & WALLS ====================

model Building {
  id        String   @id @default(uuid())
  code      String   @unique
  name      String
  thaiName  String   @map("thai_name")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  floors    Floor[]
  devices   Device[]

  @@map("buildings")
}

model Floor {
  id           String   @id @default(uuid())
  buildingId   String   @map("building_id")
  building     Building @relation(fields: [buildingId], references: [id], onDelete: Cascade)
  name         String
  sortOrder    Int      @default(1) @map("sort_order")
  planImageUrl String?  @map("plan_image_url")
  widthMeters  Float    @default(40.0) @map("width_meters")
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")

  rooms        FloorRoom[]
  walls        FloorWall[]
  devices      Device[]

  @@unique([buildingId, name])
  @@map("floors")
}

model FloorRoom {
  id          String   @id @default(uuid())
  floorId     String   @map("floor_id")
  floor       Floor    @relation(fields: [floorId], references: [id], onDelete: Cascade)
  name        String
  nameEn      String?  @map("name_en")
  vlan        Int?
  capacity    Int?
  description String?
  x           Float    // 0-100 (%)
  y           Float    // 0-100 (%)
  width       Float    // 0-100 (%)
  height      Float    // 0-100 (%)
  createdAt   DateTime @default(now()) @map("created_at")

  @@index([floorId])
  @@map("floor_rooms")
}

model FloorWall {
  id        String       @id @default(uuid())
  floorId   String       @map("floor_id")
  floor     Floor        @relation(fields: [floorId], references: [id], onDelete: Cascade)
  x1        Float        // 0-100 (%)
  y1        Float        // 0-100 (%)
  x2        Float        // 0-100 (%)
  y2        Float        // 0-100 (%)
  material  WallMaterial @default(concrete)
  label     String?
  createdAt DateTime     @default(now()) @map("created_at")

  @@index([floorId])
  @@map("floor_walls")
}

// ==================== 3. DEVICES, PORTS & ACCESS POINTS ====================

model Device {
  id               String          @id @default(uuid())
  deviceCode       String?         @unique @map("device_code")
  name             String
  type             DeviceType
  ipAddress        String          @unique @map("ip_address")
  macAddress       String          @default("") @map("mac_address")
  model            String          @default("")
  serialNumber     String          @default("") @map("serial_number")
  firmware         String          @default("")
  buildingId       String?         @map("building_id")
  building         Building?       @relation(fields: [buildingId], references: [id], onDelete: SetNull)
  floorId          String?         @map("floor_id")
  floor            Floor?          @relation(fields: [floorId], references: [id], onDelete: SetNull)
  location         String          @default("")

  // Protocol configuration (ICMP-only หรือ SNMP v2c/v3)
  monitorProtocol  MonitorProtocol @default(icmp) @map("monitor_protocol")
  snmpCommunityEnc String?         @map("snmp_community_enc")
  snmpPort         Int             @default(161) @map("snmp_port")
  pollEnabled      Boolean         @default(true) @map("poll_enabled")

  // Latest Telemetry Snapshot
  status           DeviceStatus    @default(up)
  responseTime     Float           @default(0) @map("response_time_ms")
  packetLossPct    Float           @default(0) @map("packet_loss_pct")
  uptimeSeconds    BigInt          @default(0) @map("uptime_seconds")
  trafficInMbps    Float           @default(0) @map("traffic_in_mbps")
  trafficOutMbps   Float           @default(0) @map("traffic_out_mbps")
  cpuUsage         Float           @default(0) @map("cpu_usage")
  memoryUsage      Float           @default(0) @map("memory_usage")
  storageUsage     Float           @default(0) @map("storage_usage")
  temperature      Float           @default(0)
  lastCheckedAt    DateTime?       @map("last_checked_at")
  createdAt        DateTime        @default(now()) @map("created_at")
  updatedAt        DateTime        @updatedAt @map("updated_at")

  ports            DevicePort[]
  accessPoint      AccessPoint?
  nodePosition     TopologyNodePosition?
  outgoingLinks    TopologyLink[]        @relation("SourceDevice")
  incomingLinks    TopologyLink[]        @relation("TargetDevice")
  metrics          DeviceMetricHistory[]
  alerts           NotificationAlert[]   @relation("AlertDevice")
  rootCauseAlerts  NotificationAlert[]   @relation("AlertRootCause")
  auditLogs        AuditLog[]
  configBackups    DeviceConfigBackup[]

  @@index([type])
  @@index([status])
  @@index([buildingId, floorId])
  @@map("devices")
}

model DevicePort {
  id           String         @id @default(uuid())
  deviceId     String         @map("device_id")
  device       Device         @relation(fields: [deviceId], references: [id], onDelete: Cascade)
  portNumber   Int            @map("port_number")
  name         String
  status       PortStatus     @default(up)
  speed        String         @default("1 Gbps")
  vlan         Int            @default(1)
  poeWatts     Float?         @map("poe_watts")
  connectedMac String?        @map("connected_mac") // ใช้จับคู่ AP ที่ได้เฉพาะ ICMP กับพอร์ต Switch
  updatedAt    DateTime       @updatedAt @map("updated_at")

  sourceLinks  TopologyLink[] @relation("SourcePort")
  targetLinks  TopologyLink[] @relation("TargetPort")

  @@unique([deviceId, portNumber])
  @@map("device_ports")
}

model AccessPoint {
  deviceId       String   @id @map("device_id")
  device         Device   @relation(fields: [deviceId], references: [id], onDelete: Cascade)
  x              Float    @default(50) // 0-100 (%)
  y              Float    @default(50) // 0-100 (%)
  signalStrength Int      @default(-55) @map("signal_strength")
  txPowerDbm     Int      @default(20) @map("tx_power_dbm")
  clientsCount   Int      @default(0) @map("clients_count")
  channel        Int      @default(36)
  frequency      WifiBand @default(BAND_5GHZ)
  coverageRadius Float    @default(25) @map("coverage_radius")
  updatedAt      DateTime @updatedAt @map("updated_at")

  @@map("access_points")
}

// ==================== 4. NETWORK TOPOLOGY ====================

model TopologyNodePosition {
  nodeKey   String   @id @map("node_key") // device.id หรือ "NODE-WAN"
  deviceId  String?  @unique @map("device_id")
  device    Device?  @relation(fields: [deviceId], references: [id], onDelete: Cascade)
  x         Float
  y         Float
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("topology_node_positions")
}

model TopologyLink {
  id             String      @id @default(uuid())
  sourceNodeKey  String      @map("source_node_key") // Upstream node ID หรือ "NODE-WAN"
  targetNodeKey  String      @map("target_node_key") // Downstream node ID
  sourceDeviceId String?     @map("source_device_id")
  sourceDevice   Device?     @relation("SourceDevice", fields: [sourceDeviceId], references: [id], onDelete: Cascade)
  targetDeviceId String?     @map("target_device_id")
  targetDevice   Device?     @relation("TargetDevice", fields: [targetDeviceId], references: [id], onDelete: Cascade)
  sourcePortId   String?     @map("source_port_id")
  sourcePort     DevicePort? @relation("SourcePort", fields: [sourcePortId], references: [id], onDelete: SetNull)
  targetPortId   String?     @map("target_port_id")
  targetPort     DevicePort? @relation("TargetPort", fields: [targetPortId], references: [id], onDelete: SetNull)
  linkSpeed      String      @default("1G") @map("link_speed")
  isCustom       Boolean     @default(true) @map("is_custom")
  createdAt      DateTime    @default(now()) @map("created_at")

  @@unique([sourceNodeKey, targetNodeKey])
  @@index([sourceNodeKey])
  @@index([targetNodeKey])
  @@map("topology_links")
}

// ==================== 5. METRICS, ALERTS, LOGS & BACKUPS ====================

model DeviceMetricHistory {
  id             BigInt       @id @default(autoincrement())
  deviceId       String       @map("device_id")
  device         Device       @relation(fields: [deviceId], references: [id], onDelete: Cascade)
  recordedAt     DateTime     @default(now()) @map("recorded_at")
  status         DeviceStatus
  responseTimeMs Float?       @map("response_time_ms")
  packetLossPct  Float?       @map("packet_loss_pct")
  trafficInMbps  Float?       @map("traffic_in_mbps")
  trafficOutMbps Float?       @map("traffic_out_mbps")
  cpuUsage       Float?       @map("cpu_usage")
  memoryUsage    Float?       @map("memory_usage")
  temperature    Float?
  clientsCount   Int?         @map("clients_count")

  @@index([deviceId, recordedAt(sort: Desc)])
  @@map("device_metrics_history")
}

model NotificationAlert {
  id                String                  @id @default(uuid())
  deviceId          String?                 @map("device_id")
  device            Device?                 @relation("AlertDevice", fields: [deviceId], references: [id], onDelete: SetNull)
  rootCauseDeviceId String?                 @map("root_cause_device_id")
  rootCauseDevice   Device?                 @relation("AlertRootCause", fields: [rootCauseDeviceId], references: [id], onDelete: SetNull)
  isCascaded        Boolean                 @default(false) @map("is_cascaded")
  deviceName        String                  @map("device_name")
  deviceType        DeviceType              @map("device_type")
  ipAddress         String                  @map("ip_address")
  building          String                  @default("")
  location          String                  @default("")
  message           String
  severity          SeverityLevel
  alertType         String                  @default("warning") @map("alert_type")
  status            AlertStatus             @default(unread)
  details           String?
  rootCause         String?                 @map("root_cause")
  rootCauseEn       String?                 @map("root_cause_en")
  detectionMethod   String?                 @map("detection_method")
  triggerMetric     Json?                   @map("trigger_metric")
  secondaryMetrics  Json?                   @map("secondary_metrics")
  userImpact        String?                 @map("user_impact")
  recommendedAction String?                 @map("recommended_action")
  resolvedAt        DateTime?               @map("resolved_at")
  createdAt         DateTime                @default(now()) @map("created_at")

  timelineEvents    IncidentTimelineEvent[]

  @@index([status, createdAt(sort: Desc)])
  @@index([deviceId, createdAt(sort: Desc)])
  @@map("alerts")
}

model IncidentTimelineEvent {
  id          String            @id @default(uuid())
  alertId     String            @map("alert_id")
  alert       NotificationAlert @relation(fields: [alertId], references: [id], onDelete: Cascade)
  time        String
  title       String
  description String
  type        String            // normal | anomaly | trigger | action | recovery

  @@index([alertId])
  @@map("alert_timeline_events")
}

model AuditLog {
  id          BigInt       @id @default(autoincrement())
  category    LogCategory  @default(event)
  channel     String?
  deviceId    String?      @map("device_id")
  device      Device?      @relation(fields: [deviceId], references: [id], onDelete: SetNull)
  deviceName  String?      @map("device_name")
  userId      String?      @map("user_id")
  user        User?        @relation(fields: [userId], references: [id], onDelete: SetNull)
  actorName   String       @map("actor_name")
  actionType  String       @map("action_type")
  description String
  result      ActionResult @default(success)
  ipAddress   String?      @map("ip_address")
  details     Json?
  timestamp   DateTime     @default(now())

  @@index([timestamp(sort: Desc)])
  @@index([category, timestamp(sort: Desc)])
  @@map("audit_logs")
}

model DeviceConfigBackup {
  id             String   @id @default(uuid())
  deviceId       String   @map("device_id")
  device         Device   @relation(fields: [deviceId], references: [id], onDelete: Cascade)
  filename       String
  configContent  String   @map("config_content")
  checksumSha256 String   @map("checksum_sha256")
  createdById    String?  @map("created_by_id")
  createdBy      User?    @relation(fields: [createdById], references: [id], onDelete: SetNull)
  createdAt      DateTime @default(now()) @map("created_at")

  @@index([deviceId, createdAt(sort: Desc)])
  @@map("device_config_backups")
}

model SystemSettings {
  id                    Int      @id @default(1)
  facultyName           String   @map("faculty_name")
  facultyNameEn         String   @map("faculty_name_en")
  departmentName        String   @map("department_name")
  pollingIntervalSec    Int      @default(30) @map("polling_interval_sec")
  pingTimeoutMs         Int      @default(2000) @map("ping_timeout_ms")
  cpuThresholdPercent   Int      @default(85) @map("cpu_threshold_percent")
  packetLossThreshold   Float    @default(5.0) @map("packet_loss_threshold")
  latencyThresholds     Json     @default("{\"warning\":50,\"critical\":120}") @map("latency_thresholds")
  apClientThreshold     Int      @default(35) @map("ap_client_threshold")
  telegramNotifyEnabled Boolean  @default(false) @map("telegram_notify_enabled")
  telegramBotTokenEnc   String?  @map("telegram_bot_token_enc")
  telegramConfig        Json?    @map("telegram_config")
  emailNotifyEnabled    Boolean  @default(false) @map("email_notify_enabled")
  mailConfigEnc         Json?    @map("mail_config_enc")
  notificationTriggers  Json     @default("{}") @map("notification_triggers")
  updatedAt             DateTime @updatedAt @map("updated_at")

  @@map("system_settings")
}
```

> **หมายเหตุ Production Optimization:** เมื่อตาราง `device_metrics_history` เก็บข้อมูลเกิน 1–2 ล้านแถว สามารถเพิ่ม SQL Migration ทำ `PARTITION BY RANGE (recorded_at)` รายเดือน หรือเปิด Extension `timescaledb` บน PostgreSQL ได้โดยไม่ต้องแก้โค้ด Application

---

## 4. RESTful API & Real-Time Stream Specification

> มาตรฐาน Method: `GET` = อ่าน, `POST` = สร้าง/สั่งงาน, `PATCH` = แก้ไขบางฟิลด์, `PUT` = แทนที่/Upsert ทั้งชุด, `DELETE` = ลบ

### 4.1 Authentication (`/api/auth`)
| Method | Endpoint | สิทธิ์ | Payload / Response |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Req: `{ identifier, password }` → Set `HttpOnly` Cookie + `{ user, settings }` |
| `POST` | `/api/auth/register` | Public | Req: `{ name, email, password, department }` → `201 { user }` (role: `User`) |
| `POST` | `/api/auth/logout` | Auth | ล้าง Cookie + บันทึก `audit_logs` |
| `GET` | `/api/auth/me` | Auth | `{ user, settings }` |

### 4.2 Devices, Ports, Controls & Backups (`/api/devices`)
| Method | Endpoint | สิทธิ์ | รายละเอียด |
|---|---|---|---|
| `GET` | `/api/devices` | Auth | รองรับ `?search=&type=&buildingId=&floorId=&status=&sortBy=&order=` รวม `ports` และ `accessPoint` |
| `GET` | `/api/devices/:id` | Auth | ดึงข้อมูลอุปกรณ์รายตัว |
| `POST` | `/api/devices` | Admin | สร้าง Device (+ `ports` + `accessPoint` ใน Prisma `$transaction`) |
| `PATCH` | `/api/devices/:id` | Admin | แก้ไขข้อมูลอุปกรณ์, อาคาร/ชั้น, และข้อมูล RF ของ AP |
| `PATCH` | `/api/devices/:id/status` | Admin | เปลี่ยนสถานะ (`up`/`warning`/`down`) + คำนวณ Cascading Outage |
| `DELETE` | `/api/devices/:id` | Admin | ลบอุปกรณ์ (`onDelete: Cascade` ลบ ports, AP, topology links อัตโนมัติ) |
| `POST` | `/api/devices/refresh` | Auth | สั่ง Poller สแกนสถานะล่าสุด |
| `POST` | `/api/devices/:id/ping` | Auth | ส่ง ICMP Ping ทันที → `{ success, latencyMs, packetLossPct }` |
| `POST` | `/api/devices/:id/reboot` | Admin | สั่ง Reboot + บันทึก Log + ส่ง Notification |
| `PATCH` | `/api/devices/:id/ports/:portNumber` | Admin | `{ action: 'enable' \| 'disable' }` |
| `GET` | `/api/devices/:id/metrics` | Auth | `?range=24h\|7d\|30d` ดึงกราฟย้อนหลังจาก `device_metrics_history` |
| `GET` | `/api/devices/:id/backups` | Auth | ดึงประวัติ Backup ทั้งหมดของอุปกรณ์ |
| `POST` | `/api/devices/:id/backups` | Admin | สร้าง Config Backup + คำนวณ `checksumSha256` |
| `POST` | `/api/devices/:id/restore` | Admin | `{ backupId }` หรือ `{ filename, configContent }` |

### 4.3 Network Topology (`/api/topology`)
| Method | Endpoint | สิทธิ์ | รายละเอียด |
|---|---|---|---|
| `GET` | `/api/topology` | Auth | คืน `{ nodes[], positions, links[] }` พร้อมสถานะหลังคำนวณ Cascading Outage |
| `PUT` | `/api/topology/positions` | Admin | Upsert พิกัด `{ nodeKey, x, y }` |
| `DELETE` | `/api/topology/positions` | Admin | รีเซ็ตตำแหน่งโหนดทั้งหมดกลับเป็น Auto-layout |
| `POST` | `/api/topology/links` | Admin | สร้างสายเชื่อมต่อ `{ sourceNodeKey, targetNodeKey, sourcePortId?, targetPortId?, linkSpeed? }` |
| `DELETE` | `/api/topology/links/:id` | Admin | ลบเส้นเชื่อมต่อ |
| `POST` | `/api/topology/links/reset` | Admin | ลบ Custom Links และคืนค่าสายเชื่อมต่อเริ่มต้น |

### 4.4 Buildings, Floor Plans, Rooms, Walls & APs (`/api/buildings`, `/api/floors`, `/api/access-points`)
| Method | Endpoint | สิทธิ์ | รายละเอียด |
|---|---|---|---|
| `GET` | `/api/buildings` | Auth | ดึงอาคารทั้งหมดพร้อม `floors` (`rooms`, `walls`, `planImageUrl`, `widthMeters`) |
| `POST` / `PATCH` / `DELETE` | `/api/buildings` & `/api/buildings/:id` | Admin | จัดการอาคาร |
| `POST` | `/api/buildings/:id/floors` | Admin | `multipart/form-data` อัปโหลดรูปแปลน (`planImage`) + `name` + `widthMeters` |
| `PATCH` / `DELETE` | `/api/floors/:floorId` | Admin | แก้ไขชื่อ/เปลี่ยนรูปแปลน หรือลบชั้น |
| `PATCH` | `/api/floors/:floorId/scale` | Admin | อัปเดตความกว้างจริง `{ widthMeters }` |
| `POST` / `PATCH` / `DELETE` | `/api/floors/:floorId/rooms` & `/:roomId` | Admin | วาด/แก้ไข/ลบขอบเขตห้อง (`x, y, width, height, vlan, capacity`) |
| `POST` / `PATCH` / `DELETE` | `/api/floors/:floorId/walls` & `/:wallId` | Admin | วาด/แก้ไข/ลบกำแพงพร้อมวัสดุ (`concrete` / `brick` / `wood` / `drywall` / `glass` / `metal`) |
| `DELETE` | `/api/floors/:floorId/walls` | Admin | ล้างกำแพงทั้งหมดในชั้นนั้น |
| `GET` | `/api/access-points` | Auth | ดึงข้อมูล AP ทั้งหมด (Join `Device` เพื่อได้สถานะ, อาคาร, ชั้น, IP) |
| `PATCH` | `/api/access-points/:deviceId` | Admin | อัปเดต `{ x, y, location, txPowerDbm, channel, frequency, coverageRadius }` |
| `POST` | `/api/access-points/:deviceId/reboot` | Admin | สั่ง Reboot AP |

### 4.5 Alerts, Logs, Reports, Users, Settings & Real-Time Stream
| Method | Endpoint | สิทธิ์ | รายละเอียด |
|---|---|---|---|
| `GET` | `/api/alerts` | Auth | `?status=unread&severity=&deviceId=` (รวม `timelineEvents`) |
| `PATCH` | `/api/alerts/:id/read` & `/api/alerts/read-all` | Auth | ทำเครื่องหมายอ่านแล้ว |
| `DELETE` | `/api/alerts/:id` | Admin | ลบแจ้งเตือน |
| `GET` / `DELETE` | `/api/logs` | Auth / Admin | ดึงประวัติย้อนหลัง 30 วัน (`?category=&search=&page=&limit=`) / ล้าง Log |
| `GET` | `/api/reports/overview` & `/api/reports/stability/:date` | Auth | สรุป SLA Uptime, Latency Trend, Incident รายวัน |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/users` & `/api/users/:id` | Admin | จัดการผู้ใช้, เปลี่ยนรหัส (`PATCH /api/users/:id/password`), ผูก Telegram/Email (`PATCH /api/users/:id/bindings`) |
| `GET` / `PUT` | `/api/users/:id/settings` | Self/Admin | การตั้งค่ารายบุคคล (Theme, Language, Polling, Personal Telegram/Email, Triggers) |
| `GET` / `PATCH` | `/api/settings` | Auth / Admin | การตั้งค่าระบบกลาง (Mask Secrets ก่อนส่งกลับ) + `POST /api/settings/reset` |
| `POST` | `/api/notifications/dispatch`, `test-telegram`, `test-email`, `test-matrix-trigger` | Auth / Admin | คง Endpoint เดิมใน `server.ts` โดยอ่าน Config จากตาราง `system_settings` |
| `GET` | `/api/stream/events` | Auth | **SSE Stream** ส่ง Event `device_status_changed`, `alert_created`, `metrics_tick` แบบ Real-time |

---

## 5. Authentication, Security & Monitoring Worker Logic

### 5.1 JWT + bcrypt + RBAC
- แฮชรหัสผ่านด้วย `bcryptjs.hash(password, 12)` ห้ามเก็บ Plain Text
- สร้าง JWT `{ sub: user.id, role: user.role, email: user.email }` อายุ `8h` ส่งกลับผ่าน Cookie `fba_token` (`httpOnly: true`, `secure: isProd`, `sameSite: 'lax'`)
- Middleware 3 ตัวหลัก: `authenticateToken`, `requireAdmin`, `requireSelfOrAdmin`
- เข้ารหัส Secrets ใน DB (`snmpCommunityEnc`, `telegramBotTokenEnc`, `mailConfigEnc.smtpPass/apiKey`) ด้วย `AES-256-GCM` โดยใช้ `APP_ENCRYPTION_KEY` จาก `.env`
- ติดตั้ง `express-rate-limit` บน `/api/auth/login` และ `/api/devices/:id/ping` และตรวจไฟล์รูปแปลน (Magic Bytes: PNG/JPG/WebP ≤ 10MB, ตั้งชื่อใหม่ด้วย UUID)

### 5.2 Background Monitoring Worker (ICMP + SNMP + Cascading Outage)
1. **ICMP Poller (`monitorProtocol = 'icmp'`)**: ส่ง Ping 3–5 packets ต่อรอบ (จำกัด concurrency เช่น 20 เครื่องพร้อมกัน) เพื่อคำนวณ `status`, `responseTime`, `packetLossPct`, `uptimeSeconds`
2. **อุปกรณ์ AP ที่รองรับเฉพาะ ICMP**: ใช้ความสัมพันธ์ใน `topology_links` (`sourcePortId`) หรือ `device_ports.connectedMac` เพื่อดึง Traffic (In/Out Mbps) และ PoE Watts จาก Parent Switch ที่เปิด SNMP แทน
3. **Cascading Outage & Root Cause Suppression**:
   - สร้างกราฟจาก `topology_links` (ป้องกัน Loop ด้วย fixed-point max `N` passes)
   - หากอุปกรณ์มี Upstream Parent ≥ 1 ตัว และ Parent **ทุกตัว** มีสถานะ `down` → ทำเครื่องหมาย `isCascaded = true` พร้อมชี้ `rootCauseDeviceId` ไปยังต้นเหตุ
   - **ส่งแจ้งเตือน Telegram/Email เฉพาะอุปกรณ์ต้นเหตุ** เพื่อลด Alert Storm
4. **Batch Write & Retention Cron**: บันทึก `device_metrics_history` แบบ `createMany` 1 ครั้งต่อรอบ Polling และรัน Cron รายวันลบ `audit_logs` ที่เก่ากว่า 30 วัน

---

## 6. โครงสร้างโฟลเดอร์, Docker & ขั้นตอนลงมือสร้าง (Execution Checklist)

```text
prisma/
├── schema.prisma               # Schema ตามหัวข้อที่ 3
└── seed.ts                     # ย้าย INITIAL_* จาก src/data/mockData.ts + bcrypt hash
server/
├── index.ts                    # Express + Cookie Parser + Multer + SSE + Mount Vite
├── config/
│   ├── env.ts                  # Zod env validation
│   ├── prisma.ts               # PrismaClient singleton
│   └── crypto.ts               # AES-256-GCM encrypt/decrypt
├── middleware/
│   ├── auth.middleware.ts      # authenticateToken, requireAdmin, requireSelfOrAdmin
│   ├── validate.middleware.ts  # Zod validator
│   └── error.middleware.ts     # Global error handler
├── routes/                     # auth, devices, topology, buildings, floors, accessPoints, alerts, logs, reports, users, settings, notifications, stream
├── services/
│   ├── topology.service.ts     # Cascading Outage Engine
│   ├── notification.service.ts # Telegram Bot API + Resend/SMTP
│   └── realtime.service.ts     # SSE Broadcaster
└── workers/
    ├── poller.worker.ts        # ICMP + SNMP Poller Loop
    └── retention.cron.ts       # 30-day Audit Log cleanup
docker-compose.yml              # PostgreSQL 16 Container
```

### `docker-compose.yml` & `.env.example`
```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: fba-noc-postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: fba_noc
      POSTGRES_USER: fba_admin
      POSTGRES_PASSWORD: change_me_strong_password
      TZ: Asia/Bangkok
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U fba_admin -d fba_noc"]
      interval: 10s
      timeout: 5s
      retries: 5
volumes:
  pgdata:
```

```env
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://fba_admin:change_me_strong_password@localhost:5432/fba_noc
JWT_SECRET=replace_with_64_char_random_hex
APP_ENCRYPTION_KEY=replace_with_32_byte_hex_key
TELEGRAM_BOT_TOKEN=
TELEGRAM_DEFAULT_CHAT_ID=
RESEND_API_KEY=
```

### Phase-by-Phase Execution & Acceptance Criteria
- [ ] **Phase 1 (DB & Seed):** รัน `docker compose up -d` → `npx prisma migrate dev --name init` → `npx prisma db seed` (ตรวจสอบข้อมูลเริ่มต้นครบทุกตารางและรหัสผ่านถูกแฮชด้วย bcrypt)
- [ ] **Phase 2 (Auth & RBAC):** สร้าง `/api/auth/*` และ `/api/users/*` → ทดสอบ Login, Cookie HttpOnly, และยืนยันว่า `User` ทั่วไปถูกบล็อก `403` เมื่อยิง Route ของ `Admin`
- [ ] **Phase 3 (Core CRUD + Topology + Heat Map):** สร้าง API สำหรับ Buildings/Floors/Rooms/Walls, Devices/Ports/APs, Topology Positions/Links → เปลี่ยน `AppContext.tsx` และ `TopologyView.tsx` จาก `localStorage` มาเรียก API จริง
- [ ] **Phase 4 (Alerts, Logs, Settings & Notifications):** ย้ายระบบแจ้งเตือนและตั้งค่าจาก `server.ts` in-memory ลง PostgreSQL + เชื่อม `SettingsView.tsx`
- [ ] **Phase 5 (Poller & SSE):** เปิด `poller.worker.ts` + `/api/stream/events` → ทดสอบสถานะเปลี่ยนแบบ Real-time, Cascading Outage, และตรวจสอบ `npm run build` + `npx tsc --noEmit` ผ่านทั้งหมด
