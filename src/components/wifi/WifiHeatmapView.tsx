import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { AccessPoint, FloorRoom, FloorWall, WallMaterial } from '../../types';
import {
  Wifi,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Users,
  Radio,
  AlertTriangle,
  Info,
  X,
  Plus,
  Edit,
  Trash2,
  Lock,
  Move,
  PenLine,
  MousePointer2,
  Ruler,
  RotateCcw,
  Layers,
} from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge';
import { AddFloorPlanModal } from './AddFloorPlanModal';
import { AddDeviceModal } from '../devices/AddDeviceModal';
import { ManageFloorPlanModal } from './ManageFloorPlanModal';
import { EditDeviceModal } from '../devices/EditDeviceModal';
import {
  WALL_MATERIALS,
  WALL_MATERIAL_LIST,
  FLOOR_ASPECT_RATIO,
  generateDefaultWallsFromRooms,
  renderRfHeatmapCanvas,
  calculatePointSignal,
  PointSignalReading,
} from '../../utils/rfPropagation';

type CanvasToolMode = 'ap' | 'draw-wall' | 'edit-wall';

export const WifiHeatmapView: React.FC = () => {
  const {
    accessPoints,
    devices,
    buildings,
    updateApChannel,
    updateApTxPower,
    updateApPosition,
    deleteDevice,
    setFloorWalls,
    addFloorWall,
    updateFloorWall,
    deleteFloorWall,
    setFloorScale,
    canManageNetwork,
    requireNetworkAdmin,
    language,
    isDarkMode,
  } = useApp();

  // Selected building & floor
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('bldg-a');
  const [selectedFloor, setSelectedFloor] = useState<string>('Floor 1');

  // Display layers & filters
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showWalls, setShowWalls] = useState<boolean>(true);
  const [showRoomZones, setShowRoomZones] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [frequencyFilter, setFrequencyFilter] = useState<'all' | '5GHz' | '2.4GHz'>('all');
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // Interactive tool mode: Move/Inspect AP | Draw Walls | Edit/Delete Walls
  const [toolMode, setToolMode] = useState<CanvasToolMode>('ap');
  const [isDragEnabled, setIsDragEnabled] = useState<boolean>(true);
  const [activeMaterial, setActiveMaterial] = useState<WallMaterial>('brick');
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);

  // Active modals & hover state
  const [activeApModalId, setActiveApModalId] = useState<string | null>(null);
  const [hoveredAp, setHoveredAp] = useState<AccessPoint | null>(null);
  const [probeReading, setProbeReading] = useState<(PointSignalReading & { x: number; y: number; roomName?: string }) | null>(null);
  const [isAddFloorPlanOpen, setIsAddFloorPlanOpen] = useState(false);
  const [isManagePlanOpen, setIsManagePlanOpen] = useState(false);
  const [isAddApOpen, setIsAddApOpen] = useState(false);
  const [deviceToEdit, setDeviceToEdit] = useState<any>(null);
  const [confirmDeleteApId, setConfirmDeleteApId] = useState<string | null>(null);

  // Refs for SVG & RF Canvas
  const svgRef = useRef<SVGSVGElement | null>(null);
  const heatmapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Live AP drag state
  const [dragState, setDragState] = useState<{
    apId: string;
    apName: string;
    x: number;
    y: number;
    hasMoved: boolean;
  } | null>(null);
  const dragMetaRef = useRef<{
    apId: string;
    apName: string;
    startClientX: number;
    startClientY: number;
    offsetX: number;
    offsetY: number;
    x: number;
    y: number;
    hasMoved: boolean;
  } | null>(null);
  const suppressClickRef = useRef<boolean>(false);

  // Live Wall Drawing state
  const [drawingWall, setDrawingWall] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const drawingWallRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  // Live Wall Endpoint Dragging state (for edit-wall mode)
  const [draggingEndpoint, setDraggingEndpoint] = useState<{
    wallId: string;
    endpoint: 'start' | 'end';
    x: number;
    y: number;
  } | null>(null);
  const draggingEndpointRef = useRef<{
    wallId: string;
    endpoint: 'start' | 'end';
    x: number;
    y: number;
  } | null>(null);

  const activeApModal = useMemo(
    () => (activeApModalId ? accessPoints.find(ap => ap.id === activeApModalId) || null : null),
    [activeApModalId, accessPoints]
  );

  // Current Building info
  const currentBuilding = buildings.find(b => b.id === selectedBuildingId) || buildings[0];
  const uploadedFloorImage = currentBuilding?.floorPlanImages?.[selectedFloor] || '';
  const floorWidthMeters = currentBuilding?.floorWidthMeters?.[selectedFloor] ?? 32;

  // Dynamic rooms for current floor
  const currentFloorRooms: FloorRoom[] = useMemo(() => {
    if (currentBuilding?.floorRooms?.[selectedFloor] && currentBuilding.floorRooms[selectedFloor].length > 0) {
      return currentBuilding.floorRooms[selectedFloor];
    }
    if (uploadedFloorImage) {
      return [];
    }
    return [
      { id: 'rm-1', name: 'Room 101 (Dean Office)', vlan: 20, capacity: 40, x: 7, y: 11, width: 26, height: 34 },
      { id: 'rm-2', name: 'Room 102 (Staff Office)', vlan: 30, capacity: 30, x: 7, y: 52, width: 26, height: 37 },
      { id: 'rm-corr', name: 'CENTRAL CORRIDOR / LOBBY', vlan: 1, capacity: 0, x: 36, y: 11, width: 28, height: 78 },
      { id: 'rm-3', name: 'Room 105 (Student Affairs)', vlan: 100, capacity: 50, x: 67, y: 11, width: 26, height: 34 },
      { id: 'rm-4', name: 'Room 108 (Lecture Hall)', vlan: 100, capacity: 60, x: 67, y: 52, width: 26, height: 37 },
    ];
  }, [currentBuilding, selectedFloor, uploadedFloorImage]);

  // Default walls derived from blueprint rooms when no custom walls exist yet
  const defaultBlueprintWalls = useMemo(() => {
    if (uploadedFloorImage) return [];
    return generateDefaultWallsFromRooms(currentFloorRooms);
  }, [currentFloorRooms, uploadedFloorImage]);

  const hasCustomWalls = Array.isArray(currentBuilding?.floorWalls?.[selectedFloor]);

  // Active walls on this floor (with live endpoint drag override)
  const currentWalls: FloorWall[] = useMemo(() => {
    const baseWalls = hasCustomWalls
      ? currentBuilding!.floorWalls![selectedFloor]
      : defaultBlueprintWalls;

    if (!draggingEndpoint) return baseWalls;
    return baseWalls.map(w => {
      if (w.id !== draggingEndpoint.wallId) return w;
      return draggingEndpoint.endpoint === 'start'
        ? { ...w, x1: draggingEndpoint.x, y1: draggingEndpoint.y }
        : { ...w, x2: draggingEndpoint.x, y2: draggingEndpoint.y };
    });
  }, [hasCustomWalls, currentBuilding, selectedFloor, defaultBlueprintWalls, draggingEndpoint]);

  const selectedWall = useMemo(
    () => (selectedWallId ? currentWalls.find(w => w.id === selectedWallId) || null : null),
    [selectedWallId, currentWalls]
  );

  // Materialize default walls into building state before editing/adding/deleting
  const ensureEditableWalls = useCallback((): FloorWall[] => {
    if (hasCustomWalls) {
      return currentBuilding!.floorWalls![selectedFloor];
    }
    setFloorWalls(selectedBuildingId, selectedFloor, defaultBlueprintWalls);
    return defaultBlueprintWalls;
  }, [hasCustomWalls, currentBuilding, selectedBuildingId, selectedFloor, defaultBlueprintWalls, setFloorWalls]);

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

  // Live APs including active dragged AP position for real-time RF heatmap physics
  const liveAPs = useMemo(() => {
    if (!dragState) return currentAPs;
    return currentAPs.map(ap =>
      ap.id === dragState.apId ? { ...ap, x: dragState.x, y: dragState.y } : ap
    );
  }, [currentAPs, dragState]);

  // Overall metrics for this floor
  const totalClients = currentAPs.reduce((sum, ap) => sum + ap.clientsCount, 0);
  const activeAPs = currentAPs.filter(ap => ap.status === 'up').length;

  // Reset selected wall when changing building/floor
  useEffect(() => {
    setSelectedWallId(null);
  }, [selectedBuildingId, selectedFloor]);

  // Render real-time ray-casted RF Heatmap Canvas whenever APs, walls, scale, or theme change
  useEffect(() => {
    const canvas = heatmapCanvasRef.current;
    if (!canvas) return;
    if (!showHeatmap) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const previewWalls = drawingWall
      ? [
          ...currentWalls,
          {
            id: '__preview__',
            x1: drawingWall.x1,
            y1: drawingWall.y1,
            x2: drawingWall.x2,
            y2: drawingWall.y2,
            material: activeMaterial,
          },
        ]
      : currentWalls;

    const rafId = window.requestAnimationFrame(() => {
      renderRfHeatmapCanvas(
        canvas,
        liveAPs,
        previewWalls,
        floorWidthMeters,
        isDarkMode,
        Boolean(dragState || drawingWall || draggingEndpoint)
      );
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [
    showHeatmap,
    liveAPs,
    currentWalls,
    drawingWall,
    activeMaterial,
    floorWidthMeters,
    isDarkMode,
    dragState,
    draggingEndpoint,
  ]);

  const handleZoom = (delta: number) => {
    setZoomLevel(prev => Math.min(2.0, Math.max(0.7, Math.round((prev + delta) * 10) / 10)));
  };

  const resetZoom = () => setZoomLevel(1);

  const getSignalColor = (dbm: number) => {
    if (dbm >= -50) return '#10b981';
    if (dbm >= -65) return '#84cc16';
    if (dbm >= -75) return '#f59e0b';
    return '#ef4444';
  };

  // Detect room containing (x, y) percentage coordinates (works for both Blueprint AND AI-scanned Floor Plans!)
  const findRoomAtPosition = useCallback(
    (x: number, y: number) => {
      return (
        currentFloorRooms.find(
          room => x >= room.x && x <= room.x + room.width && y >= room.y && y <= room.y + room.height
        ) || null
      );
    },
    [currentFloorRooms]
  );

  // Convert client pointer position to clamped floor-plan percentage coordinates with optional endpoint snap
  const getSnappedFloorCoords = useCallback(
    (clientX: number, clientY: number, snapToWalls = false, orthoOrigin?: { x: number; y: number } | null) => {
      if (!svgRef.current) return null;
      const rect = svgRef.current.getBoundingClientRect();
      let x = ((clientX - rect.left) / rect.width) * 100;
      let y = ((clientY - rect.top) / rect.height) * 100;

      x = Math.min(96, Math.max(4, x));
      y = Math.min(93.5, Math.max(6.5, y));

      // Gentle horizontal/vertical orthogonal snap within 4 degrees when drawing a wall
      if (orthoOrigin) {
        const dx = x - orthoOrigin.x;
        const dy = (y - orthoOrigin.y) * FLOOR_ASPECT_RATIO;
        const angle = Math.abs(Math.atan2(dy, dx) * (180 / Math.PI));
        if (angle < 5 || angle > 175) {
          y = orthoOrigin.y;
        } else if (Math.abs(angle - 90) < 5) {
          x = orthoOrigin.x;
        }
      }

      // Snap to nearby existing wall endpoints (within 1.8%)
      if (snapToWalls) {
        let bestDist = 1.8;
        let snapX = x;
        let snapY = y;
        for (const w of currentWalls) {
          const d1 = Math.hypot(x - w.x1, y - w.y1);
          if (d1 < bestDist) {
            bestDist = d1;
            snapX = w.x1;
            snapY = w.y1;
          }
          const d2 = Math.hypot(x - w.x2, y - w.y2);
          if (d2 < bestDist) {
            bestDist = d2;
            snapX = w.x2;
            snapY = w.y2;
          }
        }
        x = snapX;
        y = snapY;
      }

      return {
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
      };
    },
    [currentWalls]
  );

  // Start dragging an AP marker (in 'ap' mode)
  const handleApPointerDown = (e: React.PointerEvent<SVGGElement>, ap: AccessPoint) => {
    if (toolMode !== 'ap') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!isDragEnabled || !canManageNetwork || !svgRef.current) return;

    e.stopPropagation();
    const rect = svgRef.current.getBoundingClientRect();
    const pointerX = ((e.clientX - rect.left) / rect.width) * 100;
    const pointerY = ((e.clientY - rect.top) / rect.height) * 100;

    dragMetaRef.current = {
      apId: ap.id,
      apName: ap.name,
      startClientX: e.clientX,
      startClientY: e.clientY,
      offsetX: ap.x - pointerX,
      offsetY: ap.y - pointerY,
      x: ap.x,
      y: ap.y,
      hasMoved: false,
    };
  };

  // Start drawing a wall on SVG pointerDown (in 'draw-wall' mode)
  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    if (toolMode === 'edit-wall') {
      setSelectedWallId(null);
      return;
    }

    if (toolMode !== 'draw-wall') return;
    if (!canManageNetwork) {
      requireNetworkAdmin(language === 'th' ? 'วาดกำแพง' : 'draw walls');
      return;
    }

    const pt = getSnappedFloorCoords(e.clientX, e.clientY, true, null);
    if (!pt) return;

    const initial = { x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
    drawingWallRef.current = initial;
    setDrawingWall(initial);
  };

  // Start dragging a selected wall's endpoint handle (in 'edit-wall' mode)
  const handleWallEndpointPointerDown = (
    e: React.PointerEvent<SVGCircleElement>,
    wall: FloorWall,
    endpoint: 'start' | 'end'
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    if (!canManageNetwork) {
      requireNetworkAdmin(language === 'th' ? 'ปรับแนวกำแพง' : 'edit wall');
      return;
    }
    ensureEditableWalls();
    const initial = {
      wallId: wall.id,
      endpoint,
      x: endpoint === 'start' ? wall.x1 : wall.x2,
      y: endpoint === 'start' ? wall.y1 : wall.y2,
    };
    draggingEndpointRef.current = initial;
    setDraggingEndpoint(initial);
  };

  // Live RF Signal Probe on hover in 'ap' mode
  const handleSvgPointerMoveHover = (e: React.PointerEvent<SVGSVGElement>) => {
    if (toolMode !== 'ap' || dragState || !svgRef.current) {
      if (probeReading) setProbeReading(null);
      return;
    }
    const rect = svgRef.current.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;

    if (xPct < 4 || xPct > 96 || yPct < 6.5 || yPct > 93.5) {
      setProbeReading(null);
      return;
    }

    const reading = calculatePointSignal(xPct, yPct, liveAPs, currentWalls, floorWidthMeters);
    const room = findRoomAtPosition(xPct, yPct);
    setProbeReading({
      ...reading,
      x: Math.round(xPct * 10) / 10,
      y: Math.round(yPct * 10) / 10,
      roomName: room?.name,
    });
  };

  // Global pointermove / pointerup listeners for AP dragging, Wall drawing, and Wall endpoint resizing
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      // 1. Dragging AP
      const meta = dragMetaRef.current;
      if (meta && svgRef.current) {
        const dx = e.clientX - meta.startClientX;
        const dy = e.clientY - meta.startClientY;
        if (!meta.hasMoved && Math.hypot(dx, dy) < 5) {
          return;
        }
        const rect = svgRef.current.getBoundingClientRect();
        const rawX = ((e.clientX - rect.left) / rect.width) * 100 + meta.offsetX;
        const rawY = ((e.clientY - rect.top) / rect.height) * 100 + meta.offsetY;
        const clampedX = Math.round(Math.min(94, Math.max(6, rawX)) * 10) / 10;
        const clampedY = Math.round(Math.min(91, Math.max(9, rawY)) * 10) / 10;

        meta.hasMoved = true;
        meta.x = clampedX;
        meta.y = clampedY;

        setHoveredAp(null);
        setProbeReading(null);
        setDragState({
          apId: meta.apId,
          apName: meta.apName,
          x: clampedX,
          y: clampedY,
          hasMoved: true,
        });
        return;
      }

      // 2. Drawing new wall
      const wallDraft = drawingWallRef.current;
      if (wallDraft) {
        const pt = getSnappedFloorCoords(e.clientX, e.clientY, true, { x: wallDraft.x1, y: wallDraft.y1 });
        if (!pt) return;
        const next = { ...wallDraft, x2: pt.x, y2: pt.y };
        drawingWallRef.current = next;
        setDrawingWall(next);
        return;
      }

      // 3. Resizing wall endpoint
      const ep = draggingEndpointRef.current;
      if (ep) {
        const targetWall = currentWalls.find(w => w.id === ep.wallId);
        const anchor = targetWall
          ? ep.endpoint === 'start'
            ? { x: targetWall.x2, y: targetWall.y2 }
            : { x: targetWall.x1, y: targetWall.y1 }
          : null;
        const pt = getSnappedFloorCoords(e.clientX, e.clientY, true, anchor);
        if (!pt) return;
        const nextEp = { ...ep, x: pt.x, y: pt.y };
        draggingEndpointRef.current = nextEp;
        setDraggingEndpoint(nextEp);
      }
    };

    const handlePointerUp = () => {
      // 1. Finish AP drag
      const meta = dragMetaRef.current;
      if (meta) {
        dragMetaRef.current = null;
        if (meta.hasMoved) {
          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 60);
          const matchedRoom = findRoomAtPosition(meta.x, meta.y);
          updateApPosition(meta.apId, meta.x, meta.y, matchedRoom?.name);
        }
        setDragState(null);
        return;
      }

      // 2. Finish drawing wall
      const wallDraft = drawingWallRef.current;
      if (wallDraft) {
        drawingWallRef.current = null;
        setDrawingWall(null);
        const len = Math.hypot(wallDraft.x2 - wallDraft.x1, wallDraft.y2 - wallDraft.y1);
        if (len >= 1.8) {
          if (!hasCustomWalls) {
            setFloorWalls(selectedBuildingId, selectedFloor, [
              ...defaultBlueprintWalls,
              {
                id: 'wl-' + Date.now().toString(36),
                x1: wallDraft.x1,
                y1: wallDraft.y1,
                x2: wallDraft.x2,
                y2: wallDraft.y2,
                material: activeMaterial,
              },
            ]);
          } else {
            addFloorWall(selectedBuildingId, selectedFloor, {
              x1: wallDraft.x1,
              y1: wallDraft.y1,
              x2: wallDraft.x2,
              y2: wallDraft.y2,
              material: activeMaterial,
            });
          }
        }
        return;
      }

      // 3. Finish resizing wall endpoint
      const ep = draggingEndpointRef.current;
      if (ep) {
        draggingEndpointRef.current = null;
        setDraggingEndpoint(null);
        updateFloorWall(
          selectedBuildingId,
          selectedFloor,
          ep.wallId,
          ep.endpoint === 'start' ? { x1: ep.x, y1: ep.y } : { x2: ep.x, y2: ep.y }
        );
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [
    findRoomAtPosition,
    updateApPosition,
    getSnappedFloorCoords,
    hasCustomWalls,
    defaultBlueprintWalls,
    selectedBuildingId,
    selectedFloor,
    activeMaterial,
    setFloorWalls,
    addFloorWall,
    updateFloorWall,
    currentWalls,
  ]);

  const draggedTargetRoom = useMemo(() => {
    if (!dragState) return null;
    return findRoomAtPosition(dragState.x, dragState.y);
  }, [dragState, findRoomAtPosition]);

  // Helper to compute wall length in real meters
  const getWallLengthMeters = useCallback(
    (x1: number, y1: number, x2: number, y2: number) => {
      const dxM = ((x2 - x1) / 100) * floorWidthMeters;
      const dyM = ((y2 - y1) / 100) * (floorWidthMeters * FLOOR_ASPECT_RATIO);
      return Math.round(Math.hypot(dxM, dyM) * 10) / 10;
    },
    [floorWidthMeters]
  );

  return (
    <div className="space-y-4 pb-12">
      {/* Top Header: Building/Floor Selectors + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="lg:hidden">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-zinc-100 tracking-tight">
            {language === 'th' ? 'แปลนอาคารและ Wi-Fi Heat Map' : 'Wi-Fi Heat Map & Floor Plan'}
          </h2>
        </div>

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
          >
            {canManageNetwork ? <Plus className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />}
            <span>{language === 'th' ? 'เพิ่มแปลน' : 'Add Plan'}</span>
          </button>

          {/* Manage / Edit Plan */}
          <button
            onClick={() => {
              if (!canManageNetwork) {
                requireNetworkAdmin(language === 'th' ? 'จัดการและแก้ไขแปลน' : 'manage floor plans');
                return;
              }
              setIsManagePlanOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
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
          >
            <Radio className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
            <span>{language === 'th' ? '+ ติดตั้ง AP' : '+ Add AP'}</span>
          </button>
        </div>
      </div>

      {/* Main Control Toolbar: Tool Mode, Layers, Scale, Band, Stats & Zoom */}
      <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Mode Switcher + Layer Toggles */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {/* Segmented Tool Mode Switcher */}
            <div className="flex items-center rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/80 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setToolMode('ap');
                  setSelectedWallId(null);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  toolMode === 'ap'
                    ? 'bg-[#18181B] text-white dark:bg-zinc-100 dark:text-[#18181B]'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100'
                }`}
              >
                <Move className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'th' ? 'ย้าย / ดู AP' : 'Move AP'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!canManageNetwork) {
                    requireNetworkAdmin(language === 'th' ? 'วาดกำแพง' : 'draw walls');
                    return;
                  }
                  setToolMode('draw-wall');
                  setSelectedWallId(null);
                  setShowWalls(true);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  toolMode === 'draw-wall'
                    ? 'bg-[#18181B] text-white dark:bg-zinc-100 dark:text-[#18181B]'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100'
                }`}
              >
                <PenLine className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'th' ? 'วาดกำแพง' : 'Draw Wall'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!canManageNetwork) {
                    requireNetworkAdmin(language === 'th' ? 'แก้ไขกำแพง' : 'edit walls');
                    return;
                  }
                  setToolMode('edit-wall');
                  setShowWalls(true);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  toolMode === 'edit-wall'
                    ? 'bg-[#18181B] text-white dark:bg-zinc-100 dark:text-[#18181B]'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100'
                }`}
              >
                <MousePointer2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>
                  {language === 'th' ? `แก้กำแพง (${currentWalls.length})` : `Edit Walls (${currentWalls.length})`}
                </span>
              </button>
            </div>

            {/* Layer Checkboxes */}
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-zinc-700 dark:text-zinc-300 select-none">
              <input
                type="checkbox"
                checked={showHeatmap}
                onChange={e => setShowHeatmap(e.target.checked)}
                className="w-4 h-4 accent-[#84CC16] rounded border-zinc-300 dark:border-zinc-700"
              />
              <span>{language === 'th' ? 'Heat Map' : 'Heat Map'}</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-zinc-700 dark:text-zinc-300 select-none">
              <input
                type="checkbox"
                checked={showWalls}
                onChange={e => setShowWalls(e.target.checked)}
                className="w-4 h-4 accent-[#84CC16] rounded border-zinc-300 dark:border-zinc-700"
              />
              <span>{language === 'th' ? 'แนวกำแพง' : 'Walls'}</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-zinc-700 dark:text-zinc-300 select-none">
              <input
                type="checkbox"
                checked={showRoomZones}
                onChange={e => setShowRoomZones(e.target.checked)}
                className="w-4 h-4 accent-[#84CC16] rounded border-zinc-300 dark:border-zinc-700"
              />
              <span>{language === 'th' ? 'ชื่อห้อง' : 'Rooms'}</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-zinc-700 dark:text-zinc-300 select-none">
              <input
                type="checkbox"
                checked={showLabels}
                onChange={e => setShowLabels(e.target.checked)}
                className="w-4 h-4 accent-[#84CC16] rounded border-zinc-300 dark:border-zinc-700"
              />
              <span>{language === 'th' ? 'ชื่อ AP' : 'AP Labels'}</span>
            </label>

            {/* Lock AP drag toggle when in 'ap' mode */}
            {toolMode === 'ap' && (
              <button
                type="button"
                onClick={() => setIsDragEnabled(prev => !prev)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                  isDragEnabled
                    ? 'bg-[#ECFCCB] dark:bg-[#84CC16]/15 border-[#84CC16]/40 text-[#3F6212] dark:text-[#A3E635]'
                    : 'bg-[#F6F7F9] dark:bg-zinc-800 border-[#E4E4E7] dark:border-zinc-700 text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {isDragEnabled ? <Move className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{isDragEnabled ? (language === 'th' ? 'ปลดล็อก AP' : 'Unlocked') : (language === 'th' ? 'ล็อก AP' : 'Locked')}</span>
              </button>
            )}
          </div>

          {/* Right: Floor Scale (Meters), Band Filter, Stats & Zoom */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {/* Real-World Scale Control */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800">
              <Ruler className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                {language === 'th' ? 'กว้าง:' : 'Width:'}
              </span>
              <input
                type="number"
                min={6}
                max={150}
                step={2}
                value={floorWidthMeters}
                onChange={e => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val) && val >= 6 && val <= 150) {
                    setFloorScale(selectedBuildingId, selectedFloor, val);
                  }
                }}
                className="w-12 bg-transparent text-center font-mono font-bold text-[#18181B] dark:text-zinc-100 focus:outline-none tabular-nums"
              />
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                {language === 'th' ? 'ม.' : 'm'}
              </span>
            </div>

            {/* Frequency Band Filter */}
            <select
              value={frequencyFilter}
              onChange={e => setFrequencyFilter(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-100 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#84CC16]/30 focus:border-[#84CC16]"
            >
              <option value="all">{language === 'th' ? 'ทุกคลื่น (2.4 & 5 GHz)' : 'All Bands (2.4 & 5 GHz)'}</option>
              <option value="5GHz">{language === 'th' ? 'เฉพาะ 5 GHz (ทะลุกำแพงน้อยกว่า)' : '5 GHz Only'}</option>
              <option value="2.4GHz">{language === 'th' ? 'เฉพาะ 2.4 GHz (ทะลุกำแพงดีกว่า)' : '2.4 GHz Only'}</option>
            </select>

            {/* Floor AP & Client Pills */}
            <div className="hidden xl:flex items-center gap-2 tabular-nums">
              <span className="flex items-center gap-1.5 font-semibold text-[#18181B] dark:text-zinc-200 px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700">
                <Radio className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
                {activeAPs}/{currentAPs.length}
              </span>
              <span className="flex items-center gap-1.5 font-semibold text-[#3F6212] dark:text-[#A3E635] px-2.5 py-1 rounded-full bg-[#ECFCCB] dark:bg-[#84CC16]/15">
                <Users className="w-3.5 h-3.5" strokeWidth={1.75} />
                {totalClients}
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
              <span className="px-1.5 font-mono text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 min-w-[40px] text-center tabular-nums">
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
                className="p-1.5 rounded-lg text-zinc-600 hover:text-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-white dark:hover:bg-zinc-700 ml-0.5 border-l border-[#E4E4E7] dark:border-zinc-700 transition-colors cursor-pointer"
                title="Reset Zoom"
              >
                <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>

        {/* Sub-Toolbar: Wall Material Palette (shown when drawing or editing walls) */}
        {(toolMode === 'draw-wall' || toolMode === 'edit-wall') && (
          <div className="pt-3 border-t border-[#E4E4E7] dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mr-1 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5" strokeWidth={1.75} />
                {toolMode === 'draw-wall'
                  ? language === 'th'
                    ? 'เลือกวัสดุกำแพงที่จะวาด:'
                    : 'Wall Material:'
                  : selectedWall
                  ? language === 'th'
                    ? 'เปลี่ยนวัสดุเส้นที่เลือก:'
                    : 'Selected Wall Material:'
                  : language === 'th'
                  ? 'คลิกที่เส้นกำแพงบนแปลนเพื่อเลือกแก้ไข หรือลากจุดปลาย:'
                  : 'Click any wall on the plan to edit or drag its endpoints:'}
              </span>

              {(toolMode === 'draw-wall' || selectedWall) &&
                WALL_MATERIAL_LIST.map(mat => {
                  const isActive =
                    toolMode === 'draw-wall'
                      ? activeMaterial === mat.id
                      : selectedWall?.material === mat.id;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => {
                        if (toolMode === 'draw-wall') {
                          setActiveMaterial(mat.id);
                        } else if (selectedWall) {
                          ensureEditableWalls();
                          updateFloorWall(selectedBuildingId, selectedFloor, selectedWall.id, {
                            material: mat.id,
                          });
                        }
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#18181B] text-white border-[#18181B] dark:bg-zinc-100 dark:text-[#18181B] dark:border-zinc-100'
                          : 'bg-[#F6F7F9] dark:bg-zinc-800 border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                      }`}
                      title={language === 'th' ? mat.penetrationTh : mat.penetrationEn}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: isDarkMode ? mat.darkColor : mat.color }}
                      />
                      <span>{language === 'th' ? mat.labelTh : mat.labelEn}</span>
                      <span className="font-mono text-[10px] opacity-75">-{mat.loss5Ghz}dB</span>
                    </button>
                  );
                })}
            </div>

            {/* Wall Edit Quick Actions */}
            <div className="flex items-center gap-2">
              {selectedWall && toolMode === 'edit-wall' && (
                <button
                  type="button"
                  onClick={() => {
                    ensureEditableWalls();
                    deleteFloorWall(selectedBuildingId, selectedFloor, selectedWall.id);
                    setSelectedWallId(null);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{language === 'th' ? 'ลบเส้นนี้' : 'Delete Wall'}</span>
                </button>
              )}

              {currentWalls.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFloorWalls(selectedBuildingId, selectedFloor, []);
                    setSelectedWallId(null);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400 text-zinc-600 dark:text-zinc-400 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                  <span>{language === 'th' ? 'ล้างกำแพงทั้งหมด' : 'Clear All'}</span>
                </button>
              )}

              {!uploadedFloorImage && hasCustomWalls && (
                <button
                  type="button"
                  onClick={() => {
                    setFloorWalls(selectedBuildingId, selectedFloor, defaultBlueprintWalls);
                    setSelectedWallId(null);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                  <span>{language === 'th' ? 'คืนค่ากำแพงเริ่มต้น' : 'Reset Default'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Interactive Floor Canvas with Real RF Wall-Attenuation Physics */}
      <div className="relative rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-950 overflow-hidden min-h-[500px] sm:min-h-[580px] flex items-center justify-center p-4 transition-colors">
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
          className={`relative w-full max-w-4xl aspect-[16/10] transition-transform duration-200 select-none ${
            dragState ? 'cursor-grabbing' : toolMode === 'draw-wall' ? 'cursor-crosshair' : ''
          }`}
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {/* Layer 1 (Bottom): Floor Base (Uploaded Image or Architectural Blueprint Grid) */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1000 620">
            <defs>
              <pattern id="archGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke={isDarkMode ? '#27272a' : '#e4e4e7'}
                  strokeWidth="0.75"
                  strokeOpacity={isDarkMode ? 0.8 : 0.9}
                />
              </pattern>
            </defs>

            {uploadedFloorImage ? (
              <>
                <rect
                  x="40"
                  y="40"
                  width="920"
                  height="540"
                  rx="14"
                  fill={isDarkMode ? '#18181b' : '#ffffff'}
                  stroke={isDarkMode ? '#3f3f46' : '#d4d4d8'}
                  strokeWidth="2"
                />
                <image
                  href={uploadedFloorImage}
                  x="48"
                  y="48"
                  width="904"
                  height="524"
                  preserveAspectRatio="xMidYMid meet"
                />
              </>
            ) : (
              <>
                <rect
                  x="40"
                  y="40"
                  width="920"
                  height="540"
                  rx="14"
                  fill={isDarkMode ? '#18181b' : '#ffffff'}
                  stroke={isDarkMode ? '#3f3f46' : '#d4d4d8'}
                  strokeWidth="2"
                />
                <rect x="40" y="40" width="920" height="540" rx="14" fill="url(#archGrid)" />

                {/* Blueprint room base fills */}
                {currentFloorRooms.map(room => {
                  const rx = (room.x / 100) * 1000;
                  const ry = (room.y / 100) * 620;
                  const rw = (room.width / 100) * 1000;
                  const rh = (room.height / 100) * 620;
                  const isCorridor =
                    room.name.toLowerCase().includes('corridor') ||
                    room.name.toLowerCase().includes('lobby') ||
                    room.name.includes('โถง');

                  return (
                    <rect
                      key={`base-rm-${room.id}`}
                      x={rx}
                      y={ry}
                      width={rw}
                      height={rh}
                      rx="8"
                      fill={isDarkMode ? (isCorridor ? '#18181b' : '#27272a') : isCorridor ? '#f4f4f5' : '#f6f7f9'}
                      fillOpacity={isDarkMode ? (isCorridor ? 0.6 : 0.55) : isCorridor ? 0.65 : 0.85}
                      stroke={isDarkMode ? '#3f3f46' : '#d4d4d8'}
                      strokeWidth="1"
                      strokeDasharray={isCorridor ? '6 4' : undefined}
                    />
                  );
                })}
              </>
            )}
          </svg>

          {/* Layer 2 (Middle): Real-Time Ray-Casted RF Propagation & Wall-Attenuation Canvas */}
          <canvas
            ref={heatmapCanvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
            style={{
              filter: 'blur(1.5px)',
              opacity: showHeatmap ? 1 : 0,
              transition: 'opacity 200ms ease',
            }}
          />

          {/* Layer 3 (Top): Interactive SVG Overlay — Rooms, Walls, Crosshairs & AP Markers */}
          <svg
            ref={svgRef}
            className="relative z-10 w-full h-full"
            viewBox="0 0 1000 620"
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handleSvgPointerMoveHover}
            onPointerLeave={() => setProbeReading(null)}
          >
            {/* Room Zones & Labels Overlay (works for Blueprint AND AI-scanned Floor Plans) */}
            {showRoomZones &&
              currentFloorRooms.map(room => {
                const rx = (room.x / 100) * 1000;
                const ry = (room.y / 100) * 620;
                const rw = (room.width / 100) * 1000;
                const rh = (room.height / 100) * 620;
                const isCorridor =
                  room.name.toLowerCase().includes('corridor') ||
                  room.name.toLowerCase().includes('lobby') ||
                  room.name.includes('โถง');
                const isDropTarget = draggedTargetRoom?.id === room.id;

                return (
                  <g key={`room-overlay-${room.id}`} className="pointer-events-none">
                    {(uploadedFloorImage || isDropTarget) && (
                      <rect
                        x={rx}
                        y={ry}
                        width={rw}
                        height={rh}
                        rx="8"
                        fill={isDropTarget ? '#84cc16' : 'transparent'}
                        fillOpacity={isDropTarget ? 0.22 : 0}
                        stroke={isDropTarget ? '#84cc16' : isDarkMode ? '#a1a1aa' : '#52525b'}
                        strokeWidth={isDropTarget ? '2.5' : '1'}
                        strokeDasharray={isDropTarget ? undefined : '4 4'}
                        strokeOpacity={isDropTarget ? 1 : 0.45}
                      />
                    )}
                    {/* Crisp label pill on uploaded images or clean text on blueprints */}
                    {uploadedFloorImage ? (
                      <g transform={`translate(${rx + rw / 2}, ${ry + 16})`}>
                        <rect
                          x={-Math.min(rw * 0.46, Math.max(40, room.name.length * 3.6 + 10))}
                          y="-10"
                          width={Math.min(rw * 0.92, Math.max(80, room.name.length * 7.2 + 20))}
                          height="19"
                          rx="6"
                          fill={isDarkMode ? '#18181b' : '#ffffff'}
                          fillOpacity="0.86"
                          stroke={isDropTarget ? '#84cc16' : isDarkMode ? '#3f3f46' : '#e4e4e7'}
                          strokeWidth="1"
                        />
                        <text
                          x="0"
                          y="3"
                          textAnchor="middle"
                          fill={isDarkMode ? '#fafafa' : '#18181b'}
                          fontSize="10"
                          fontWeight="600"
                          fontFamily="Plus Jakarta Sans, Noto Sans Thai, sans-serif"
                        >
                          {room.name}
                        </text>
                      </g>
                    ) : (
                      <>
                        <text
                          x={rx + 15}
                          y={ry + 25}
                          fill={isDarkMode ? '#f4f4f5' : '#18181b'}
                          fontSize="12"
                          fontWeight="600"
                          fontFamily={isCorridor ? 'JetBrains Mono, monospace' : 'Plus Jakarta Sans, Noto Sans Thai, sans-serif'}
                          letterSpacing={isCorridor ? '1.5' : undefined}
                        >
                          {room.name}
                        </text>
                        {!isCorridor && (room.capacity || room.vlan) && (
                          <text
                            x={rx + 15}
                            y={ry + 43}
                            fill={isDarkMode ? '#d4d4d8' : '#52525b'}
                            fontSize="10"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {room.capacity ? `Cap: ${room.capacity} Seats • ` : ''}
                            {room.vlan ? `VLAN ${room.vlan}` : ''}
                          </text>
                        )}
                      </>
                    )}
                  </g>
                );
              })}

            {/* Vector Walls Layer (with material color coding & edit interaction) */}
            {showWalls &&
              currentWalls.map(wall => {
                const spec = WALL_MATERIALS[wall.material] || WALL_MATERIALS.drywall;
                const x1 = (wall.x1 / 100) * 1000;
                const y1 = (wall.y1 / 100) * 620;
                const x2 = (wall.x2 / 100) * 1000;
                const y2 = (wall.y2 / 100) * 620;
                const isSelected = selectedWallId === wall.id && toolMode === 'edit-wall';
                const strokeColor = isDarkMode ? spec.darkColor : spec.color;

                return (
                  <g key={wall.id}>
                    {/* Selection highlight glow */}
                    {isSelected && (
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#84cc16"
                        strokeWidth={spec.strokeWidth + 7}
                        strokeLinecap="round"
                        strokeOpacity="0.45"
                        className="pointer-events-none"
                      />
                    )}

                    {/* Visible wall line */}
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={strokeColor}
                      strokeWidth={spec.strokeWidth}
                      strokeDasharray={spec.dashArray}
                      strokeLinecap="round"
                      className="pointer-events-none"
                    />

                    {/* Wide invisible hit target for easy selection in edit-wall mode */}
                    {toolMode === 'edit-wall' && (
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="transparent"
                        strokeWidth="16"
                        strokeLinecap="round"
                        className="cursor-pointer"
                        onPointerDown={e => {
                          e.stopPropagation();
                          setSelectedWallId(wall.id);
                        }}
                      />
                    )}

                    {/* Draggable Endpoint Handles when selected in edit-wall mode */}
                    {isSelected && (
                      <>
                        <circle
                          cx={x1}
                          cy={y1}
                          r="7"
                          fill="#84cc16"
                          stroke="#18181b"
                          strokeWidth="2"
                          className="cursor-move touch-none"
                          onPointerDown={e => handleWallEndpointPointerDown(e, wall, 'start')}
                        />
                        <circle
                          cx={x2}
                          cy={y2}
                          r="7"
                          fill="#84cc16"
                          stroke="#18181b"
                          strokeWidth="2"
                          className="cursor-move touch-none"
                          onPointerDown={e => handleWallEndpointPointerDown(e, wall, 'end')}
                        />
                      </>
                    )}
                  </g>
                );
              })}

            {/* Live Preview Wall Line while drawing */}
            {drawingWall && (
              <g className="pointer-events-none">
                <line
                  x1={(drawingWall.x1 / 100) * 1000}
                  y1={(drawingWall.y1 / 100) * 620}
                  x2={(drawingWall.x2 / 100) * 1000}
                  y2={(drawingWall.y2 / 100) * 620}
                  stroke={isDarkMode ? WALL_MATERIALS[activeMaterial].darkColor : WALL_MATERIALS[activeMaterial].color}
                  strokeWidth={WALL_MATERIALS[activeMaterial].strokeWidth}
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                />
                <circle cx={(drawingWall.x1 / 100) * 1000} cy={(drawingWall.y1 / 100) * 620} r="5" fill="#84cc16" />
                <circle cx={(drawingWall.x2 / 100) * 1000} cy={(drawingWall.y2 / 100) * 620} r="5" fill="#84cc16" />
                {/* Wall Length Label */}
                <g
                  transform={`translate(${((drawingWall.x1 + drawingWall.x2) / 200) * 1000}, ${
                    ((drawingWall.y1 + drawingWall.y2) / 200) * 620 - 14
                  })`}
                >
                  <rect x="-42" y="-12" width="84" height="20" rx="6" fill="#18181b" stroke="#84cc16" strokeWidth="1" />
                  <text
                    x="0"
                    y="2"
                    textAnchor="middle"
                    fill="#a3e635"
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {getWallLengthMeters(drawingWall.x1, drawingWall.y1, drawingWall.x2, drawingWall.y2)} m
                  </text>
                </g>
              </g>
            )}

            {/* Precision Alignment Crosshair Guides while dragging an AP */}
            {dragState && (
              <g className="pointer-events-none">
                <line
                  x1={(dragState.x / 100) * 1000}
                  y1={40}
                  x2={(dragState.x / 100) * 1000}
                  y2={580}
                  stroke="#84cc16"
                  strokeWidth="1.25"
                  strokeDasharray="5 4"
                  strokeOpacity="0.8"
                />
                <line
                  x1={40}
                  y1={(dragState.y / 100) * 620}
                  x2={960}
                  y2={(dragState.y / 100) * 620}
                  stroke="#84cc16"
                  strokeWidth="1.25"
                  strokeDasharray="5 4"
                  strokeOpacity="0.8"
                />
              </g>
            )}

            {/* Access Point SVG Markers */}
            {liveAPs.map(ap => {
              const isDraggingThis = dragState?.apId === ap.id;
              const cx = (ap.x / 100) * 1000;
              const cy = (ap.y / 100) * 620;
              const isHovered = hoveredAp?.id === ap.id;
              const isInteractiveAp = toolMode === 'ap';

              return (
                <g
                  key={ap.id}
                  className={`group touch-none ${
                    !isInteractiveAp
                      ? 'pointer-events-none opacity-80'
                      : isDraggingThis
                      ? 'cursor-grabbing'
                      : isDragEnabled && canManageNetwork
                      ? 'cursor-grab'
                      : 'cursor-pointer'
                  }`}
                  onPointerDown={e => handleApPointerDown(e, ap)}
                  onClick={e => {
                    e.stopPropagation();
                    if (toolMode !== 'ap' || suppressClickRef.current) return;
                    setActiveApModalId(ap.id);
                  }}
                  onMouseEnter={() => {
                    if (toolMode === 'ap' && !dragState) setHoveredAp(ap);
                  }}
                  onMouseLeave={() => setHoveredAp(null)}
                >
                  {/* Outer halo ring */}
                  {(ap.status === 'up' || isDraggingThis) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isDraggingThis ? 25 : isHovered ? 22 : 18}
                      fill={isDraggingThis ? '#84cc16' : 'none'}
                      fillOpacity={isDraggingThis ? 0.16 : 0}
                      stroke="#84cc16"
                      strokeWidth={isDraggingThis ? '2.25' : '1.75'}
                      strokeDasharray={isDraggingThis ? undefined : '4 3'}
                    />
                  )}

                  {/* AP Marker Circle */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isDraggingThis ? '14' : '12'}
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
                        x="-78"
                        y="0"
                        width="156"
                        height="22"
                        rx="8"
                        fill="#18181b"
                        stroke={isDraggingThis ? '#84cc16' : '#3f3f46'}
                        strokeWidth={isDraggingThis ? '1.5' : '1'}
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
                        {ap.name.replace('AP-Building-', '')} • {ap.txPowerDbm ?? 20}dBm
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Live Drag Coordinate & Room Pill */}
          {dragState && (
            <div
              className="absolute z-30 pointer-events-none px-3 py-1.5 rounded-xl bg-[#18181B]/95 border border-[#84CC16] shadow-lg text-xs text-white whitespace-nowrap"
              style={{
                left: `${dragState.x}%`,
                top: `${Math.max(12, dragState.y - 7)}%`,
                transform: 'translate(-50%, -100%)',
              }}
            >
              <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                <span className="font-semibold text-[#A3E635]">{dragState.apName}</span>
                <span className="text-zinc-400">•</span>
                <span>
                  X: {Math.round(dragState.x)}% Y: {Math.round(dragState.y)}%
                </span>
              </div>
              {draggedTargetRoom && (
                <div className="text-[10px] text-zinc-300 mt-0.5 text-center">{draggedTargetRoom.name}</div>
              )}
            </div>
          )}

          {/* Floating AP Hover Tooltip */}
          {hoveredAp && !dragState && toolMode === 'ap' && (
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
                  <span className="text-zinc-400 block text-[10px] uppercase">TX / Band</span>
                  <span className="font-semibold font-mono text-[#A3E635]">
                    {hoveredAp.txPowerDbm ?? 20} dBm • {hoveredAp.frequency}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-400 block text-[10px] uppercase">Clients / Ch</span>
                  <span className="font-semibold font-mono text-zinc-100">
                    {hoveredAp.clientsCount} / Ch {hoveredAp.channel}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Signal Strength & Wall Material Legend (Bottom Left Overlay) */}
        <div className="absolute bottom-3 left-3 z-20 p-3 rounded-xl bg-white/95 dark:bg-zinc-900/95 border border-[#E4E4E7] dark:border-zinc-800 text-xs max-w-[270px] sm:max-w-xs transition-colors">
          <span className="text-[11px] font-semibold text-[#18181B] dark:text-zinc-200 block mb-1.5">
            {language === 'th' ? 'ระดับความแรงคลื่นทะลุกำแพง (dBm)' : 'RF Wall-Penetration Signal (dBm)'}
          </span>
          <div className="w-full h-2 rounded-full bg-gradient-to-r from-emerald-500 via-[#84CC16] via-amber-400 to-red-500" />
          <div className="flex justify-between text-[10px] text-zinc-500 dark:text-zinc-400 mt-1 font-mono tabular-nums">
            <span>&gt;-50</span>
            <span>-65</span>
            <span>-75</span>
            <span>&lt;-85</span>
          </div>
          {showWalls && (
            <div className="mt-2 pt-2 border-t border-[#E4E4E7] dark:border-zinc-800 flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] text-zinc-600 dark:text-zinc-400">
              {WALL_MATERIAL_LIST.map(m => (
                <span key={m.id} className="inline-flex items-center gap-1">
                  <span
                    className="w-2.5 h-1 rounded-full inline-block"
                    style={{ backgroundColor: isDarkMode ? m.darkColor : m.color }}
                  />
                  {language === 'th' ? m.labelTh.split(' ')[0] : m.labelEn.split(' ')[0]}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Real-Time RF Signal Probe HUD (Bottom Right Overlay) */}
        {probeReading && toolMode === 'ap' && !hoveredAp && (
          <div className="absolute bottom-3 right-3 z-20 p-3 rounded-xl bg-[#18181B]/95 border border-zinc-700 text-xs text-white min-w-[210px] shadow-md pointer-events-none tabular-nums">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                {language === 'th' ? 'วัดสัญญาณ ณ จุดเมาส์' : 'Live Signal Probe'}
              </span>
              <span
                className="font-mono font-bold text-sm"
                style={{ color: getSignalColor(probeReading.rssiDbm) }}
              >
                {probeReading.rssiDbm <= -95 ? 'No Signal' : `${probeReading.rssiDbm} dBm`}
              </span>
            </div>
            {probeReading.roomName && (
              <div className="text-[11px] font-semibold text-zinc-200 mt-1 truncate max-w-[240px]">
                {probeReading.roomName}
              </div>
            )}
            <div className="mt-1.5 pt-1.5 border-t border-zinc-800 flex items-center justify-between text-[11px] text-zinc-300 font-mono">
              <span>
                {language === 'th' ? `ระยะ ${probeReading.distanceMeters} ม.` : `${probeReading.distanceMeters}m`}
              </span>
              <span className={probeReading.wallsCrossed > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                {probeReading.wallsCrossed > 0
                  ? language === 'th'
                    ? `ผ่านกำแพง ${probeReading.wallsCrossed} ชั้น (-${probeReading.wallLossDb} dB)`
                    : `${probeReading.wallsCrossed} wall(s) (-${probeReading.wallLossDb} dB)`
                  : language === 'th'
                  ? 'โล่ง (0 กำแพง)'
                  : 'Line of Sight'}
              </span>
            </div>
          </div>
        )}

        {/* Interactive Instruction Pill (Top Right) */}
        <div className="absolute top-3 right-3 z-20 hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 dark:bg-zinc-900/95 border border-[#E4E4E7] dark:border-zinc-800 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 transition-colors">
          <Info className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
          <span>
            {toolMode === 'draw-wall'
              ? language === 'th'
                ? 'คลิกลากบนแปลนเพื่อวาดแนวกำแพง (ดูดมุมอัตโนมัติ)'
                : 'Click & drag to draw walls (auto-snaps to corners)'
              : toolMode === 'edit-wall'
              ? language === 'th'
                ? 'คลิกเส้นกำแพงเพื่อเปลี่ยนวัสดุ ลากจุดปลาย หรือลบ'
                : 'Click a wall to change material, resize, or delete'
              : isDragEnabled && canManageNetwork
              ? language === 'th'
                ? 'ลากย้าย AP • ชี้วัดค่า dBm • คลิกตั้งค่า'
                : 'Drag AP • Hover to probe dBm • Click to configure'
              : language === 'th'
              ? 'คลิกที่ Access Point เพื่อตั้งค่า'
              : 'Click Access Point to configure'}
          </span>
        </div>
      </div>

      {/* Access Point Details Modal */}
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
                  <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">{activeApModal.name}</h3>
                  <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">{activeApModal.model}</p>
                </div>
              </div>
              <button
                onClick={() => setActiveApModalId(null)}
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
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px] mb-0.5">TX Power</span>
                  <span className="text-sm font-bold font-mono tabular-nums text-[#3F6212] dark:text-[#A3E635]">
                    {activeApModal.txPowerDbm ?? 20} dBm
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

              {/* TX Power Adjuster */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center justify-between">
                  <span>{language === 'th' ? 'กำลังส่งสัญญาณ (TX Power - มีผลต่อการทะลุกำแพง):' : 'Transmit Power (TX Power):'}</span>
                </label>
                <div className="flex gap-2">
                  {[14, 17, 20, 23].map(pwr => (
                    <button
                      key={pwr}
                      onClick={() => updateApTxPower(activeApModal.id, pwr)}
                      className={`flex-1 py-1.5 text-xs font-mono font-semibold tabular-nums rounded-xl border transition-colors cursor-pointer ${
                        (activeApModal.txPowerDbm ?? 20) === pwr
                          ? 'bg-[#84CC16] text-[#18181B] border-[#84CC16]'
                          : 'border-[#E4E4E7] dark:border-zinc-700 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {pwr} dBm
                    </button>
                  ))}
                </div>
              </div>

              {/* Channel switcher control */}
              <div className="space-y-2">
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
                          ? 'bg-[#18181B] text-white border-[#18181B] dark:bg-zinc-100 dark:text-[#18181B] dark:border-zinc-100'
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
                      macAddress: '00:1A:2B:3C:4D:5E',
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
                    setActiveApModalId(null);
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
                onClick={() => setActiveApModalId(null)}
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
                  setActiveApModalId(null);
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

      {/* Add Device Modal */}
      <AddDeviceModal isOpen={isAddApOpen} onClose={() => setIsAddApOpen(false)} />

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
