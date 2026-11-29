import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Layers, Plus, Upload, Image as ImageIcon, Building as BuildingIcon, Check, MapPin } from 'lucide-react';
import { Building } from '../../types';

interface AddFloorPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultBuildingId?: string;
  onSuccess?: (buildingId: string, floorName: string) => void;
}

export const AddFloorPlanModal: React.FC<AddFloorPlanModalProps> = ({
  isOpen,
  onClose,
  defaultBuildingId,
  onSuccess,
}) => {
  const { buildings, addBuilding, addFloorToBuilding, addDevice, language } = useApp();

  // Mode: Existing Building or Create New Building
  const [isCreatingNewBuilding, setIsCreatingNewBuilding] = useState(false);
  const [selectedBuildingId, setSelectedBuildingId] = useState(defaultBuildingId || buildings[0]?.id || 'bldg-a');

  // New building fields
  const [newBuildingName, setNewBuildingName] = useState('');
  const [newBuildingThaiName, setNewBuildingThaiName] = useState('');

  // Floor plan fields
  const [floorName, setFloorName] = useState('');
  const [floorTitle, setFloorTitle] = useState('');
  const [layoutType, setLayoutType] = useState<'blueprint' | 'upload'>('blueprint');
  const [uploadedImagePreview, setUploadedImagePreview] = useState<string>('');

  // Optional first AP
  const [addInitialAp, setAddInitialAp] = useState(true);
  const [apName, setApName] = useState('');
  const [apIp, setApIp] = useState('192.168.1.');
  const [apModel, setApModel] = useState('Aruba AP-535 Wi-Fi 6');

  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!isOpen) return null;

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setErrors(prev => ({ ...prev, image: 'ขนาดไฟล์รูปภาพไม่ควรเกิน 2MB' }));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUploadedImagePreview(reader.result);
          setErrors(prev => {
            const next = { ...prev };
            delete next.image;
            return next;
          });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!floorName.trim()) {
      newErrors.floorName = language === 'th' ? 'กรุณาระบุชื่อชั้นหรือรหัสแปลน' : 'Floor name is required';
    }

    if (isCreatingNewBuilding) {
      if (!newBuildingName.trim()) {
        newErrors.newBuildingName = language === 'th' ? 'กรุณาระบุชื่ออาคารภาษาอังกฤษ' : 'Building name is required';
      }
      if (!newBuildingThaiName.trim()) {
        newErrors.newBuildingThaiName = language === 'th' ? 'กรุณาระบุชื่ออาคารภาษาไทย' : 'Thai name is required';
      }
    }

    if (addInitialAp && !apName.trim()) {
      newErrors.apName = language === 'th' ? 'กรุณาระบุชื่อ Access Point' : 'AP name is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    let targetBuildingId = selectedBuildingId;
    let targetBuildingName = buildings.find(b => b.id === selectedBuildingId)?.name || 'Building A';

    // 1. Create building if new
    if (isCreatingNewBuilding) {
      const generatedId = `bldg-${Date.now().toString().slice(-4)}`;
      const buildingData: Building = {
        id: generatedId,
        name: newBuildingName.trim(),
        thaiName: newBuildingThaiName.trim(),
        floors: [floorName.trim()],
        totalDevices: addInitialAp ? 1 : 0,
        apCount: addInitialAp ? 1 : 0,
        floorPlanImages: uploadedImagePreview ? { [floorName.trim()]: uploadedImagePreview } : {},
      };
      addBuilding(buildingData);
      targetBuildingId = generatedId;
      targetBuildingName = buildingData.name;
    } else {
      // 2. Add floor to existing building
      addFloorToBuilding(selectedBuildingId, floorName.trim(), uploadedImagePreview || undefined);
    }

    // 3. Optional initial AP
    if (addInitialAp) {
      const apId = `AP-${Date.now().toString().slice(-5)}`;
      addDevice({
        id: apId,
        name: apName.trim(),
        type: 'Access Point',
        ipAddress: apIp.trim(),
        macAddress: `00:1B:67:${Math.floor(Math.random() * 89 + 10)}:${Math.floor(Math.random() * 89 + 10)}:${Math.floor(Math.random() * 89 + 10)}`,
        serialNumber: `SN-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`,
        status: 'up',
        location: floorTitle.trim() || `${floorName.trim()} Main Area`,
        building: targetBuildingName,
        floor: floorName.trim(),
        uptime: '0d 0h 1m',
        uptimeSeconds: 60,
        cpuUsage: 12,
        memoryUsage: 28,
        storageUsage: 30,
        temperature: 36,
        responseTime: 1.8,
        lastChecked: new Date().toISOString(),
        traffic: { in: 15.4, out: 8.2 },
        model: apModel,
        firmware: 'AOS-8.10.0',
        ports: [
          { portNumber: 1, name: 'eth0 (PoE IN)', status: 'up', speed: '2.5 Gbps', vlan: 1, poeWatts: 25.5 },
        ],
      }, {
        x: 48,
        y: 42,
        signalStrength: -45,
        clientsCount: 8,
        channel: 36,
        frequency: '5GHz',
        coverageRadius: 28,
      });
    }

    if (onSuccess) {
      onSuccess(targetBuildingId, floorName.trim());
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 rounded-2xl shadow-lg overflow-hidden my-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#ECFCCB] dark:bg-[#84CC16]/15 flex items-center justify-center text-[#4D7C0F] dark:text-[#A3E635]">
              <Layers className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                {language === 'th' ? 'เพิ่มแปลนอาคาร / ชั้นใหม่' : 'Add Floor Plan'}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {language === 'th'
                  ? 'กำหนดผังชั้นอาคารและระบบคลื่นความถี่ Wi-Fi Heat Map'
                  : 'Register a new floor layout and wireless simulation canvas'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Target Building Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {language === 'th' ? '1. เลือกอาคาร (Building)' : '1. Select Building'}
              </label>
              <button
                type="button"
                onClick={() => setIsCreatingNewBuilding(!isCreatingNewBuilding)}
                className="text-xs text-[#4D7C0F] dark:text-[#A3E635] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>
                  {isCreatingNewBuilding
                    ? language === 'th' ? 'เลือกอาคารที่มีอยู่เดิม' : 'Use Existing Building'
                    : language === 'th' ? '+ สร้างอาคารใหม่' : '+ Create New Building'}
                </span>
              </button>
            </div>

            {!isCreatingNewBuilding ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {buildings.map(b => (
                  <button
                    type="button"
                    key={b.id}
                    onClick={() => setSelectedBuildingId(b.id)}
                    className={`p-3 text-left border rounded-xl transition-colors flex items-center justify-between cursor-pointer ${
                      selectedBuildingId === b.id
                        ? 'border-[#84CC16] bg-[#ECFCCB]/60 dark:bg-[#84CC16]/15 text-[#18181B] dark:text-zinc-100'
                        : 'border-[#E4E4E7] dark:border-zinc-800 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold">{b.thaiName || b.name}</div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">{b.floors.length} ชั้น • {b.apCount} APs</div>
                    </div>
                    {selectedBuildingId === b.id && <Check className="w-4 h-4 text-[#4D7C0F] dark:text-[#A3E635] shrink-0" strokeWidth={2} />}
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800 space-y-3">
                <div>
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 block mb-1">
                    {language === 'th' ? 'ชื่ออาคาร (ภาษาไทย) *' : 'Building Name (TH) *'}
                  </label>
                  <input
                    type="text"
                    value={newBuildingThaiName}
                    onChange={e => setNewBuildingThaiName(e.target.value)}
                    placeholder="เช่น อาคารศูนย์วิจัยนวัตกรรมบริหารธุรกิจ (อาคาร D)"
                    className="w-full px-3 py-2 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
                  />
                  {errors.newBuildingThaiName && <p className="text-[11px] text-red-500 mt-1">{errors.newBuildingThaiName}</p>}
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 block mb-1">
                    {language === 'th' ? 'ชื่ออาคาร (English Name) *' : 'Building Name (EN) *'}
                  </label>
                  <input
                    type="text"
                    value={newBuildingName}
                    onChange={e => setNewBuildingName(e.target.value)}
                    placeholder="e.g. Building D (Innovation Center)"
                    className="w-full px-3 py-2 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
                  />
                  {errors.newBuildingName && <p className="text-[11px] text-red-500 mt-1">{errors.newBuildingName}</p>}
                </div>
              </div>
            )}
          </div>

          {/* Floor & Plan Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                {language === 'th' ? '2. รหัสชั้น / ชื่อชั้น *' : '2. Floor / Level *'}
              </label>
              <input
                type="text"
                value={floorName}
                onChange={e => setFloorName(e.target.value)}
                placeholder="เช่น Floor 4, Floor 5, หรือ ชั้นลอย"
                className="w-full px-3 py-2 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
              />
              {errors.floorName && <p className="text-[11px] text-red-500 mt-1">{errors.floorName}</p>}
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                {language === 'th' ? 'ชื่อโซน / โครงการแปลน' : 'Zone / Plan Description'}
              </label>
              <input
                type="text"
                value={floorTitle}
                onChange={e => setFloorTitle(e.target.value)}
                placeholder="เช่น ห้องบรรยาย Smart Classroom & Co-Working"
                className="w-full px-3 py-2 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
              />
            </div>
          </div>

          {/* Floor Layout Mode */}
          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-2">
              {language === 'th' ? '3. รูปแบบผังแปลนอาคาร (Plan Layout)' : '3. Floor Plan Layout Style'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLayoutType('blueprint')}
                className={`p-3.5 text-left border rounded-xl transition-colors flex items-start gap-3 cursor-pointer ${
                  layoutType === 'blueprint'
                    ? 'border-[#84CC16] bg-[#ECFCCB]/60 dark:bg-[#84CC16]/15'
                    : 'border-[#E4E4E7] dark:border-zinc-800 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className="p-2 bg-[#ECFCCB] dark:bg-[#84CC16]/20 text-[#4D7C0F] dark:text-[#A3E635] rounded-xl shrink-0">
                  <Layers className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'พิมพ์เขียวสถาปัตย์จำลอง (Vector Blueprint)' : 'Architectural Vector Blueprint'}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    ห้องปฏิบัติการ, โถงทางเดินกลาง, ห้องพักอาจารย์ (พร้อม Grid 1m x 1m)
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setLayoutType('upload')}
                className={`p-3.5 text-left border rounded-xl transition-colors flex items-start gap-3 cursor-pointer ${
                  layoutType === 'upload'
                    ? 'border-[#84CC16] bg-[#ECFCCB]/60 dark:bg-[#84CC16]/15'
                    : 'border-[#E4E4E7] dark:border-zinc-800 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className="p-2 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0">
                  <Upload className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'อัปโหลดภาพแปลนจริง (Image Upload)' : 'Upload Custom Plan Image'}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    รองรับไฟล์ PNG, JPG, SVG จากแบบแปลน CAD หรือไฟล์ภาพผังอาคาร
                  </div>
                </div>
              </button>
            </div>

            {layoutType === 'upload' && (
              <div className="mt-3 p-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/40 text-center">
                <input
                  type="file"
                  id="floorPlanFileInput"
                  accept="image/png, image/jpeg, image/svg+xml"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
                <label
                  htmlFor="floorPlanFileInput"
                  className="cursor-pointer flex flex-col items-center justify-center gap-1.5"
                >
                  <ImageIcon className="w-6 h-6 text-zinc-400" strokeWidth={1.75} />
                  <span className="text-xs font-semibold text-[#4D7C0F] dark:text-[#A3E635] hover:underline">
                    {uploadedImagePreview
                      ? language === 'th' ? 'คลิกเพื่อเปลี่ยนรูปภาพแปลน' : 'Change Image'
                      : language === 'th' ? 'คลิกเพื่อเลือกไฟล์รูปภาพแปลน (ไม่เกิน 2MB)' : 'Click to select floor plan image'}
                  </span>
                  <span className="text-[11px] text-zinc-400">PNG, JPG, SVG</span>
                </label>

                {uploadedImagePreview && (
                  <div className="mt-3 p-2 rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 inline-block">
                    <img
                      src={uploadedImagePreview}
                      alt="Floor plan preview"
                      className="max-h-28 max-w-full object-contain mx-auto rounded-lg"
                    />
                    <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 block mt-1">✓ โหลดรูปภาพแปลนสำเร็จ</span>
                  </div>
                )}
                {errors.image && <p className="text-[11px] text-red-500 mt-1">{errors.image}</p>}
              </div>
            )}
          </div>

          {/* Optional First AP deployment */}
          <div className="pt-3 border-t border-[#E4E4E7] dark:border-zinc-800">
            <label className="flex items-center gap-2 cursor-pointer mb-3 select-none">
              <input
                type="checkbox"
                checked={addInitialAp}
                onChange={e => setAddInitialAp(e.target.checked)}
                className="w-4 h-4 accent-[#84CC16] rounded border-zinc-300 dark:border-zinc-700"
              />
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {language === 'th' ? 'เพิ่ม Access Point ตัวแรกบนแปลนนี้ทันที' : 'Deploy initial Access Point on this plan'}
              </span>
            </label>

            {addInitialAp && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800">
                <div>
                  <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block mb-1">
                    {language === 'th' ? 'ชื่อ AP *' : 'AP Name *'}
                  </label>
                  <input
                    type="text"
                    value={apName}
                    onChange={e => setApName(e.target.value)}
                    placeholder="เช่น AP-NEW-01"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
                  />
                  {errors.apName && <p className="text-[11px] text-red-500 mt-0.5">{errors.apName}</p>}
                </div>

                <div>
                  <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block mb-1">IP Address</label>
                  <input
                    type="text"
                    value={apIp}
                    onChange={e => setApIp(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block mb-1">รุ่นอุปกรณ์</label>
                  <input
                    type="text"
                    value={apModel}
                    onChange={e => setApModel(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E4E7] dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold border border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
            >
              {language === 'th' ? 'ยกเลิก' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{language === 'th' ? 'บันทึกแปลนอาคาร' : 'Save Floor Plan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
