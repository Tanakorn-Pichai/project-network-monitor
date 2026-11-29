import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { AccessPoint } from '../../types';
import {
  Wifi,
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Users,
  Radio,
  Sliders,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  X,
  Sparkles,
  Plus,
  Edit,
  Trash2,
  Lock,
} from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge';
import { AddFloorPlanModal } from './AddFloorPlanModal';
import { AddDeviceModal } from '../devices/AddDeviceModal';
import { ManageFloorPlanModal } from './ManageFloorPlanModal';
import { EditDeviceModal } from '../devices/EditDeviceModal';

export const WifiHeatmapView: React.FC = () => {
  const {
    accessPoints,
    devices,
    buildings,
    updateApChannel,
    deleteDevice,
    canManageNetwork,
    requireNetworkAdmin,
    language,
    isDarkMode,
    refreshMockData,
  } = useApp();

  // Selected filters
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('bldg-a');
  const [selectedFloor, setSelectedFloor] = useState<string>('Floor 1');
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [frequencyFilter, setFrequencyFilter] = useState<'all' | '5GHz' | '2.4GHz'>('all');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [activeApModal, setActiveApModal] = useState<AccessPoint | null>(null);
  const [hoveredAp, setHoveredAp] = useState<AccessPoint | null>(null);

  // Modals
  const [isAddFloorPlanOpen, setIsAddFloorPlanOpen] = useState(false);
  const [isManagePlanOpen, setIsManagePlanOpen] = useState(false);
  const [isAddApOpen, setIsAddApOpen] = useState(false);
  const [deviceToEdit, setDeviceToEdit] = useState<any>(null);
  const [confirmDeleteApId, setConfirmDeleteApId] = useState<string | null>(null);

  // Current Building info
  const currentBuilding = buildings.find(b => b.id === selectedBuildingId) || buildings[0];

  // Dynamic rooms for current floor
  const currentFloorRooms = useMemo(() => {
    if (currentBuilding?.floorRooms?.[selectedFloor] && currentBuilding.floorRooms[selectedFloor].length > 0) {
      return currentBuilding.floorRooms[selectedFloor];
    }
    return [
      { id: 'rm-1', name: 'Room 101 (Dean Office)', vlan: 20, capacity: 40, x: 7, y: 11, width: 26, height: 34 },
      { id: 'rm-2', name: 'Room 102 (Staff Office)', vlan: 30, capacity: 30, x: 7, y: 52, width: 26, height: 37 },
      { id: 'rm-corr', name: 'CENTRAL CORRIDOR / LOBBY', vlan: 1, capacity: 0, x: 36, y: 11, width: 28, height: 78 },
      { id: 'rm-3', name: 'Room 105 (Student Affairs)', vlan: 100, capacity: 50, x: 67, y: 11, width: 26, height: 34 },
      { id: 'rm-4', name: 'Room 108 (Lecture Hall)', vlan: 100, capacity: 60, x: 67, y: 52, width: 26, height: 37 },
    ];
  }, [currentBuilding, selectedFloor]);

  // Access points for this building and floor
  const currentAPs = useMemo(() => {
    return accessPoints.filter(ap => {
      const bldg = buildings.find(b => b.id === selectedBuildingId);
      const matchBldg = bldg
        ? ap.building.includes(bldg.name) ||
          ap.building.includes(bldg.thaiName) ||
          (bldg.id === 'bldg-a' && ap.building.includes('Building A')) ||
          (bldg.id === 'bldg-b' && ap.building.includes('Building B')) ||
          (bldg.id === 'bldg-c' && ap.building.includes('Building C'))
        : true;
      const matchFloor = ap.floor === selectedFloor;
      const matchFreq = frequencyFilter === 'all' || ap.frequency === frequencyFilter;
      return matchBldg && matchFloor && matchFreq;
    });
  }, [accessPoints, selectedBuildingId, selectedFloor, frequencyFilter, buildings]);

  // Overall metrics for this floor
  const totalClients = currentAPs.reduce((sum, ap) => sum + ap.clientsCount, 0);
  const activeAPs = currentAPs.filter(ap => ap.status === 'up').length;

  const handleZoom = (delta: number) => {
    setZoomLevel(prev => Math.min(2.0, Math.max(0.7, Math.round((prev + delta) * 10) / 10)));
  };

  const resetZoom = () => setZoomLevel(1);

  // Helper for signal color
  const getSignalColor = (dbm: number) => {
    if (dbm >= -50) return '#10b981'; // Excellent (emerald)
    if (dbm >= -65) return '#84cc16'; // Good (lime)
    if (dbm >= -75) return '#f59e0b'; // Fair (amber)
    return '#ef4444'; // Poor (red)
  };

  return (
    <div className="space-y-6 pb-12">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Title: Mobile only, on Desktop it is in Header */}
        <div className="lg:hidden">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-zinc-100 tracking-tight">
            {language === 'th' ? 'แปลนอาคารและ Wi-Fi Heat Map' : 'Wi-Fi Heat Map & Floor Plan'}
          </h2>
        </div>

        {/* Building & Floor Selectors + Actions */}
        <div className="flex flex-wrap items-center gap-2 ml-auto lg:ml-0">
          {/* Building selector */}
          <div className="flex rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
            {buildings.map(b => (
              <button
                key={b.id}
                onClick={() => {
                  setSelectedBuildingId(b.id);
                  if (b.floors && b.floors.length > 0) {
                    setSelectedFloor(b.floors[0]);
                  }
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  selectedBuildingId === b.id
                    ? 'bg-[#18181B] text-white dark:bg-zinc-100 dark:text-[#18181B]'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100'
                }`}
              >
                {b.thaiName || b.name}
              </button>
            ))}
          </div>

          {/* Floor selector */}
          <div className="flex rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1 overflow-x-auto">
            {currentBuilding?.floors?.map(floor => (
              <button
                key={floor}
                onClick={() => setSelectedFloor(floor)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  selectedFloor === floor
                    ? 'bg-[#ECFCCB] text-[#3F6212] dark:bg-[#84CC16]/20 dark:text-[#A3E635]'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100'
                }`}
              >
                {floor.replace('Floor ', 'FL ')}
              </button>
            ))}
          </div>

          {/* Add Floor Plan Action */}
          <button
            onClick={() => {
              if (!canManageNetwork) {
                requireNetworkAdmin(language === 'th' ? 'เพิ่มแปลนอาคาร' : 'add floor plans');
                return;
              }
              setIsAddFloorPlanOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer whitespace-nowrap"
            title={language === 'th' ? 'เพิ่มแปลนอาคาร หรือเพิ่มชั้นใหม่' : 'Add building or floor plan'}
          >
            {canManageNetwork ? <Plus className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />}
            <span>{language === 'th' ? 'เพิ่มแปลน' : 'Add Plan'}</span>
          </button>

          {/* Manage / Edit Plan, Building & Rooms */}
          <button
            onClick={() => {
              if (!canManageNetwork) {
                requireNetworkAdmin(language === 'th' ? 'จัดการและแก้ไขแปลน' : 'manage floor plans');
                return;
              }
              setIsManagePlanOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
            title="แก้ไข/ลบ แปลนชั้น ข้อมูลอาคาร และห้อง"
          >
            <Edit className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
            <span>{language === 'th' ? 'แก้ไขแปลน/ห้อง' : 'Edit Plan'}</span>
          </button>

          {/* Add AP to this floor */}
          <button
            onClick={() => {
              if (!canManageNetwork) {
                requireNetworkAdmin(language === 'th' ? 'ติดตั้ง AP' : 'add AP devices');
                return;
              }
              setIsAddApOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
            title="เพิ่ม Access Point บนแปลนนี้"
          >
            <Radio className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
            <span>{language === 'th' ? '+ ติดตั้ง AP' : '+ Add AP'}</span>
          </button>
        </div>
      </div>

      {/* Heatmap Control Toolbar */}
      <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Toggles & Filters */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          {/* Heatmap Toggle */}
          <label className="flex items-center gap-2 cursor-pointer font-semibold text-zinc-700 dark:text-zinc-300 select-none">
            <input
              type="checkbox"
              checked={showHeatmap}
              onChange={e => setShowHeatmap(e.target.checked)}
              className="w-4 h-4 accent-[#84CC16] rounded border-zinc-300 dark:border-zinc-700"
            />
            <span>{language === 'th' ? 'แสดงชั้นคลื่นความถี่ (Heat Map)' : 'Show Heat Map'}</span>
          </label>

          {/* AP Labels Toggle */}
          <label className="flex items-center gap-2 cursor-pointer font-semibold text-zinc-700 dark:text-zinc-300 select-none">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={e => setShowLabels(e.target.checked)}
              className="w-4 h-4 accent-[#84CC16] rounded border-zinc-300 dark:border-zinc-700"
            />
            <span>{language === 'th' ? 'แสดงชื่อ AP' : 'Show AP Labels'}</span>
          </label>

          {/* Frequency Filter */}
          <div className="flex items-center gap-2 pl-3 border-l border-[#E4E4E7] dark:border-zinc-800">
            <span className="text-zinc-500 dark:text-zinc-400 font-medium">Band:</span>
            <select
              value={frequencyFilter}
              onChange={e => setFrequencyFilter(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-100 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
            >
              <option value="all">ทุกคลื่น (2.4 & 5 GHz)</option>
              <option value="5GHz">เฉพาะ 5 GHz (High Speed)</option>
              <option value="2.4GHz">เฉพาะ 2.4 GHz (Wide Coverage)</option>
            </select>
          </div>
        </div>

        {/* Right: Zoom & Floor stats */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <span className="flex items-center gap-1.5 font-semibold text-[#18181B] dark:text-zinc-200 px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700">
              <Radio className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
              {activeAPs}/{currentAPs.length} APs Online
            </span>
            <span className="flex items-center gap-1.5 font-semibold text-[#3F6212] dark:text-[#A3E635] px-2.5 py-1 rounded-full bg-[#ECFCCB] dark:bg-[#84CC16]/15">
              <Users className="w-3.5 h-3.5" strokeWidth={1.75} />
              {totalClients} Clients
            </span>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center rounded-xl border border-[#E4E4E7] dark:border-zinc-800 p-0.5 bg-[#F6F7F9] dark:bg-zinc-800">
            <button
              onClick={() => handleZoom(-0.15)}
              className="p-1.5 rounded-lg text-zinc-600 hover:text-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-white dark:hover:bg-zinc-700 transition-colors cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <span className="px-2 font-mono text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 min-w-[45px] text-center tabular-nums">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => handleZoom(0.15)}
              className="p-1.5 rounded-lg text-zinc-600 hover:text-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-white dark:hover:bg-zinc-700 transition-colors cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              onClick={resetZoom}
              className="p-1.5 rounded-lg text-zinc-600 hover:text-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-white dark:hover:bg-zinc-700 ml-1 border-l border-[#E4E4E7] dark:border-zinc-700 transition-colors cursor-pointer"
              title="Reset Zoom"
            >
              <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive Floor Canvas with Architectural SVG */}
      <div className="relative rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-950 overflow-hidden min-h-[480px] sm:min-h-[560px] flex items-center justify-center p-4 transition-colors">
        {/* Background Subtle Blueprint Grid */}
        <div
          className="absolute inset-0 opacity-40 dark:opacity-25 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(${isDarkMode ? '#3f3f46' : '#d4d4d8'} 1px, transparent 1px)`,
            backgroundSize: '24px 24px',
          }}
        />

        {/* Floor Canvas Scaled Container */}
        <div
          className="relative w-full max-w-4xl aspect-[16/10] transition-transform duration-200 select-none"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {/* Architectural SVG Blueprint */}
          <svg className="w-full h-full" viewBox="0 0 1000 620">
            <defs>
              {/* Radial Gradients for Heatmap propagation around each AP */}
              {currentAPs.map(ap => {
                const color = ap.status === 'down' ? '#ef4444' : ap.status === 'warning' ? '#f59e0b' : '#10b981';
                const midColor = ap.status === 'down' ? '#f87171' : ap.status === 'warning' ? '#fbbf24' : '#84cc16';
                const outerColor = ap.status === 'down' ? '#fca5a5' : ap.status === 'warning' ? '#fde68a' : '#a3e635';
                const opacity = ap.status === 'down' ? 0.22 : 0.42;
                return (
                  <radialGradient
                    key={`rf-grad-${ap.id}`}
                    id={`rf-grad-${ap.id}`}
                    cx="50%"
                    cy="50%"
                    r="50%"
                    fx="50%"
                    fy="50%"
                  >
                    <stop offset="0%" stopColor={color} stopOpacity={opacity} />
                    <stop offset="35%" stopColor={color} stopOpacity={opacity * 0.7} />
                    <stop offset="65%" stopColor={midColor} stopOpacity={opacity * 0.4} />
                    <stop offset="85%" stopColor={outerColor} stopOpacity={opacity * 0.16} />
                    <stop offset="100%" stopColor={isDarkMode ? '#18181b' : '#ffffff'} stopOpacity="0" />
                  </radialGradient>
                );
              })}

              {/* Grid pattern */}
              <pattern id="archGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke={isDarkMode ? '#27272a' : '#e4e4e7'} strokeWidth="0.75" strokeOpacity={isDarkMode ? 0.8 : 0.9} />
              </pattern>
            </defs>

            {/* Floor Plan Canvas Layer */}
            {currentBuilding?.floorPlanImages?.[selectedFloor] ? (
              <>
                <rect x="40" y="40" width="920" height="540" rx="14" fill={isDarkMode ? '#18181b' : '#ffffff'} stroke={isDarkMode ? '#3f3f46' : '#d4d4d8'} strokeWidth="2" />
                <image
                  href={currentBuilding.floorPlanImages[selectedFloor]}
                  x="48"
                  y="48"
                  width="904"
                  height="524"
                  preserveAspectRatio="xMidYMid meet"
                />
              </>
            ) : (
              <>
                {/* Blueprint Grid floor fill */}
                <rect x="40" y="40" width="920" height="540" rx="14" fill={isDarkMode ? '#18181b' : '#ffffff'} stroke={isDarkMode ? '#3f3f46' : '#d4d4d8'} strokeWidth="2" />
                <rect x="40" y="40" width="920" height="540" rx="14" fill="url(#archGrid)" />

                {/* Dynamic Room Compartments & Partitions */}
                {currentFloorRooms.map(room => {
                  const rx = (room.x / 100) * 1000;
                  const ry = (room.y / 100) * 620;
                  const rw = (room.width / 100) * 1000;
                  const rh = (room.height / 100) * 620;
                  const isCorridor = room.name.toLowerCase().includes('corridor') || room.name.toLowerCase().includes('lobby') || room.name.includes('โถง');

                  return (
                    <g key={room.id}>
                      <rect
                        x={rx}
                        y={ry}
                        width={rw}
                        height={rh}
                        rx="10"
                        fill={isDarkMode ? (isCorridor ? '#18181b' : '#27272a') : (isCorridor ? '#f4f4f5' : '#f6f7f9')}
                        fillOpacity={isDarkMode ? (isCorridor ? 0.75 : 0.65) : (isCorridor ? 0.75 : 0.95)}
                        stroke={isDarkMode ? (isCorridor ? '#3f3f46' : '#52525b') : (isCorridor ? '#d4d4d8' : '#a1a1aa')}
                        strokeWidth="1.5"
                        strokeDasharray={isCorridor ? '6 4' : undefined}
                      />
                      <text
                        x={rx + 15}
                        y={ry + 25}
                        fill={isDarkMode ? '#e4e4e7' : '#18181b'}
                        fontSize="12"
                        fontWeight="600"
                        fontFamily={isCorridor ? 'JetBrains Mono, monospace' : 'Plus Jakarta Sans, sans-serif'}
                        letterSpacing={isCorridor ? '1.5' : undefined}
                      >
                        {room.name}
                      </text>
                      {!isCorridor && (
                        <text
                          x={rx + 15}
                          y={ry + 44}
                          fill={isDarkMode ? '#a1a1aa' : '#71717a'}
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {room.capacity ? `Cap: ${room.capacity} Seats • ` : ''}{room.vlan ? `VLAN ${room.vlan}` : ''}
                        </text>
                      )}
                    </g>
                  );
                })}
              </>
            )}

            {/* Heat Map Layer: Overlay RF gradient circles around APs */}
            {showHeatmap &&
              currentAPs.map(ap => {
                const cx = (ap.x / 100) * 1000;
                const cy = (ap.y / 100) * 620;
                const r = (ap.coverageRadius / 100) * 1000 * 1.35;

                return (
                  <circle
                    key={`heatmap-circle-${ap.id}`}
                    cx={cx}
                    cy={cy}
                    r={ap.status === 'down' ? 60 : r}
                    fill={`url(#rf-grad-${ap.id})`}
                    className="transition-opacity duration-300"
                  />
                );
              })}

            {/* Access Point SVG Markers */}
            {currentAPs.map(ap => {
              const cx = (ap.x / 100) * 1000;
              const cy = (ap.y / 100) * 620;
              const isHovered = hoveredAp?.id === ap.id;

              return (
                <g
                  key={ap.id}
                  className="cursor-pointer group"
                  onClick={() => setActiveApModal(ap)}
                  onMouseEnter={() => setHoveredAp(ap)}
                  onMouseLeave={() => setHoveredAp(null)}
                >
                  {/* Outer halo ring if AP is up */}
                  {ap.status === 'up' && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 22 : 18}
                      fill="none"
                      stroke="#84cc16"
                      strokeWidth="1.75"
                      strokeDasharray="4 3"
                    />
                  )}

                  {/* AP Marker Circle */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r="12"
                    fill={ap.status === 'up' ? '#10b981' : ap.status === 'warning' ? '#f59e0b' : '#ef4444'}
                    stroke="#ffffff"
                    strokeWidth="2.5"
                  />

                  {/* Inner dot */}
                  <circle cx={cx} cy={cy} r="4" fill="#ffffff" />

                  {/* AP Label & Specs Badge */}
                  {showLabels && (
                    <g transform={`translate(${cx}, ${cy + 20})`}>
                      <rect
                        x="-74"
                        y="0"
                        width="148"
                        height="22"
                        rx="8"
                        fill="#18181b"
                        stroke="#3f3f46"
                        strokeWidth="1"
                        fillOpacity="0.94"
                      />
                      <text
                        x="0"
                        y="14.5"
                        textAnchor="middle"
                        fill="#fafafa"
                        fontSize="9.5"
                        fontWeight="600"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {ap.name.replace('AP-Building-', '')} ({ap.clientsCount} users)
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Floating Hover Tooltip */}
          {hoveredAp && (
            <div
              className="absolute z-30 pointer-events-none p-3.5 rounded-xl bg-[#18181B]/95 border border-zinc-700 shadow-lg text-xs text-white max-w-xs transition-all duration-75"
              style={{
                left: `${hoveredAp.x}%`,
                top: `${hoveredAp.y - 12}%`,
                transform: 'translate(-50%, -100%)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-semibold text-zinc-100">{hoveredAp.name}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                    hoveredAp.status === 'up'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : hoveredAp.status === 'warning'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-red-500/20 text-red-300'
                  }`}
                >
                  {hoveredAp.status}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">{hoveredAp.location}</p>

              <div className="mt-2 pt-2 border-t border-zinc-800 grid grid-cols-2 gap-3 text-[11px] tabular-nums">
                <div>
                  <span className="text-zinc-400 block text-[10px] uppercase">Signal</span>
                  <span className="font-semibold font-mono" style={{ color: getSignalColor(hoveredAp.signalStrength) }}>
                    {hoveredAp.signalStrength} dBm
                  </span>
                </div>
                <div>
                  <span className="text-zinc-400 block text-[10px] uppercase">Band / Channel</span>
                  <span className="font-semibold font-mono text-zinc-100">
                    {hoveredAp.frequency} / Ch {hoveredAp.channel}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Signal Strength Legend Bar (Bottom Left overlay) */}
        <div className="absolute bottom-4 left-4 p-3.5 rounded-xl bg-white/95 dark:bg-zinc-900/95 border border-[#E4E4E7] dark:border-zinc-800 text-xs max-w-xs sm:max-w-sm transition-colors">
          <span className="text-[11px] font-semibold text-[#18181B] dark:text-zinc-200 block mb-2">
            {language === 'th' ? 'ระดับความแรงสัญญาณ (Signal Strength - dBm)' : 'Signal Strength Legend (dBm)'}
          </span>
          <div className="w-full h-2 rounded-full bg-gradient-to-r from-emerald-500 via-[#84CC16] via-amber-400 to-red-500" />
          <div className="flex justify-between text-[10px] text-zinc-500 dark:text-zinc-400 mt-1.5 font-mono tabular-nums">
            <span>&gt;-50</span>
            <span>-65</span>
            <span>-75</span>
            <span>&lt;-85</span>
          </div>
        </div>

        {/* Interactive Instruction Note (Top Right) */}
        <div className="absolute top-4 right-4 hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 dark:bg-zinc-900/95 border border-[#E4E4E7] dark:border-zinc-800 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 transition-colors">
          <Info className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
          <span>Click Access Point to configure</span>
        </div>
      </div>

      {/* Access Point Details Modal / Popover */}
      {activeApModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900/80">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#4D7C0F] dark:text-[#A3E635]">
                  <Wifi className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                    {activeApModal.name}
                  </h3>
                  <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">{activeApModal.model}</p>
                </div>
              </div>
              <button
                onClick={() => setActiveApModal(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-800">
                <div>
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block mb-1">Status</span>
                  <StatusBadge status={activeApModal.status} size="sm" />
                </div>
                <div className="text-right tabular-nums">
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">Active Users</span>
                  <span className="text-base font-bold text-[#3F6212] dark:text-[#A3E635]">
                    {activeApModal.clientsCount} Clients
                  </span>
                </div>
              </div>

              {/* RF Specs Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px] mb-0.5">Signal (RSSI)</span>
                  <span
                    className="text-sm font-bold font-mono tabular-nums"
                    style={{ color: getSignalColor(activeApModal.signalStrength) }}
                  >
                    {activeApModal.signalStrength} dBm
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px] mb-0.5">Band</span>
                  <span className="text-sm font-bold font-mono text-[#18181B] dark:text-zinc-100">
                    {activeApModal.frequency}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px] mb-0.5">IP Address</span>
                  <span className="text-xs font-bold font-mono tabular-nums text-[#18181B] dark:text-zinc-100">
                    {activeApModal.ipAddress}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px] mb-0.5">Channel</span>
                  <span className="text-sm font-bold font-mono tabular-nums text-[#18181B] dark:text-zinc-100">
                    Ch {activeApModal.channel}
                  </span>
                </div>
              </div>

              {/* Location info */}
              <div className="p-3 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/40 text-xs">
                <span className="text-zinc-500 dark:text-zinc-400 block text-[11px] mb-0.5">Location</span>
                <span className="font-semibold text-[#18181B] dark:text-zinc-200">
                  {activeApModal.building} • {activeApModal.location}
                </span>
              </div>

              {/* Channel switcher control */}
              <div className="space-y-2 pt-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center justify-between">
                  <span>{language === 'th' ? 'ปรับเปลี่ยน Channel เพื่อลดคลื่นรบกวน:' : 'Switch Radio Channel:'}</span>
                </label>
                <div className="flex gap-2">
                  {[36, 40, 48, 149, 157].map(ch => (
                    <button
                      key={ch}
                      onClick={() => updateApChannel(activeApModal.id, ch)}
                      className={`flex-1 py-1.5 text-xs font-mono font-semibold tabular-nums rounded-xl border transition-colors cursor-pointer ${
                        activeApModal.channel === ch
                          ? 'bg-[#18181B] text-white border-[#18181B] dark:bg-[#84CC16] dark:text-[#18181B] dark:border-[#84CC16]'
                          : 'border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900/80">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (!canManageNetwork) {
                      requireNetworkAdmin(language === 'th' ? 'แก้ไข AP' : 'edit AP');
                      return;
                    }
                    const match = devices.find(d => d.id === activeApModal.id || d.name === activeApModal.name) || {
                      id: activeApModal.id,
                      name: activeApModal.name,
                      ipAddress: activeApModal.ipAddress,
                      macAddress: activeApModal.macAddress,
                      type: 'Access Point' as const,
                      building: activeApModal.building,
                      floor: activeApModal.floor,
                      location: activeApModal.location,
                      status: activeApModal.status,
                      uptime: '14d 6h',
                      responseTime: 4,
                      cpuUsage: 25,
                      memoryUsage: 35,
                      lastSeen: 'Just now',
                      serialNumber: 'AP-SN-2024',
                    };
                    setDeviceToEdit(match);
                    setActiveApModal(null);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
                  <span>{language === 'th' ? 'แก้ไข AP' : 'Edit AP'}</span>
                </button>

                <button
                  onClick={() => {
                    if (!canManageNetwork) {
                      requireNetworkAdmin(language === 'th' ? 'ลบ AP' : 'delete AP');
                      return;
                    }
                    setConfirmDeleteApId(activeApModal.id);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{language === 'th' ? 'ลบ AP' : 'Delete AP'}</span>
                </button>
              </div>

              <button
                onClick={() => setActiveApModal(null)}
                className="px-4 py-2 text-xs font-semibold bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] rounded-xl transition-colors cursor-pointer"
              >
                {language === 'th' ? 'ปิดหน้าต่าง' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete AP Confirmation Dialog */}
      {confirmDeleteApId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 shadow-lg p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-500/15 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'ยืนยันลบ Access Point' : 'Confirm AP Deletion'}
                </h3>
                <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">{confirmDeleteApId}</p>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {language === 'th'
                ? 'คุณแน่ใจหรือไม่ที่จะลบจุดเชื่อมต่อไร้สายนี้ออกจากระบบ และถอดออกจากแปลน Heat Map?'
                : 'Are you sure you want to remove this Access Point and its signal coverage from the floor plan?'}
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E4E4E7] dark:border-zinc-800">
              <button
                onClick={() => setConfirmDeleteApId(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
              >
                {language === 'th' ? 'ยกเลิก' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  deleteDevice(confirmDeleteApId);
                  setConfirmDeleteApId(null);
                  setActiveApModal(null);
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                <span>{language === 'th' ? 'ใช่, ยืนยันลบ AP' : 'Delete AP'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Floor Plan Modal */}
      <AddFloorPlanModal
        isOpen={isAddFloorPlanOpen}
        onClose={() => setIsAddFloorPlanOpen(false)}
        defaultBuildingId={selectedBuildingId}
        onSuccess={(newBuildingId, newFloor) => {
          setSelectedBuildingId(newBuildingId);
          setSelectedFloor(newFloor);
        }}
      />

      {/* Manage Floor Plan / Buildings / Rooms Modal */}
      <ManageFloorPlanModal
        isOpen={isManagePlanOpen}
        onClose={() => setIsManagePlanOpen(false)}
        buildingId={selectedBuildingId}
        floor={selectedFloor}
        onFloorChange={(bId, fl) => {
          setSelectedBuildingId(bId);
          setSelectedFloor(fl);
        }}
      />

      {/* Add Device Modal (Quick Add AP / Device to this Floor) */}
      <AddDeviceModal
        isOpen={isAddApOpen}
        onClose={() => setIsAddApOpen(false)}
      />

      {/* Edit AP / Device Modal */}
      {deviceToEdit && (
        <EditDeviceModal
          isOpen={Boolean(deviceToEdit)}
          onClose={() => setDeviceToEdit(null)}
          device={deviceToEdit}
        />
      )}
    </div>
  );
};
