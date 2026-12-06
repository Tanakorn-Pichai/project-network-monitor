import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Device, DeviceType, DeviceStatus } from '../../types';
import {
  Edit3,
  X,
  Server,
  Radio,
  Sliders,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Cpu,
  MapPin,
  Building as BuildingIcon,
} from 'lucide-react';

interface EditDeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
  device: Device | null;
}

export const EditDeviceModal: React.FC<EditDeviceModalProps> = ({
  isOpen,
  onClose,
  device,
}) => {
  const {
    updateDevice,
    buildings,
    accessPoints,
    canManageNetwork,
    language,
    isDarkMode,
  } = useApp();

  const [name, setName] = useState('');
  const [type, setType] = useState<DeviceType>('Access Point');
  const [ipAddress, setIpAddress] = useState('');
  const [macAddress, setMacAddress] = useState('');
  const [model, setModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [buildingId, setBuildingId] = useState('');
  const [floor, setFloor] = useState('Floor 1');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<DeviceStatus>('up');
  const [monitorProtocol, setMonitorProtocol] = useState<'icmp' | 'snmp_v2c' | 'snmp_v3' | 'api'>('icmp');
  const [snmpPort, setSnmpPort] = useState('161');
  const [isSaving, setIsSaving] = useState(false);

  // AP specific parameters
  const [channel, setChannel] = useState<number>(36);
  const [frequency, setFrequency] = useState<'2.4GHz' | '5GHz' | '6GHz'>('5GHz');
  const [coverageRadius, setCoverageRadius] = useState<number>(25);
  const [posX, setPosX] = useState<number>(50);
  const [posY, setPosY] = useState<number>(50);

  const [errorMsg, setErrorMsg] = useState('');

  // Pre-fill state when device opens
  useEffect(() => {
    if (device) {
      setName(device.name);
      setType(device.type);
      setIpAddress(device.ipAddress);
      setMacAddress(device.macAddress);
      setModel(device.model || '');
      setSerialNumber(device.serialNumber || '');
      setLocation(device.location || '');
      setStatus(device.status);
      setMonitorProtocol(device.monitorProtocol || 'icmp');
      setSnmpPort(String(device.snmpPort || 161));

      // Find building id by matching name
      const matchedBuilding = buildings.find(
        b =>
          b.name === device.building ||
          b.thaiName === device.building ||
          device.building.includes(b.name) ||
          device.building.includes(b.id)
      );
      if (matchedBuilding) {
        setBuildingId(matchedBuilding.id);
        setFloor(device.floor || matchedBuilding.floors[0] || 'Floor 1');
      } else if (buildings.length > 0) {
        setBuildingId(buildings[0].id);
        setFloor(device.floor || buildings[0].floors[0] || 'Floor 1');
      }

      // If Access Point, load corresponding AP coordinates & RF parameters
      const ap = accessPoints.find(a => a.id === device.id || a.name === device.name);
      if (ap) {
        setChannel(ap.channel);
        setFrequency(ap.frequency);
        setCoverageRadius(ap.coverageRadius);
        setPosX(ap.x);
        setPosY(ap.y);
      }
      setErrorMsg('');
    }
  }, [device, accessPoints, buildings]);

  if (!isOpen || !device) return null;

  const selectedBuilding = buildings.find(b => b.id === buildingId) || buildings[0];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    if (!canManageNetwork) {
      setErrorMsg(
        language === 'th'
          ? 'บัญชีของคุณไม่มีสิทธิ์แก้ไขข้อมูลอุปกรณ์'
          : 'Your account does not have permission to edit devices.'
      );
      return;
    }

    if (!name.trim()) {
      setErrorMsg(language === 'th' ? 'กรุณาระบุชื่ออุปกรณ์' : 'Device name is required');
      return;
    }

    const ipRegex = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/;
    if (!ipRegex.test(ipAddress.trim())) {
      setErrorMsg(language === 'th' ? 'รูปแบบ IPv4 ไม่ถูกต้อง (เช่น 192.168.1.10)' : 'Invalid IPv4 address');
      return;
    }

    const updates: Partial<Device> = {
      name: name.trim(),
      type,
      ipAddress: ipAddress.trim(),
      macAddress: macAddress.trim(),
      model: model.trim(),
      serialNumber: serialNumber.trim(),
      building: selectedBuilding?.name || 'Building A',
      floor,
      location: location.trim(),
      status,
      monitorProtocol,
      snmpPort: Number(snmpPort) || 161,
    };

    const apUpdates = type === 'Access Point' ? {
      channel,
      frequency,
      coverageRadius,
      x: posX,
      y: posY,
      status,
    } : undefined;

    setIsSaving(true);
    const ok = updateDevice(device.id, updates, apUpdates, { telegram: true, email: true });
    setIsSaving(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 rounded-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#18181B] dark:bg-zinc-100 flex items-center justify-center text-[#84CC16] dark:text-[#18181B]">
              <Edit3 className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'แก้ไขข้อมูลอุปกรณ์' : 'Edit Device'}
                </h3>
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#3F6212] dark:text-[#A3E635] font-semibold">
                  {device.id}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {language === 'th'
                  ? 'ปรับปรุงพารามิเตอร์เครือข่าย พิกัด และสถานที่ติดตั้ง'
                  : 'Update hardware specs, location, and telemetry parameters'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Permission Notice */}
        {!canManageNetwork && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center gap-3 text-amber-700 dark:text-amber-400">
            <Lock className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="text-xs font-medium">
              {language === 'th'
                ? 'กรุณาเข้าสู่ระบบเพื่อบันทึกการแก้ไขข้อมูลอุปกรณ์'
                : 'Please sign in to save device changes.'}
            </span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Section 1: Basic Specs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {language === 'th' ? 'ชื่ออุปกรณ์ (Hostname) *' : 'Device Name *'}
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                disabled={!canManageNetwork}
                className="w-full px-3.5 py-2 text-xs font-mono rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/70 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {language === 'th' ? 'ประเภทอุปกรณ์' : 'Device Type'}
              </label>
              <select
                value={type}
                onChange={e => setType(e.target.value as DeviceType)}
                disabled={!canManageNetwork}
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/70 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
              >
                <option value="Access Point">Access Point (AP)</option>
                <option value="Switch">Switch (Core/Dist/Access)</option>
                <option value="Router">Router (WAN/Core)</option>
                <option value="Firewall">Firewall (Security Gateway)</option>
                <option value="Server">Server (Portal/Auth/Log)</option>
              </select>
            </div>
          </div>

          {/* IP, MAC & Hardware */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {language === 'th' ? 'IP Address (IPv4) *' : 'IP Address *'}
              </label>
              <input
                type="text"
                value={ipAddress}
                onChange={e => setIpAddress(e.target.value)}
                disabled={!canManageNetwork}
                placeholder="192.168.1.10"
                className="w-full px-3.5 py-2 text-xs font-mono rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/70 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {language === 'th' ? 'MAC Address' : 'MAC Address'}
              </label>
              <input
                type="text"
                value={macAddress}
                onChange={e => setMacAddress(e.target.value)}
                disabled={!canManageNetwork}
                placeholder="00:1B:67:XX:YY:ZZ"
                className="w-full px-3.5 py-2 text-xs font-mono rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/70 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {language === 'th' ? 'รุ่นฮาร์ดแวร์ (Model)' : 'Hardware Model'}
              </label>
              <input
                type="text"
                value={model}
                onChange={e => setModel(e.target.value)}
                disabled={!canManageNetwork}
                placeholder="Aruba AP-555 / Cisco 9130AX"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/70 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {language === 'th' ? 'Serial Number' : 'Serial Number'}
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={e => setSerialNumber(e.target.value)}
                disabled={!canManageNetwork}
                placeholder="SN-12345678"
                className="w-full px-3.5 py-2 text-xs font-mono rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/70 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="block text-xs font-semibold mb-1.5">Monitoring Protocol</label><select value={monitorProtocol} onChange={e => setMonitorProtocol(e.target.value as typeof monitorProtocol)} disabled={!canManageNetwork} className="w-full px-3.5 py-2 text-xs rounded-xl border"><option value="icmp">ICMP Ping</option><option value="snmp_v2c">SNMP v2c</option><option value="snmp_v3">SNMP v3</option><option value="api">Vendor API</option></select></div>
            <div><label className="block text-xs font-semibold mb-1.5">SNMP Port</label><input type="number" value={snmpPort} onChange={e => setSnmpPort(e.target.value)} disabled={!canManageNetwork || monitorProtocol === 'icmp'} className="w-full px-3.5 py-2 text-xs rounded-xl border disabled:opacity-50" /></div>
          </div>

          {/* Section 2: Building, Floor, Location */}
          <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/50 border border-[#E4E4E7] dark:border-zinc-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B] dark:text-zinc-100">
              <BuildingIcon className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
              <span>{language === 'th' ? 'สถานที่ติดตั้งและผังอาคาร' : 'Building & Physical Location'}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  {language === 'th' ? 'อาคาร' : 'Building'}
                </label>
                <select
                  value={buildingId}
                  onChange={e => {
                    setBuildingId(e.target.value);
                    const b = buildings.find(bldg => bldg.id === e.target.value);
                    if (b && b.floors.length > 0) setFloor(b.floors[0]);
                  }}
                  disabled={!canManageNetwork}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
                >
                  {buildings.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.thaiName || b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  {language === 'th' ? 'ชั้น (Floor)' : 'Floor'}
                </label>
                <select
                  value={floor}
                  onChange={e => setFloor(e.target.value)}
                  disabled={!canManageNetwork}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
                >
                  {selectedBuilding?.floors?.map(f => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-zinc-500 mb-1">
                {language === 'th' ? 'ห้อง / ตำแหน่งติดตั้ง (Location/Room)' : 'Room / Rack Location'}
              </label>
              <input
                type="text"
                value={location}
                onChange={e => setLocation(e.target.value)}
                disabled={!canManageNetwork}
                placeholder="เช่น ห้อง A101 (สำนักงานคณบดี) / Rack IDF-02"
                className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-500 mb-1">
                {language === 'th' ? 'สถานะการทำงานปัจจุบัน (Operational Status)' : 'Current Status'}
              </label>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700">
                <span className={`w-2.5 h-2.5 rounded-full ${
                  status === 'up' ? 'bg-emerald-500' : status === 'warning' ? 'bg-amber-500' : 'bg-red-500'
                }`} />
                <span className={`text-xs font-semibold ${
                  status === 'up' ? 'text-emerald-600 dark:text-emerald-400' : status === 'warning' ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'
                }`}>
                  {status === 'up' ? 'ONLINE (UP)' : status === 'warning' ? 'WARNING' : 'OFFLINE (DOWN)'}
                </span>
                <span className="text-[11px] text-zinc-400 ml-auto">
                  {language === 'th' ? '(ทดสอบการทำงานได้ที่เมนูตั้งค่า)' : '(Test simulation via Settings)'}
                </span>
              </div>
            </div>
          </div>

          {/* Section 3: Wi-Fi RF Parameters (Only for Access Point) */}
          {type === 'Access Point' && (
            <div className="p-4 rounded-xl bg-[#ECFCCB]/40 dark:bg-[#84CC16]/10 border border-[#84CC16]/40 dark:border-[#84CC16]/30 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#3F6212] dark:text-[#A3E635]">
                <Radio className="w-4 h-4" strokeWidth={1.75} />
                <span>{language === 'th' ? 'การตั้งค่า Wi-Fi Heat Map & สัญญาณวิทยุ' : 'Wi-Fi Heat Map & RF Settings'}</span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-600 dark:text-zinc-400 mb-1">
                    {language === 'th' ? 'ย่านความถี่' : 'Band'}
                  </label>
                  <select
                    value={frequency}
                    onChange={e => {
                      const f = e.target.value as any;
                      setFrequency(f);
                      setChannel(f === '2.4GHz' ? 6 : 36);
                    }}
                    disabled={!canManageNetwork}
                    className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                  >
                    <option value="5GHz">5 GHz</option>
                    <option value="2.4GHz">2.4 GHz</option>
                    <option value="6GHz">6 GHz (Wi-Fi 6E/7)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-600 dark:text-zinc-400 mb-1">
                    {language === 'th' ? 'แชนแนล (Channel)' : 'Channel'}
                  </label>
                  <select
                    value={channel}
                    onChange={e => setChannel(Number(e.target.value))}
                    disabled={!canManageNetwork}
                    className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                  >
                    {frequency === '2.4GHz'
                      ? [1, 6, 11].map(c => <option key={c} value={c}>Ch {c}</option>)
                      : [36, 40, 44, 48, 149, 153, 157, 161].map(c => <option key={c} value={c}>Ch {c}</option>)
                    }
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-600 dark:text-zinc-400 mb-1 tabular-nums">
                    {language === 'th' ? 'รัศมีครอบคลุม' : 'Coverage Radius'} ({coverageRadius}%)
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={50}
                    value={coverageRadius}
                    onChange={e => setCoverageRadius(Number(e.target.value))}
                    disabled={!canManageNetwork}
                    className="w-full accent-[#84CC16]"
                  />
                </div>
              </div>

              {/* Coordinates on floor plan */}
              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#84CC16]/25">
                <div>
                  <div className="flex justify-between text-[11px] text-zinc-600 dark:text-zinc-400 mb-1">
                    <span>พิกัดแกน X บนแปลน</span>
                    <span className="font-mono font-semibold text-[#4D7C0F] dark:text-[#A3E635] tabular-nums">{posX}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={posX}
                    onChange={e => setPosX(Number(e.target.value))}
                    disabled={!canManageNetwork}
                    className="w-full accent-[#84CC16]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-zinc-600 dark:text-zinc-400 mb-1">
                    <span>พิกัดแกน Y บนแปลน</span>
                    <span className="font-mono font-semibold text-[#4D7C0F] dark:text-[#A3E635] tabular-nums">{posY}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={posY}
                    onChange={e => setPosY(Number(e.target.value))}
                    disabled={!canManageNetwork}
                    className="w-full accent-[#84CC16]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#E4E4E7] dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
            >
              {language === 'th' ? 'ยกเลิก' : 'Cancel'}
            </button>

            <button
              type="submit"
              disabled={!canManageNetwork || isSaving}
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
              <span>{isSaving ? (language === 'th' ? 'กำลังบันทึก...' : 'Saving...') : (language === 'th' ? 'บันทึกการแก้ไข' : 'Save Changes')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
