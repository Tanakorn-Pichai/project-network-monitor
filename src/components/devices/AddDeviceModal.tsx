import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Device, DeviceType, DeviceStatus, AccessPoint } from '../../types';
import { X, Server, Plus, Radio, Shield, Network, HardDrive, CheckCircle2 } from 'lucide-react';

interface AddDeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (device: Device) => void;
}

export const AddDeviceModal: React.FC<AddDeviceModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { buildings, addDevice, language } = useApp();

  const [name, setName] = useState('');
  const [type, setType] = useState<DeviceType>('Access Point');
  const [ipAddress, setIpAddress] = useState('192.168.1.');
  const [macAddress, setMacAddress] = useState(
    () => `00:1B:67:${Math.floor(Math.random() * 89 + 10)}:${Math.floor(Math.random() * 89 + 10)}:${Math.floor(Math.random() * 89 + 10)}`
  );
  const [selectedBuildingId, setSelectedBuildingId] = useState(buildings[0]?.id || 'bldg-a');
  const selectedBuilding = buildings.find(b => b.id === selectedBuildingId) || buildings[0];

  const [floor, setFloor] = useState(selectedBuilding?.floors[0] || 'Floor 1');
  const [location, setLocation] = useState('');
  const [model, setModel] = useState('Aruba AP-535 Wi-Fi 6');
  const [status, setStatus] = useState<DeviceStatus>('up');
  const [monitorProtocol, setMonitorProtocol] = useState<'icmp' | 'snmp_v2c' | 'snmp_v3' | 'api'>('icmp');
  const [snmpPort, setSnmpPort] = useState('161');

  // AP specific parameters
  const [channel, setChannel] = useState<number>(36);
  const [frequency, setFrequency] = useState<'2.4GHz' | '5GHz'>('5GHz');
  const [coverageRadius, setCoverageRadius] = useState<number>(25);
  const [posX, setPosX] = useState<number>(50);
  const [posY, setPosY] = useState<number>(50);

  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!isOpen) return null;

  const handleTypeChange = (newType: DeviceType) => {
    setType(newType);
    if (newType === 'Access Point') {
      setModel('Aruba AP-535 Wi-Fi 6');
    } else if (newType === 'Switch') {
      setModel('Aruba CX 6300M 48-Port PoE+');
    } else if (newType === 'Router') {
      setModel('Cisco ASR 1001-X Gateway');
    } else if (newType === 'Firewall') {
      setModel('Fortinet FortiGate 100F NGFW');
    } else {
      setModel('Dell PowerEdge R750 Enterprise Server');
    }
  };

  const handleBuildingChange = (bId: string) => {
    setSelectedBuildingId(bId);
    const b = buildings.find(item => item.id === bId);
    if (b && b.floors.length > 0) {
      setFloor(b.floors[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = language === 'th' ? 'กรุณาระบุชื่ออุปกรณ์' : 'Device name is required';
    }

    if (!ipAddress.trim() || !/^(\d{1,3}\.){3}\d{1,3}$/.test(ipAddress.trim())) {
      newErrors.ipAddress = language === 'th' ? 'รูปแบบ IP Address ไม่ถูกต้อง (เช่น 192.168.1.55)' : 'Valid IPv4 address required';
    }

    if (!location.trim()) {
      newErrors.location = language === 'th' ? 'กรุณาระบุตำแหน่งที่ตั้ง / ห้อง' : 'Location is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const deviceId = `${type === 'Access Point' ? 'AP' : type === 'Switch' ? 'SW' : type === 'Router' ? 'RT' : type === 'Firewall' ? 'FW' : 'SRV'}-${Date.now().toString().slice(-5)}`;

    const newDevice: Device = {
      id: deviceId,
      name: name.trim(),
      type: type,
      ipAddress: ipAddress.trim(),
      macAddress: macAddress.trim(),
      serialNumber: `SN-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`,
      status: status,
      location: location.trim(),
      building: selectedBuilding?.name || 'Building A',
      floor: floor,
      uptime: '0d 0h 1m',
      uptimeSeconds: 60,
      cpuUsage: Math.floor(Math.random() * 15) + 10,
      memoryUsage: Math.floor(Math.random() * 25) + 20,
      storageUsage: 35,
      temperature: 38,
      responseTime: status === 'down' ? 999 : 1.6,
      lastChecked: new Date().toISOString(),
      traffic: {
        in: Math.round((Math.random() * 20 + 5) * 10) / 10,
        out: Math.round((Math.random() * 12 + 2) * 10) / 10,
      },
      model: model.trim(),
      firmware: '',
      monitorProtocol,
      snmpPort: Number(snmpPort) || 161,
      ports: type === 'Switch' ? [
        { portNumber: 1, name: '1/1/1 (Uplink)', status: 'up', speed: '10 Gbps', vlan: 1 },
        { portNumber: 2, name: '1/1/2', status: 'up', speed: '1 Gbps', vlan: 20, poeWatts: 15.4 },
        { portNumber: 3, name: '1/1/3', status: 'up', speed: '1 Gbps', vlan: 30, poeWatts: 12.0 },
        { portNumber: 4, name: '1/1/4', status: 'down', speed: '1 Gbps', vlan: 100 },
      ] : [
        { portNumber: 1, name: 'eth0 (PoE IN)', status: 'up', speed: '2.5 Gbps', vlan: 1, poeWatts: 25.5 },
      ],
    };

    let apData: Partial<AccessPoint> | undefined;
    if (type === 'Access Point') {
      apData = {
        x: posX,
        y: posY,
        signalStrength: status === 'down' ? -95 : -48,
        clientsCount: status === 'down' ? 0 : Math.floor(Math.random() * 25) + 5,
        channel: channel,
        frequency: frequency,
        coverageRadius: coverageRadius,
      };
    }

    addDevice(newDevice, apData);

    if (onSuccess) {
      onSuccess(newDevice);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 rounded-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#18181B] dark:bg-zinc-100 flex items-center justify-center text-[#84CC16] dark:text-[#18181B]">
              <Server className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                {language === 'th' ? 'เพิ่มอุปกรณ์เข้าสู่ระบบ (Add Device)' : 'Register New Device'}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {language === 'th'
                  ? 'ลงทะเบียนอุปกรณ์เครือข่าย FBA KMUTNB พร้อมตรวจสอบสถานะแบบเรียลไทม์'
                  : 'Commission new network node into NOC monitoring system'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Device Type Selector */}
          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-2">
              {language === 'th' ? '1. ประเภทอุปกรณ์ (Device Type)' : '1. Device Type'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(['Access Point', 'Switch', 'Router', 'Firewall', 'Server'] as DeviceType[]).map(t => (
                <button
                  type="button"
                  key={t}
                  onClick={() => handleTypeChange(t)}
                  className={`p-2.5 text-center border rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    type === t
                      ? 'border-[#84CC16] bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#3F6212] dark:text-[#A3E635]'
                      : 'border-[#E4E4E7] dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Identification */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                {language === 'th' ? 'ชื่ออุปกรณ์ (Hostname / Identifier) *' : 'Device Name *'}
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="เช่น AP-A-301, SW-DIST-FL2"
                className="w-full px-3.5 py-2 text-xs font-mono border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
              />
              {errors.name && <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">{errors.name}</p>}
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                {language === 'th' ? 'IP Address (IPv4) *' : 'IP Address *'}
              </label>
              <input
                type="text"
                value={ipAddress}
                onChange={e => setIpAddress(e.target.value)}
                placeholder="192.168.1.55"
                className="w-full px-3.5 py-2 text-xs font-mono border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
              />
              {errors.ipAddress && <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">{errors.ipAddress}</p>}
            </div>
          </div>

          {/* MAC Address & Model */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                MAC Address
              </label>
              <input
                type="text"
                value={macAddress}
                onChange={e => setMacAddress(e.target.value)}
                className="w-full px-3.5 py-2 text-xs font-mono border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                {language === 'th' ? 'รุ่น / ผู้ผลิต (Hardware Model)' : 'Hardware Model'}
              </label>
              <input
                type="text"
                value={model}
                onChange={e => setModel(e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">Monitoring Protocol</label>
              <select value={monitorProtocol} onChange={e => setMonitorProtocol(e.target.value as typeof monitorProtocol)} className="w-full px-3.5 py-2 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 rounded-xl">
                <option value="icmp">ICMP Ping (Online/Latency)</option>
                <option value="snmp_v2c">SNMP v2c (Telemetry)</option>
                <option value="snmp_v3">SNMP v3 (Secure Telemetry)</option>
                <option value="api">Vendor API</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">SNMP Port</label>
              <input type="number" min="1" max="65535" value={snmpPort} onChange={e => setSnmpPort(e.target.value)} disabled={monitorProtocol === 'icmp'} className="w-full px-3.5 py-2 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 rounded-xl disabled:opacity-50" />
            </div>
          </div>

          {/* Location & Placement */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                {language === 'th' ? 'อาคาร (Building)' : 'Building'}
              </label>
              <select
                value={selectedBuildingId}
                onChange={e => handleBuildingChange(e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
              >
                {buildings.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.thaiName || b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                {language === 'th' ? 'ชั้น (Floor)' : 'Floor'}
              </label>
              <select
                value={floor}
                onChange={e => setFloor(e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
              >
                {selectedBuilding?.floors.map(fl => (
                  <option key={fl} value={fl}>
                    {fl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                {language === 'th' ? 'ห้อง / จุดติดตั้ง *' : 'Location / Rack *'}
              </label>
              <input
                type="text"
                value={location}
                onChange={e => setLocation(e.target.value)}
                placeholder="เช่น Room 302, Rack 02"
                className="w-full px-3.5 py-2 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
              />
              {errors.location && <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">{errors.location}</p>}
            </div>
          </div>

          {/* Access Point Specific RF configuration */}
          {type === 'Access Point' && (
            <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/50 border border-[#E4E4E7] dark:border-zinc-800 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B] dark:text-zinc-100">
                <Radio className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
                <span>การตั้งค่าคลื่นและพิกัดบนผังแปลน (RF & Heat Map Placement)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-zinc-500 block mb-1">ความถี่ (Band)</label>
                  <select
                    value={frequency}
                    onChange={e => setFrequency(e.target.value as any)}
                    className="w-full px-3 py-1.5 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                  >
                    <option value="5GHz">5 GHz (High Speed)</option>
                    <option value="2.4GHz">2.4 GHz (Long Range)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-500 block mb-1">ช่องสัญญาณ (Channel)</label>
                  <select
                    value={channel}
                    onChange={e => setChannel(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                  >
                    {frequency === '5GHz' ? (
                      <>
                        <option value={36}>Channel 36</option>
                        <option value={40}>Channel 40</option>
                        <option value={44}>Channel 44</option>
                        <option value={48}>Channel 48</option>
                        <option value={149}>Channel 149</option>
                        <option value={157}>Channel 157</option>
                      </>
                    ) : (
                      <>
                        <option value={1}>Channel 1</option>
                        <option value={6}>Channel 6</option>
                        <option value={11}>Channel 11</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-500 block mb-1">รัศมีสัญญาณครอบคลุม (%)</label>
                  <input
                    type="number"
                    min={15}
                    max={40}
                    value={coverageRadius}
                    onChange={e => setCoverageRadius(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs font-mono tabular-nums border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                  />
                </div>
              </div>

              {/* Map Placement slider */}
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="text-[11px] text-zinc-500 flex justify-between mb-1">
                    <span>ตำแหน่งแกน X บนแปลน</span>
                    <span className="font-mono font-semibold text-[#4D7C0F] dark:text-[#A3E635] tabular-nums">{posX}%</span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={posX}
                    onChange={e => setPosX(Number(e.target.value))}
                    className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-full accent-[#84CC16] cursor-pointer"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-zinc-500 flex justify-between mb-1">
                    <span>ตำแหน่งแกน Y บนแปลน</span>
                    <span className="font-mono font-semibold text-[#4D7C0F] dark:text-[#A3E635] tabular-nums">{posY}%</span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={posY}
                    onChange={e => setPosY(Number(e.target.value))}
                    className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-full accent-[#84CC16] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#E4E4E7] dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold border border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
            >
              {language === 'th' ? 'ยกเลิก' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              <span>{language === 'th' ? 'บันทึกอุปกรณ์' : 'Save Device'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
