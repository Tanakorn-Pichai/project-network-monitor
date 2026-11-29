import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Building, FloorRoom } from '../../types';
import {
  Layers,
  X,
  Edit,
  Trash2,
  Plus,
  Building as BuildingIcon,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  Lock,
  DoorOpen,
  Upload,
  RefreshCw,
} from 'lucide-react';

interface ManageFloorPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  buildingId: string;
  floor: string;
  onFloorChange?: (newBuildingId: string, newFloor: string) => void;
}

export const ManageFloorPlanModal: React.FC<ManageFloorPlanModalProps> = ({
  isOpen,
  onClose,
  buildingId,
  floor,
  onFloorChange,
}) => {
  const {
    buildings,
    updateBuilding,
    deleteBuilding,
    updateFloorPlan,
    deleteFloorPlan,
    addRoom,
    updateRoom,
    deleteRoom,
    canManageNetwork,
    language,
    isDarkMode,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'floor' | 'rooms' | 'building'>('floor');

  // Building State
  const currentBuilding = buildings.find(b => b.id === buildingId) || buildings[0];
  const [bldgThaiName, setBldgThaiName] = useState('');
  const [bldgName, setBldgName] = useState('');

  // Floor Plan State
  const [floorName, setFloorName] = useState(floor);
  const [floorImage, setFloorImage] = useState<string>('');
  const [imageFileName, setImageFileName] = useState('');

  // Room State
  const currentRooms = currentBuilding?.floorRooms?.[floor] || [];
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [isAddingRoom, setIsAddingRoom] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [roomVlan, setRoomVlan] = useState(20);
  const [roomCapacity, setRoomCapacity] = useState(40);
  const [roomDescription, setRoomDescription] = useState('');
  const [roomPosX, setRoomPosX] = useState(15);
  const [roomPosY, setRoomPosY] = useState(20);
  const [roomWidth, setRoomWidth] = useState(25);
  const [roomHeight, setRoomHeight] = useState(30);

  // Confirmations
  const [confirmDeleteFloor, setConfirmDeleteFloor] = useState(false);
  const [confirmDeleteBldg, setConfirmDeleteBldg] = useState(false);
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (currentBuilding) {
      setBldgThaiName(currentBuilding.thaiName || '');
      setBldgName(currentBuilding.name || '');
      setFloorName(floor);
      setFloorImage(currentBuilding.floorPlanImages?.[floor] || '');
      setErrorMsg('');
      setConfirmDeleteFloor(false);
      setConfirmDeleteBldg(false);
      setEditingRoomId(null);
      setIsAddingRoom(false);
    }
  }, [currentBuilding, floor, isOpen]);

  if (!isOpen || !currentBuilding) return null;

  // Handle floor image upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg(language === 'th' ? 'กรุณาเลือกไฟล์รูปภาพเท่านั้น' : 'Please upload an image file');
      return;
    }

    setImageFileName(file.name);
    const reader = new FileReader();
    reader.onload = event => {
      const result = event.target?.result as string;
      if (result) {
        setFloorImage(result);
      }
    };
    reader.readAsDataURL(file);
  };

  // 1. Save Floor Plan Changes
  const handleSaveFloorPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageNetwork) return;

    if (!floorName.trim()) {
      setErrorMsg(language === 'th' ? 'กรุณาระบุชื่อชั้น' : 'Floor name is required');
      return;
    }

    const ok = updateFloorPlan(currentBuilding.id, floor, floorName.trim(), floorImage);
    if (ok) {
      if (onFloorChange) onFloorChange(currentBuilding.id, floorName.trim());
      onClose();
    }
  };

  // Delete Floor Plan
  const handleDeleteFloorPlan = () => {
    if (!canManageNetwork) return;

    const ok = deleteFloorPlan(currentBuilding.id, floor);
    if (ok) {
      const remainingFloors = currentBuilding.floors.filter(f => f !== floor);
      if (onFloorChange && remainingFloors.length > 0) {
        onFloorChange(currentBuilding.id, remainingFloors[0]);
      }
      onClose();
    }
  };

  // 2. Save Building Changes
  const handleSaveBuilding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageNetwork) return;

    if (!bldgThaiName.trim() && !bldgName.trim()) {
      setErrorMsg(language === 'th' ? 'กรุณาระบุชื่ออาคาร' : 'Building name is required');
      return;
    }

    const ok = updateBuilding(currentBuilding.id, {
      thaiName: bldgThaiName.trim() || currentBuilding.thaiName,
      name: bldgName.trim() || currentBuilding.name,
    });
    if (ok) {
      onClose();
    }
  };

  // Delete Building
  const handleDeleteBuilding = () => {
    if (!canManageNetwork) return;

    const ok = deleteBuilding(currentBuilding.id);
    if (ok) {
      const remaining = buildings.filter(b => b.id !== currentBuilding.id);
      if (remaining.length > 0 && onFloorChange) {
        onFloorChange(remaining[0].id, remaining[0].floors[0] || 'Floor 1');
      }
      onClose();
    }
  };

  // 3. Room Management Handlers
  const handleStartAddRoom = () => {
    setIsAddingRoom(true);
    setEditingRoomId(null);
    setRoomName('');
    setRoomVlan(20);
    setRoomCapacity(30);
    setRoomDescription('');
    setRoomPosX(10);
    setRoomPosY(15);
    setRoomWidth(25);
    setRoomHeight(30);
  };

  const handleStartEditRoom = (room: FloorRoom) => {
    setEditingRoomId(room.id);
    setIsAddingRoom(false);
    setRoomName(room.name);
    setRoomVlan(room.vlan || 1);
    setRoomCapacity(room.capacity || 0);
    setRoomDescription(room.description || '');
    setRoomPosX(room.x || 10);
    setRoomPosY(room.y || 10);
    setRoomWidth(room.width || 25);
    setRoomHeight(room.height || 25);
  };

  const handleSaveRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageNetwork) return;

    if (!roomName.trim()) {
      setErrorMsg(language === 'th' ? 'กรุณาระบุชื่อห้อง' : 'Room name is required');
      return;
    }

    if (isAddingRoom) {
      addRoom(currentBuilding.id, floor, {
        name: roomName.trim(),
        vlan: roomVlan,
        capacity: roomCapacity,
        description: roomDescription.trim(),
        x: roomPosX,
        y: roomPosY,
        width: roomWidth,
        height: roomHeight,
      });
      setIsAddingRoom(false);
    } else if (editingRoomId) {
      updateRoom(currentBuilding.id, floor, editingRoomId, {
        name: roomName.trim(),
        vlan: roomVlan,
        capacity: roomCapacity,
        description: roomDescription.trim(),
        x: roomPosX,
        y: roomPosY,
        width: roomWidth,
        height: roomHeight,
      });
      setEditingRoomId(null);
    }
  };

  const handleDeleteRoom = (roomId: string) => {
    if (!canManageNetwork) return;
    deleteRoom(currentBuilding.id, floor, roomId);
    setConfirmDeleteRoomId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-3xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 rounded-2xl shadow-lg overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#ECFCCB] dark:bg-[#84CC16]/15 flex items-center justify-center text-[#4D7C0F] dark:text-[#A3E635]">
              <Layers className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'จัดการและแก้ไขแปลน / อาคาร / ห้อง' : 'Manage & Edit Plans, Buildings & Rooms'}
                </h3>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {currentBuilding.thaiName || currentBuilding.name} • {floor}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Permission Notice */}
        {!canManageNetwork && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-center gap-3 text-amber-700 dark:text-amber-400">
            <Lock className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="text-xs font-medium">
              {language === 'th'
                ? 'โหมดดูอย่างเดียว: บัญชีของคุณไม่มีสิทธิ์เพิ่ม แก้ไข หรือลบแปลน/อาคาร/ห้อง'
                : 'Read-only mode: Your account does not have permission to edit or delete floor plans.'}
            </span>
          </div>
        )}

        {/* Tab Switcher */}
        <div className="flex border-b border-[#E4E4E7] dark:border-zinc-800 px-6 bg-[#F6F7F9]/60 dark:bg-zinc-900 text-xs overflow-x-auto">
          <button
            onClick={() => setActiveTab('floor')}
            className={`py-3 px-4 font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'floor'
                ? 'border-[#84CC16] text-[#18181B] dark:text-zinc-100'
                : 'border-transparent text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-200'
            }`}
          >
            <Layers className={`w-3.5 h-3.5 ${activeTab === 'floor' ? 'text-[#4D7C0F] dark:text-[#A3E635]' : ''}`} strokeWidth={1.75} />
            <span>{language === 'th' ? 'แก้ไขแปลนชั้นนี้' : 'Floor Plan'}</span>
          </button>

          <button
            onClick={() => setActiveTab('rooms')}
            className={`py-3 px-4 font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 tabular-nums ${
              activeTab === 'rooms'
                ? 'border-[#84CC16] text-[#18181B] dark:text-zinc-100'
                : 'border-transparent text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-200'
            }`}
          >
            <DoorOpen className={`w-3.5 h-3.5 ${activeTab === 'rooms' ? 'text-[#4D7C0F] dark:text-[#A3E635]' : ''}`} strokeWidth={1.75} />
            <span>{language === 'th' ? `ห้องในแปลน (${currentRooms.length})` : `Rooms (${currentRooms.length})`}</span>
          </button>

          <button
            onClick={() => setActiveTab('building')}
            className={`py-3 px-4 font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'building'
                ? 'border-[#84CC16] text-[#18181B] dark:text-zinc-100'
                : 'border-transparent text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-200'
            }`}
          >
            <BuildingIcon className={`w-3.5 h-3.5 ${activeTab === 'building' ? 'text-[#4D7C0F] dark:text-[#A3E635]' : ''}`} strokeWidth={1.75} />
            <span>{language === 'th' ? 'ข้อมูลอาคาร' : 'Building Info'}</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 text-xs font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* TAB 1: Edit Floor Plan */}
          {activeTab === 'floor' && (
            <form onSubmit={handleSaveFloorPlan} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {language === 'th' ? 'ชื่อชั้น / รหัสชั้น *' : 'Floor Name / ID *'}
                </label>
                <input
                  type="text"
                  value={floorName}
                  onChange={e => setFloorName(e.target.value)}
                  disabled={!canManageNetwork}
                  placeholder="Floor 1 / ชั้น 1"
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#F6F7F9] dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
                  required
                />
              </div>

              {/* Plan Background Image */}
              <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/50 border border-[#E4E4E7] dark:border-zinc-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    <ImageIcon className="w-4 h-4 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
                    <span>{language === 'th' ? 'ภาพแปลนอาคาร (Blueprint / Floor Plan Image)' : 'Floor Plan Image'}</span>
                  </div>
                  {floorImage && canManageNetwork && (
                    <button
                      type="button"
                      onClick={() => setFloorImage('')}
                      className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      {language === 'th' ? 'รีเซ็ตเป็นพิมพ์เขียวสถาปัตย์จำลอง' : 'Revert to Blueprint Grid'}
                    </button>
                  )}
                </div>

                {floorImage ? (
                  <div className="space-y-2">
                    <div className="relative rounded-xl border border-[#E4E4E7] dark:border-zinc-700 max-h-48 overflow-hidden flex items-center justify-center bg-zinc-900">
                      <img
                        src={floorImage}
                        alt="Floor preview"
                        className="max-h-44 object-contain"
                      />
                    </div>
                    <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      ✓ {language === 'th' ? 'กำลังใช้งานภาพแปลนจริงบนแผนที่ Wi-Fi Heat Map' : 'Custom floor plan active on heatmap'}
                    </p>
                  </div>
                ) : (
                  <div className="p-5 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-center bg-white dark:bg-zinc-900/50">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
                      {language === 'th'
                        ? 'ปัจจุบันใช้: พิมพ์เขียวจำลองสถาปัตยกรรม (Vector Blueprint Grid)'
                        : 'Currently using default architectural blueprint layout'}
                    </p>
                    <label className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] cursor-pointer transition-colors ${!canManageNetwork ? 'opacity-50 pointer-events-none' : ''}`}>
                      <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{language === 'th' ? 'อัปโหลดภาพแปลนจริง' : 'Upload Image Plan'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                        disabled={!canManageNetwork}
                      />
                    </label>
                  </div>
                )}

                {floorImage && canManageNetwork && (
                  <div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4D7C0F] dark:text-[#A3E635] hover:underline cursor-pointer">
                      <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{language === 'th' ? 'เปลี่ยนรูปภาพแปลนใหม่' : 'Change image file'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#E4E4E7] dark:border-zinc-800">
                {/* Delete Floor Button */}
                {confirmDeleteFloor ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-600 dark:text-red-400 font-semibold">
                      {language === 'th' ? 'ยืนยันลบแปลนชั้นนี้?' : 'Confirm delete floor?'}
                    </span>
                    <button
                      type="button"
                      onClick={handleDeleteFloorPlan}
                      className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
                    >
                      {language === 'th' ? 'ใช่, ลบเลย' : 'Yes, Delete'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteFloor(false)}
                      className="px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {language === 'th' ? 'ยกเลิก' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteFloor(true)}
                    disabled={!canManageNetwork || currentBuilding.floors.length <= 1}
                    title={currentBuilding.floors.length <= 1 ? 'อาคารต้องมีผังชั้นอย่างน้อย 1 ชั้น' : 'ลบแปลนชั้นนี้'}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{language === 'th' ? 'ลบแปลนชั้นนี้' : 'Delete Floor Plan'}</span>
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
                  >
                    {language === 'th' ? 'ปิด' : 'Close'}
                  </button>
                  <button
                    type="submit"
                    disabled={!canManageNetwork}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                    <span>{language === 'th' ? 'บันทึกการแก้ไขแปลน' : 'Save Floor Plan'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 2: Manage Rooms */}
          {activeTab === 'rooms' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'ผังห้องและพื้นที่ใช้งาน (Rooms & Partitions)' : 'Floor Rooms & Zones'}
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {language === 'th'
                      ? `ห้องที่กำหนดไว้บนชั้น ${floor} (แสดงผลบนแปลนพิมพ์เขียว)`
                      : `Rooms mapped on ${floor}`}
                  </p>
                </div>

                {!isAddingRoom && !editingRoomId && (
                  <button
                    type="button"
                    onClick={handleStartAddRoom}
                    disabled={!canManageNetwork}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{language === 'th' ? 'เพิ่มห้อง' : 'Add Room'}</span>
                  </button>
                )}
              </div>

              {/* Add / Edit Room Form */}
              {(isAddingRoom || editingRoomId) && (
                <form onSubmit={handleSaveRoom} className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#84CC16]/50 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#E4E4E7] dark:border-zinc-700 pb-2.5">
                    <span className="text-xs font-bold text-[#3F6212] dark:text-[#A3E635]">
                      {isAddingRoom
                        ? (language === 'th' ? '+ เพิ่มห้องใหม่บนแปลน' : '+ Add New Room')
                        : (language === 'th' ? 'แก้ไขห้อง' : 'Edit Room')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingRoom(false);
                        setEditingRoomId(null);
                      }}
                      className="p-1 rounded-lg text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        {language === 'th' ? 'ชื่อห้อง (Room Name) *' : 'Room Name *'}
                      </label>
                      <input
                        type="text"
                        value={roomName}
                        onChange={e => setRoomName(e.target.value)}
                        placeholder="Room A101 (Dean Office)"
                        className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        {language === 'th' ? 'คำอธิบาย / ใช้งานโดย' : 'Description / Usage'}
                      </label>
                      <input
                        type="text"
                        value={roomDescription}
                        onChange={e => setRoomDescription(e.target.value)}
                        placeholder="สำนักงาน / ห้องปฏิบัติการ"
                        className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">VLAN</label>
                      <input
                        type="number"
                        min={1}
                        max={4094}
                        value={roomVlan}
                        onChange={e => setRoomVlan(Number(e.target.value))}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        {language === 'th' ? 'ความจุ (ที่นั่ง)' : 'Capacity (Seats)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        value={roomCapacity}
                        onChange={e => setRoomCapacity(Number(e.target.value))}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        {language === 'th' ? 'พิกัด X (%)' : 'Pos X (%)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={90}
                        value={roomPosX}
                        onChange={e => setRoomPosX(Number(e.target.value))}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        {language === 'th' ? 'พิกัด Y (%)' : 'Pos Y (%)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={90}
                        value={roomPosY}
                        onChange={e => setRoomPosY(Number(e.target.value))}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingRoom(false);
                        setEditingRoomId(null);
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 text-zinc-600 hover:bg-white dark:hover:bg-zinc-800 dark:text-zinc-300 transition-colors cursor-pointer"
                    >
                      {language === 'th' ? 'ยกเลิก' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer"
                    >
                      {language === 'th' ? 'บันทึกห้อง' : 'Save Room'}
                    </button>
                  </div>
                </form>
              )}

              {/* Rooms List */}
              <div className="rounded-xl border border-[#E4E4E7] dark:border-zinc-800 divide-y divide-[#E4E4E7] dark:divide-zinc-800 overflow-hidden">
                {currentRooms.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {language === 'th' ? 'ยังไม่มีข้อมูลห้องบนชั้นนี้' : 'No rooms configured on this floor.'}
                  </div>
                ) : (
                  currentRooms.map(r => (
                    <div
                      key={r.id}
                      className="p-3.5 flex items-center justify-between hover:bg-[#F6F7F9] dark:hover:bg-zinc-800/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 shrink-0">
                          <DoorOpen className="w-4 h-4" strokeWidth={1.75} />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-[#18181B] dark:text-zinc-100">
                              {r.name}
                            </span>
                            {r.vlan && (
                              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#3F6212] dark:text-[#A3E635] tabular-nums">
                                VLAN {r.vlan}
                              </span>
                            )}
                            {r.capacity && (
                              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                                {r.capacity} Seats
                              </span>
                            )}
                          </div>
                          {r.description && (
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                              {r.description}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Room Actions */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEditRoom(r)}
                          disabled={!canManageNetwork}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-700 disabled:opacity-40 transition-colors cursor-pointer"
                          title="แก้ไขห้อง"
                        >
                          <Edit className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>

                        {confirmDeleteRoomId === r.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteRoom(r.id)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                            >
                              ลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteRoomId(null)}
                              className="px-2 py-1 text-[11px] text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-200 cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRoomId(r.id)}
                            disabled={!canManageNetwork}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-40 transition-colors cursor-pointer"
                            title="ลบห้อง"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Edit Building */}
          {activeTab === 'building' && (
            <form onSubmit={handleSaveBuilding} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {language === 'th' ? 'ชื่ออาคาร (ภาษาไทย) *' : 'Building Thai Name *'}
                </label>
                <input
                  type="text"
                  value={bldgThaiName}
                  onChange={e => setBldgThaiName(e.target.value)}
                  disabled={!canManageNetwork}
                  placeholder="อาคารวิชาการ 1 (อาคาร A)"
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#F6F7F9] dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {language === 'th' ? 'ชื่ออาคาร (English)' : 'Building English Name'}
                </label>
                <input
                  type="text"
                  value={bldgName}
                  onChange={e => setBldgName(e.target.value)}
                  disabled={!canManageNetwork}
                  placeholder="Building A (Academic Hall)"
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#F6F7F9] dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16] text-[#18181B] dark:text-zinc-100 disabled:opacity-60"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/40 border border-[#E4E4E7] dark:border-zinc-800 text-xs space-y-1.5 text-zinc-600 dark:text-zinc-400 tabular-nums">
                <div className="flex justify-between">
                  <span>รหัสอาคาร (ID):</span>
                  <span className="font-mono font-semibold text-[#18181B] dark:text-zinc-100">{currentBuilding.id}</span>
                </div>
                <div className="flex justify-between">
                  <span>จำนวนชั้นทั้งหมด:</span>
                  <span className="font-semibold text-[#18181B] dark:text-zinc-100">{currentBuilding.floors.length} ชั้น</span>
                </div>
                <div className="flex justify-between">
                  <span>อุปกรณ์ที่ติดตั้ง:</span>
                  <span className="font-semibold text-[#18181B] dark:text-zinc-100">{currentBuilding.totalDevices} ชิ้น</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#E4E4E7] dark:border-zinc-800">
                {/* Delete Building Button */}
                {confirmDeleteBldg ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-600 dark:text-red-400 font-semibold">
                      {language === 'th' ? 'ยืนยันลบอาคารนี้และผังทั้งหมด?' : 'Confirm delete building?'}
                    </span>
                    <button
                      type="button"
                      onClick={handleDeleteBuilding}
                      className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
                    >
                      {language === 'th' ? 'ใช่, ลบอาคาร' : 'Yes, Delete Building'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteBldg(false)}
                      className="px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {language === 'th' ? 'ยกเลิก' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteBldg(true)}
                    disabled={!canManageNetwork || buildings.length <= 1}
                    title={buildings.length <= 1 ? 'ต้องมีอาคารอย่างน้อย 1 อาคาร' : 'ลบอาคารนี้'}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{language === 'th' ? 'ลบอาคารนี้' : 'Delete Building'}</span>
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
                  >
                    {language === 'th' ? 'ปิด' : 'Close'}
                  </button>
                  <button
                    type="submit"
                    disabled={!canManageNetwork}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                    <span>{language === 'th' ? 'บันทึกข้อมูลอาคาร' : 'Save Building'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
