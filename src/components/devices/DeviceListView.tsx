import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Device, DeviceType, DeviceStatus } from '../../types';
import {
  Search,
  Filter,
  ArrowUpDown,
  RefreshCw,
  Server,
  Radio,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutGrid,
  Table as TableIcon,
  HardDrive,
  Cpu,
  Layers,
  Plus,
  Edit,
  Trash2,
  Lock,
  AlertTriangle,
  X,
} from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge';
import { DeviceDetailModal } from './DeviceDetailModal';
import { AddDeviceModal } from './AddDeviceModal';
import { EditDeviceModal } from './EditDeviceModal';
import { formatDeviceUptime, formatDeviceUptimePercent } from '../../utils/formatters';

export const DeviceListView: React.FC = () => {
  const {
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    deviceFilter,
    refreshMockData,
    isRefreshing,
    language,
    buildings,
    canManageNetwork,
    requireNetworkAdmin,
    deleteDevice,
  } = useApp();

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [buildingFilter, setBuildingFilter] = useState<string>('All');
  const [floorFilter, setFloorFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'name' | 'status' | 'responseTime' | 'ip'>('status');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [isAddDeviceModalOpen, setIsAddDeviceModalOpen] = useState(false);

  // Edit and Delete device states
  const [deviceToEdit, setDeviceToEdit] = useState<Device | null>(null);
  const [deviceToDelete, setDeviceToDelete] = useState<Device | null>(null);

  // Sync with deviceFilter from NOC dashboard clicks
  useEffect(() => {
    if (deviceFilter) {
      if (deviceFilter.type !== undefined) setTypeFilter(deviceFilter.type);
      if (deviceFilter.status !== undefined) setStatusFilter(deviceFilter.status);
      if (deviceFilter.sortBy !== undefined) setSortBy(deviceFilter.sortBy);
      setCurrentPage(1);
    }
  }, [deviceFilter]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Selected device for detail modal
  const [modalDevice, setModalDevice] = useState<Device | null>(null);

  // Dynamic building options & floor options (synchronized with selected building)
  const buildingOptions = useMemo(() => {
    const map = new Map<string, string>();
    buildings.forEach(b => {
      const buildingName = typeof b.name === 'string' ? b.name : '';
      const key = buildingName.split(' (')[0].trim();
      const label = b.thaiName ? `${b.thaiName} (${key})` : buildingName;
      if (!map.has(key)) map.set(key, label);
    });
    devices.forEach(d => {
      const buildingName = typeof d.building === 'string' ? d.building : '';
      const key = buildingName.split(' (')[0].trim();
      if (key && !map.has(key)) map.set(key, buildingName);
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [buildings, devices]);

  const availableFloors = useMemo(() => {
    const floorSet = new Set<string>();
    buildings.forEach(b => {
      const key = (typeof b.name === 'string' ? b.name : '').split(' (')[0].trim();
      if (buildingFilter === 'All' || key === buildingFilter || b.name.includes(buildingFilter)) {
        b.floors?.forEach(f => {
          if (f) floorSet.add(f);
        });
      }
    });
    devices.forEach(d => {
      if (buildingFilter === 'All' || (typeof d.building === 'string' ? d.building : '').includes(buildingFilter)) {
        if (d.floor) floorSet.add(d.floor);
      }
    });
    return Array.from(floorSet).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [buildings, devices, buildingFilter]);

  // Filtered & Sorted Devices
  const filteredDevices = useMemo(() => {
    return devices
      .filter(device => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = device.name.toLowerCase().includes(q);
          const matchIp = device.ipAddress.toLowerCase().includes(q);
          const matchMac = device.macAddress.toLowerCase().includes(q);
          const matchLoc =
            device.location.toLowerCase().includes(q) ||
            device.building.toLowerCase().includes(q) ||
            device.floor.toLowerCase().includes(q);
          const matchType = device.type.toLowerCase().includes(q);
          if (!matchName && !matchIp && !matchMac && !matchLoc && !matchType) return false;
        }

        // Type filter
        if (typeFilter !== 'All' && device.type !== typeFilter) return false;

        // Building filter
        if (buildingFilter !== 'All' && !(typeof device.building === 'string' ? device.building : '').includes(buildingFilter)) return false;

        // Floor filter
        if (floorFilter !== 'All' && device.floor !== floorFilter) return false;

        // Status filter
        if (statusFilter !== 'All' && device.status !== statusFilter) return false;

        return true;
      })
      .sort((a, b) => {
        let comp = 0;
        if (sortBy === 'name') {
          comp = a.name.localeCompare(b.name);
        } else if (sortBy === 'status') {
          // Priority: down first, then warning, then up
          const order = { down: 0, warning: 1, up: 2 };
          comp = order[a.status] - order[b.status];
        } else if (sortBy === 'responseTime') {
          comp = a.responseTime - b.responseTime;
        } else if (sortBy === 'ip') {
          comp = a.ipAddress.localeCompare(b.ipAddress);
        }
        return sortOrder === 'asc' ? comp : -comp;
      });
  }, [devices, searchQuery, typeFilter, buildingFilter, floorFilter, statusFilter, sortBy, sortOrder]);

  // Paginated chunk
  const totalPages = Math.ceil(filteredDevices.length / itemsPerPage) || 1;
  const paginatedDevices = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredDevices.slice(start, start + itemsPerPage);
  }, [filteredDevices, currentPage, itemsPerPage]);

  const handleSort = (field: 'name' | 'status' | 'responseTime' | 'ip') => {
    if (sortBy === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('All');
    setBuildingFilter('All');
    setFloorFilter('All');
    setStatusFilter('All');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Title & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Title: Mobile only, on Desktop it is in Header */}
        <div className="lg:hidden">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-zinc-100 tracking-tight">
            {language === 'th' ? 'รายการอุปกรณ์และ Access Points' : 'Device & Access Point Inventory'}
          </h2>
        </div>

        <div className="flex items-center gap-2.5 ml-auto lg:ml-0">
          {/* View Mode Toggle */}
          <div className="flex items-center rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B]'
                  : 'text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-200'
              }`}
              title="Table View"
            >
              <TableIcon className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B]'
                  : 'text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-200'
              }`}
              title="Card Grid View"
            >
              <LayoutGrid className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* Add Device Button */}
          <button
            onClick={() => {
              if (!canManageNetwork) {
                requireNetworkAdmin(language === 'th' ? 'เพิ่มอุปกรณ์' : 'add devices');
                return;
              }
              setIsAddDeviceModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer whitespace-nowrap"
            title={language === 'th' ? 'เพิ่มอุปกรณ์ใหม่เข้าสู่ระบบ' : 'Add new device'}
          >
            {canManageNetwork ? <Plus className="w-4 h-4" strokeWidth={1.75} /> : <Lock className="w-4 h-4" strokeWidth={1.75} />}
            <span>{language === 'th' ? 'เพิ่มอุปกรณ์' : 'Add Device'}</span>
          </button>

          {/* Refresh Button */}
          <button
            onClick={refreshMockData}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#84CC16]' : ''}`} strokeWidth={1.75} />
            <span>{language === 'th' ? 'อัปเดต' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar Controls */}
      <div className="p-4 sm:p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {/* Search bar */}
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" strokeWidth={1.75} />
            <input
              type="text"
              placeholder={language === 'th' ? 'ค้นหาชื่ออุปกรณ์, IP, MAC, หรือสถานที่...' : 'Search by name, IP, MAC, location...'}
              value={searchQuery}
              onChange={e => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-10 pr-3.5 py-2 text-sm rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] transition-colors"
            />
          </div>

          {/* Type Filter */}
          <div>
            <select
              value={typeFilter}
              onChange={e => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] transition-colors"
            >
              <option value="All">{language === 'th' ? 'ทุกประเภท (All Types)' : 'All Types'}</option>
              <option value="Switch">Switch</option>
              <option value="Router">Router</option>
              <option value="Access Point">Access Point</option>
              <option value="Firewall">Firewall</option>
              <option value="Server">Server</option>
            </select>
          </div>

          {/* Building Filter */}
          <div>
            <select
              value={buildingFilter}
              onChange={e => {
                setBuildingFilter(e.target.value);
                setFloorFilter('All');
                setCurrentPage(1);
              }}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] transition-colors"
            >
              <option value="All">{language === 'th' ? 'ทุกอาคาร (All Buildings)' : 'All Buildings'}</option>
              {buildingOptions.map(b => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          {/* Floor Filter */}
          <div>
            <select
              value={floorFilter}
              onChange={e => {
                setFloorFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label={language === 'th' ? 'กรองตามชั้น' : 'Filter by floor'}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] transition-colors"
            >
              <option value="All">{language === 'th' ? 'ทุกชั้น (All Floors)' : 'All Floors'}</option>
              {availableFloors.map(floor => (
                <option key={floor} value={floor}>
                  {floor}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] transition-colors"
            >
              <option value="All">{language === 'th' ? 'ทุกสถานะ (All Status)' : 'All Status'}</option>
              <option value="up">{language === 'th' ? 'Online / ปกติ' : 'Online / Up'}</option>
              <option value="down">{language === 'th' ? 'Offline / ออฟไลน์' : 'Offline / Down'}</option>
              <option value="warning">{language === 'th' ? 'Warning / แจ้งเตือน' : 'Warning / Degraded'}</option>
            </select>
          </div>
        </div>

        {/* Filter Summary & Result Count */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-600 dark:text-zinc-400 pt-3 border-t border-[#E4E4E7]/70 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <span>
              {language === 'th' ? 'พบทั้งหมด' : 'Found'}{' '}
              <b className="text-[#18181B] dark:text-zinc-100 font-bold tabular-nums">{filteredDevices.length}</b>{' '}
              {language === 'th' ? 'อุปกรณ์' : 'devices'}
            </span>
            {(searchQuery || typeFilter !== 'All' || buildingFilter !== 'All' || floorFilter !== 'All' || statusFilter !== 'All') && (
              <button
                onClick={resetFilters}
                className="text-[#4D7C0F] dark:text-[#A3E635] hover:underline text-xs font-semibold cursor-pointer"
              >
                {language === 'th' ? 'ล้างตัวกรอง' : 'Reset filters'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-zinc-400 font-medium">{language === 'th' ? 'เรียงตาม:' : 'Sort:'}</span>
            <button
              onClick={() => handleSort('status')}
              className={`px-3 py-1 rounded-full text-xs cursor-pointer border transition-colors whitespace-nowrap ${
                sortBy === 'status'
                  ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B] border-[#18181B] dark:border-zinc-100 font-semibold'
                  : 'border-[#E4E4E7] dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              สถานะ {sortBy === 'status' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => handleSort('name')}
              className={`px-3 py-1 rounded-full text-xs cursor-pointer border transition-colors whitespace-nowrap ${
                sortBy === 'name'
                  ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B] border-[#18181B] dark:border-zinc-100 font-semibold'
                  : 'border-[#E4E4E7] dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              ชื่อ {sortBy === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => handleSort('responseTime')}
              className={`px-3 py-1 rounded-full text-xs cursor-pointer border transition-colors whitespace-nowrap ${
                sortBy === 'responseTime'
                  ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B] border-[#18181B] dark:border-zinc-100 font-semibold'
                  : 'border-[#E4E4E7] dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              Latency {sortBy === 'responseTime' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content: Table or Grid */}
      {filteredDevices.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <div className="w-12 h-12 rounded-2xl bg-[#F6F7F9] dark:bg-zinc-800 flex items-center justify-center mx-auto mb-3">
            <Server className="w-6 h-6 text-zinc-400" strokeWidth={1.75} />
          </div>
          <h3 className="text-base font-bold text-[#18181B] dark:text-zinc-100">
            {language === 'th' ? 'ไม่พบอุปกรณ์ที่ตรงกับเงื่อนไข' : 'No devices match your filter'}
          </h3>
          <p className="text-xs text-zinc-500 mt-1">
            ลองปรับเปลี่ยนคำค้นหา หรือกดล้างตัวกรองเพื่อแสดงอุปกรณ์ทั้งหมด
          </p>
          <button
            onClick={resetFilters}
            className="mt-4 px-4 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] rounded-xl transition-colors cursor-pointer"
          >
            {language === 'th' ? 'รีเซ็ตตัวกรอง' : 'Clear Filters'}
          </button>
        </div>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F7F9] dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-[11px] font-semibold border-b border-[#E4E4E7] dark:border-zinc-800">
                <tr>
                  <th className="py-3.5 px-4">
                    <button
                      onClick={() => handleSort('name')}
                      className="flex items-center gap-1 text-zinc-700 dark:text-zinc-300 font-semibold uppercase tracking-wider cursor-pointer"
                    >
                      {language === 'th' ? 'ชื่ออุปกรณ์' : 'Device Name'}
                      <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  </th>
                  <th className="py-3.5 px-3">{language === 'th' ? 'ประเภท' : 'Type'}</th>
                  <th className="py-3.5 px-3">IP Address</th>
                  <th className="py-3.5 px-3">MAC Address</th>
                  <th className="py-3.5 px-3">{language === 'th' ? 'สถานที่ (อาคาร/ชั้น/ห้อง)' : 'Location (Bldg/Floor/Room)'}</th>
                  <th className="py-3.5 px-3">
                    <button
                      onClick={() => handleSort('status')}
                      className="flex items-center gap-1 text-zinc-700 dark:text-zinc-300 font-semibold uppercase tracking-wider cursor-pointer"
                    >
                      {language === 'th' ? 'สถานะ' : 'Status'}
                      <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  </th>
                  <th className="py-3.5 px-3">
                    <button
                      onClick={() => handleSort('responseTime')}
                      className="flex items-center gap-1 text-zinc-700 dark:text-zinc-300 font-semibold uppercase tracking-wider cursor-pointer"
                    >
                      Latency
                      <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  </th>
                  <th className="py-3.5 px-3 whitespace-nowrap">
                    {language === 'th' ? '% Uptime / ระยะเวลา' : '% Uptime'}
                  </th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">{language === 'th' ? 'การจัดการ' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800">
                {paginatedDevices.map(device => (
                  <tr
                    key={device.id}
                    onClick={() => setModalDevice(device)}
                    className="hover:bg-[#F6F7F9]/80 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group"
                    title={language === 'th' ? 'คลิกเพื่อดูรายละเอียดและกราฟสถานะของอุปกรณ์' : 'Click to view device details & telemetry'}
                  >
                    {/* Device Name: Single crisp line */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-semibold text-[#18181B] dark:text-zinc-100 group-hover:text-[#4D7C0F] dark:group-hover:text-[#A3E635] transition-colors">
                        {device.name}
                      </span>
                    </td>

                    {/* Type */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F6F7F9] dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-[#E4E4E7] dark:border-zinc-700">
                        {device.type}
                      </span>
                    </td>

                    {/* IP Address */}
                    <td className="py-3.5 px-3 font-mono font-semibold text-[#18181B] dark:text-zinc-200 whitespace-nowrap tabular-nums">
                      {device.ipAddress}
                    </td>

                    {/* MAC Address */}
                    <td className="py-3.5 px-3 font-mono text-[11px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {device.macAddress}
                    </td>

                    {/* Location: Building / Floor / Room */}
                    <td className="py-3.5 px-3 text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                      <span className="font-medium text-[#18181B] dark:text-zinc-200">{device.building}</span>
                      <span className="text-zinc-400 text-[11px] ml-1.5">
                        • {device.floor} • {device.location}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StatusBadge status={device.status} size="sm" />
                    </td>

                    {/* Latency */}
                    <td className="py-3.5 px-3 font-mono whitespace-nowrap tabular-nums">
                      {device.status === 'down' ? (
                        <span className="text-red-600 dark:text-red-400 font-semibold uppercase tracking-wider text-[11px]">Timeout</span>
                      ) : (
                        <span className="text-zinc-700 dark:text-zinc-300 font-semibold">
                          {device.responseTime} ms
                        </span>
                      )}
                    </td>

                    {/* % Uptime / Downtime */}
                    <td className="py-3.5 px-3 font-mono whitespace-nowrap tabular-nums">
                      <div className="flex flex-col leading-tight">
                        <span
                          className={`font-semibold ${
                            device.status === 'down'
                              ? 'text-red-600 dark:text-red-400'
                              : device.status === 'warning'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {formatDeviceUptimePercent(device)}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {device.status === 'down'
                            ? language === 'th'
                              ? 'Downtime (0m)'
                              : 'Downtime'
                            : formatDeviceUptime(device)}
                        </span>
                      </div>
                    </td>

                    {/* Clear & Explicit Action Buttons */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div
                        className="flex items-center justify-end gap-1.5"
                        onClick={e => e.stopPropagation()}
                      >
                        {/* ปุ่มดูรายละเอียด */}
                        <button
                          onClick={() => setModalDevice(device)}
                          title={language === 'th' ? 'คลิกดูรายละเอียดและสถานะพอร์ตเชิงลึก' : 'View full telemetry & details'}
                          className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>{language === 'th' ? 'รายละเอียด' : 'Details'}</span>
                        </button>

                        {/* ปุ่มแก้ไขอุปกรณ์ */}
                        <button
                          onClick={() => {
                            if (!canManageNetwork) {
                              requireNetworkAdmin(language === 'th' ? 'แก้ไขอุปกรณ์' : 'edit devices');
                              return;
                            }
                            setDeviceToEdit(device);
                          }}
                          title={language === 'th' ? 'แก้ไขข้อมูลอุปกรณ์' : 'Edit device'}
                          className="p-1.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-[#18181B] hover:border-zinc-400 dark:hover:text-zinc-100 transition-colors cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>

                        {/* ปุ่มลบอุปกรณ์ */}
                        <button
                          onClick={() => {
                            if (!canManageNetwork) {
                              requireNetworkAdmin(language === 'th' ? 'ลบอุปกรณ์' : 'delete devices');
                              return;
                            }
                            setDeviceToDelete(device);
                          }}
                          title={language === 'th' ? 'ลบอุปกรณ์ออกจากระบบ' : 'Delete device'}
                          className="p-1.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-red-600 hover:border-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CARD GRID VIEW */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {paginatedDevices.map(device => (
            <div
              key={device.id}
              onClick={() => setModalDevice(device)}
              className="p-5 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-[#84CC16] dark:hover:border-[#84CC16] cursor-pointer transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F6F7F9] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                    {device.type}
                  </span>
                  <StatusBadge status={device.status} size="sm" />
                </div>

                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100 truncate group-hover:text-[#4D7C0F] dark:group-hover:text-[#A3E635] transition-colors">
                  {device.name}
                </h3>
                <p className="text-xs font-mono font-semibold text-[#4D7C0F] dark:text-[#A3E635] mt-1 tabular-nums">
                  {device.ipAddress}
                </p>
                <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  MAC: {device.macAddress}
                </p>

                <div className="mt-3 text-xs text-zinc-600 dark:text-zinc-400 space-y-0.5">
                  <div className="truncate font-medium text-[#18181B] dark:text-zinc-200">
                    {device.building} • {device.floor}
                  </div>
                  <div className="truncate text-[11px] text-zinc-400">{device.location}</div>
                </div>

                {/* Resource mini meters */}
                <div className="mt-3.5 pt-3 border-t border-[#E4E4E7]/70 dark:border-zinc-800 grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                  <div>
                    <span className="text-[10px] font-sans text-zinc-400 block uppercase tracking-wider">Uptime</span>
                    <span
                      className={`font-semibold ${
                        device.status === 'down'
                          ? 'text-red-600 dark:text-red-400'
                          : device.status === 'warning'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {formatDeviceUptimePercent(device)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-sans text-zinc-400 block uppercase tracking-wider">Latency</span>
                    <span className="font-semibold text-[#18181B] dark:text-zinc-200">
                      {device.status === 'down' ? 'Timeout' : `${device.responseTime} ms`}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="mt-4 pt-3 border-t border-[#E4E4E7]/70 dark:border-zinc-800 flex items-center justify-between"
                onClick={e => e.stopPropagation()}
              >
                <span className="text-[11px] font-mono text-zinc-400 tabular-nums">Up: {formatDeviceUptime(device)}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      if (!canManageNetwork) {
                        requireNetworkAdmin(language === 'th' ? 'แก้ไขอุปกรณ์' : 'edit devices');
                        return;
                      }
                      setDeviceToEdit(device);
                    }}
                    title="Edit Device"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    onClick={() => {
                      if (!canManageNetwork) {
                        requireNetworkAdmin(language === 'th' ? 'ลบอุปกรณ์' : 'delete devices');
                        return;
                      }
                      setDeviceToDelete(device);
                    }}
                    title="Delete Device"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-zinc-500 tabular-nums">
            {language === 'th' ? 'หน้า' : 'Page'} {currentPage} / {totalPages} (
            {filteredDevices.length} {language === 'th' ? 'อุปกรณ์' : 'total'})
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      {/* Device Details Modal */}
      {modalDevice && (
        <DeviceDetailModal
          device={modalDevice}
          isOpen={Boolean(modalDevice)}
          onClose={() => {
            setModalDevice(null);
            setSelectedDeviceId(null);
          }}
        />
      )}

      {/* Add Device Modal */}
      <AddDeviceModal
        isOpen={isAddDeviceModalOpen}
        onClose={() => setIsAddDeviceModalOpen(false)}
      />

      {/* Edit Device Modal */}
      {deviceToEdit && (
        <EditDeviceModal
          isOpen={Boolean(deviceToEdit)}
          onClose={() => setDeviceToEdit(null)}
          device={deviceToEdit}
        />
      )}

      {/* Delete Device Confirmation Dialog */}
      {deviceToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'ยืนยันการลบอุปกรณ์' : 'Confirm Device Deletion'}
                </h3>
                <p className="text-xs font-mono text-zinc-500">
                  {deviceToDelete.id}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-700 text-xs space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">ชื่ออุปกรณ์:</span>
                <span className="font-semibold text-[#18181B] dark:text-zinc-100">{deviceToDelete.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">ประเภท:</span>
                <span className="text-zinc-700 dark:text-zinc-300">{deviceToDelete.type}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">IP Address:</span>
                <span className="font-mono text-[#18181B] dark:text-zinc-200">{deviceToDelete.ipAddress}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">สถานที่:</span>
                <span className="text-zinc-700 dark:text-zinc-300">{deviceToDelete.building} • {deviceToDelete.location}</span>
              </div>
            </div>

            <p className="text-xs text-red-600 dark:text-red-400 leading-relaxed">
              {language === 'th'
                ? 'คำเตือน: อุปกรณ์จะถูกถอดออกจากระบบเฝ้าระวัง และลบจุดเชื่อมต่อ/AP บนแปลน Heat Map โดยทันที'
                : 'Warning: This device and its RF coverage points will be permanently removed from NOC monitoring.'}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E4E7] dark:border-zinc-800">
              <button
                onClick={() => setDeviceToDelete(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
              >
                {language === 'th' ? 'ยกเลิก' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  deleteDevice(deviceToDelete.id);
                  setDeviceToDelete(null);
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                <span>{language === 'th' ? 'ยืนยันลบอุปกรณ์' : 'Delete Device'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
