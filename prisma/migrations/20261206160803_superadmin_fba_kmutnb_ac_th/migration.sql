-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('Admin', 'User');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('active', 'suspended', 'inactive');

-- CreateEnum
CREATE TYPE "DeviceType" AS ENUM ('Switch', 'Router', 'AccessPoint', 'Firewall', 'Server');

-- CreateEnum
CREATE TYPE "DeviceStatus" AS ENUM ('up', 'down', 'warning');

-- CreateEnum
CREATE TYPE "MonitorProtocol" AS ENUM ('icmp', 'snmp_v2c', 'snmp_v3', 'api');

-- CreateEnum
CREATE TYPE "PortStatus" AS ENUM ('up', 'down', 'disabled');

-- CreateEnum
CREATE TYPE "WallMaterial" AS ENUM ('concrete', 'brick', 'wood', 'drywall', 'glass', 'metal');

-- CreateEnum
CREATE TYPE "WifiBand" AS ENUM ('BAND_2_4GHZ', 'BAND_5GHZ', 'BAND_6GHZ');

-- CreateEnum
CREATE TYPE "SeverityLevel" AS ENUM ('critical', 'warning', 'recovery', 'info', 'average', 'high', 'disaster');

-- CreateEnum
CREATE TYPE "AlertStatus" AS ENUM ('read', 'unread');

-- CreateEnum
CREATE TYPE "LogCategory" AS ENUM ('event', 'notification', 'access');

-- CreateEnum
CREATE TYPE "ActionResult" AS ENUM ('success', 'failed', 'pending');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'User',
    "status" "UserStatus" NOT NULL DEFAULT 'active',
    "department" TEXT NOT NULL DEFAULT '',
    "phone" TEXT,
    "avatar_url" TEXT,
    "auth_provider" TEXT NOT NULL DEFAULT 'email',
    "telegram_chat_id" TEXT,
    "telegram_username" TEXT,
    "telegram_bound_at" TIMESTAMP(3),
    "notification_email" TEXT,
    "permissions" JSONB NOT NULL DEFAULT '{"canControlDevices":false,"canManageUsers":false,"canEditSettings":false,"canViewLogs":true}',
    "last_login_at" TIMESTAMP(3),
    "last_activity_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_settings" (
    "user_id" TEXT NOT NULL,
    "theme" TEXT NOT NULL DEFAULT 'light',
    "language" TEXT NOT NULL DEFAULT 'th',
    "alert_sound_enabled" BOOLEAN NOT NULL DEFAULT true,
    "sound_volume" INTEGER NOT NULL DEFAULT 80,
    "polling_interval_seconds" INTEGER NOT NULL DEFAULT 30,
    "auto_refresh" BOOLEAN NOT NULL DEFAULT true,
    "default_view_mode" TEXT NOT NULL DEFAULT 'table',
    "telegram_notify_enabled" BOOLEAN NOT NULL DEFAULT true,
    "personal_telegram_chat_id" TEXT,
    "email_notify_enabled" BOOLEAN NOT NULL DEFAULT true,
    "personal_email" TEXT,
    "notification_triggers" JSONB NOT NULL DEFAULT '{}',
    "latency_warning_ms" INTEGER NOT NULL DEFAULT 50,
    "latency_critical_ms" INTEGER NOT NULL DEFAULT 120,
    "packet_loss_threshold" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "ap_client_threshold" INTEGER NOT NULL DEFAULT 35,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_settings_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "buildings" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "thai_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "buildings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "floors" (
    "id" TEXT NOT NULL,
    "building_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 1,
    "plan_image_url" TEXT,
    "width_meters" DOUBLE PRECISION NOT NULL DEFAULT 40,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "floors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "floor_rooms" (
    "id" TEXT NOT NULL,
    "floor_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_en" TEXT,
    "vlan" INTEGER,
    "capacity" INTEGER,
    "description" TEXT,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "width" DOUBLE PRECISION NOT NULL,
    "height" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "floor_rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "floor_walls" (
    "id" TEXT NOT NULL,
    "floor_id" TEXT NOT NULL,
    "x1" DOUBLE PRECISION NOT NULL,
    "y1" DOUBLE PRECISION NOT NULL,
    "x2" DOUBLE PRECISION NOT NULL,
    "y2" DOUBLE PRECISION NOT NULL,
    "material" "WallMaterial" NOT NULL DEFAULT 'concrete',
    "label" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "floor_walls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "devices" (
    "id" TEXT NOT NULL,
    "device_code" TEXT,
    "name" TEXT NOT NULL,
    "type" "DeviceType" NOT NULL,
    "ip_address" TEXT NOT NULL,
    "mac_address" TEXT NOT NULL DEFAULT '',
    "model" TEXT NOT NULL DEFAULT '',
    "serial_number" TEXT NOT NULL DEFAULT '',
    "firmware" TEXT NOT NULL DEFAULT '',
    "building_id" TEXT,
    "floor_id" TEXT,
    "location" TEXT NOT NULL DEFAULT '',
    "monitor_protocol" "MonitorProtocol" NOT NULL DEFAULT 'icmp',
    "snmp_community_enc" TEXT,
    "snmp_port" INTEGER NOT NULL DEFAULT 161,
    "poll_enabled" BOOLEAN NOT NULL DEFAULT true,
    "status" "DeviceStatus" NOT NULL DEFAULT 'up',
    "response_time_ms" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "packet_loss_pct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "uptime_seconds" BIGINT NOT NULL DEFAULT 0,
    "traffic_in_mbps" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "traffic_out_mbps" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cpu_usage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "memory_usage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "storage_usage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "last_checked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_ports" (
    "id" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "port_number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "status" "PortStatus" NOT NULL DEFAULT 'up',
    "speed" TEXT NOT NULL DEFAULT '1 Gbps',
    "vlan" INTEGER NOT NULL DEFAULT 1,
    "poe_watts" DOUBLE PRECISION,
    "connected_mac" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "device_ports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_points" (
    "device_id" TEXT NOT NULL,
    "x" DOUBLE PRECISION NOT NULL DEFAULT 50,
    "y" DOUBLE PRECISION NOT NULL DEFAULT 50,
    "signal_strength" INTEGER NOT NULL DEFAULT -55,
    "tx_power_dbm" INTEGER NOT NULL DEFAULT 20,
    "clients_count" INTEGER NOT NULL DEFAULT 0,
    "channel" INTEGER NOT NULL DEFAULT 36,
    "frequency" "WifiBand" NOT NULL DEFAULT 'BAND_5GHZ',
    "coverage_radius" DOUBLE PRECISION NOT NULL DEFAULT 25,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "access_points_pkey" PRIMARY KEY ("device_id")
);

-- CreateTable
CREATE TABLE "device_metrics_history" (
    "id" BIGSERIAL NOT NULL,
    "device_id" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "DeviceStatus" NOT NULL,
    "response_time_ms" DOUBLE PRECISION,
    "packet_loss_pct" DOUBLE PRECISION,
    "traffic_in_mbps" DOUBLE PRECISION,
    "traffic_out_mbps" DOUBLE PRECISION,
    "cpu_usage" DOUBLE PRECISION,
    "memory_usage" DOUBLE PRECISION,
    "temperature" DOUBLE PRECISION,
    "clients_count" INTEGER,

    CONSTRAINT "device_metrics_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alerts" (
    "id" TEXT NOT NULL,
    "device_id" TEXT,
    "device_name" TEXT NOT NULL,
    "device_type" "DeviceType" NOT NULL,
    "ip_address" TEXT NOT NULL,
    "building" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "message" TEXT NOT NULL,
    "severity" "SeverityLevel" NOT NULL,
    "alert_type" TEXT NOT NULL DEFAULT 'warning',
    "status" "AlertStatus" NOT NULL DEFAULT 'unread',
    "details" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "category" "LogCategory" NOT NULL DEFAULT 'event',
    "channel" TEXT,
    "device_id" TEXT,
    "user_id" TEXT,
    "actor_name" TEXT NOT NULL,
    "action_type" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "result" "ActionResult" NOT NULL DEFAULT 'success',
    "ip_address" TEXT,
    "details" JSONB,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topology_node_positions" (
    "node_key" TEXT NOT NULL,
    "device_id" TEXT,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "topology_node_positions_pkey" PRIMARY KEY ("node_key")
);

-- CreateTable
CREATE TABLE "topology_links" (
    "id" TEXT NOT NULL,
    "source_node_key" TEXT NOT NULL,
    "target_node_key" TEXT NOT NULL,
    "source_device_id" TEXT,
    "target_device_id" TEXT,
    "source_port_id" TEXT,
    "target_port_id" TEXT,
    "link_speed" TEXT NOT NULL DEFAULT '1G',
    "is_custom" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topology_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_timeline_events" (
    "id" TEXT NOT NULL,
    "alert_id" TEXT NOT NULL,
    "time" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" TEXT NOT NULL,

    CONSTRAINT "alert_timeline_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_config_backups" (
    "id" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "config_content" TEXT NOT NULL,
    "checksum_sha256" TEXT NOT NULL,
    "createdById" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_config_backups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "faculty_name" TEXT NOT NULL,
    "faculty_name_en" TEXT NOT NULL,
    "department_name" TEXT NOT NULL,
    "polling_interval_sec" INTEGER NOT NULL DEFAULT 30,
    "ping_timeout_ms" INTEGER NOT NULL DEFAULT 2000,
    "cpu_threshold_percent" INTEGER NOT NULL DEFAULT 85,
    "packet_loss_threshold" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "latency_thresholds" JSONB NOT NULL DEFAULT '{"warning":50,"critical":120}',
    "ap_client_threshold" INTEGER NOT NULL DEFAULT 35,
    "telegram_notify_enabled" BOOLEAN NOT NULL DEFAULT false,
    "telegram_bot_token_enc" TEXT,
    "telegram_config" JSONB,
    "email_notify_enabled" BOOLEAN NOT NULL DEFAULT false,
    "mail_config_enc" JSONB,
    "notification_triggers" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "buildings_code_key" ON "buildings"("code");

-- CreateIndex
CREATE UNIQUE INDEX "floors_building_id_name_key" ON "floors"("building_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "devices_device_code_key" ON "devices"("device_code");

-- CreateIndex
CREATE UNIQUE INDEX "devices_ip_address_key" ON "devices"("ip_address");

-- CreateIndex
CREATE INDEX "devices_status_idx" ON "devices"("status");

-- CreateIndex
CREATE UNIQUE INDEX "device_ports_device_id_port_number_key" ON "device_ports"("device_id", "port_number");

-- CreateIndex
CREATE INDEX "device_metrics_history_device_id_recorded_at_idx" ON "device_metrics_history"("device_id", "recorded_at" DESC);

-- CreateIndex
CREATE INDEX "alerts_status_created_at_idx" ON "alerts"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_timestamp_idx" ON "audit_logs"("timestamp" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "topology_node_positions_device_id_key" ON "topology_node_positions"("device_id");

-- CreateIndex
CREATE UNIQUE INDEX "topology_links_source_node_key_target_node_key_key" ON "topology_links"("source_node_key", "target_node_key");

-- AddForeignKey
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "floors" ADD CONSTRAINT "floors_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "floor_rooms" ADD CONSTRAINT "floor_rooms_floor_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "floors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "floor_walls" ADD CONSTRAINT "floor_walls_floor_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "floors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devices" ADD CONSTRAINT "devices_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devices" ADD CONSTRAINT "devices_floor_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "floors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_ports" ADD CONSTRAINT "device_ports_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_points" ADD CONSTRAINT "access_points_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_metrics_history" ADD CONSTRAINT "device_metrics_history_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topology_node_positions" ADD CONSTRAINT "topology_node_positions_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_timeline_events" ADD CONSTRAINT "alert_timeline_events_alert_id_fkey" FOREIGN KEY ("alert_id") REFERENCES "alerts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_config_backups" ADD CONSTRAINT "device_config_backups_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
