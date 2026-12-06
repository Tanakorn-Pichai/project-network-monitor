import { AccessPoint, FloorRoom, FloorWall, WallMaterial } from '../types';

export interface WallMaterialSpec {
  id: WallMaterial;
  labelTh: string;
  labelEn: string;
  loss24Ghz: number; // dB loss at 2.4 GHz
  loss5Ghz: number; // dB loss at 5 GHz
  loss6Ghz: number; // dB loss at 6 GHz
  color: string;
  darkColor: string;
  strokeWidth: number;
  dashArray?: string;
  penetrationTh: string;
  penetrationEn: string;
}

export const WALL_MATERIALS: Record<WallMaterial, WallMaterialSpec> = {
  concrete: {
    id: 'concrete',
    labelTh: 'คอนกรีตเสริมเหล็ก',
    labelEn: 'Concrete',
    loss24Ghz: 12,
    loss5Ghz: 16,
    loss6Ghz: 18,
    color: '#27272a',
    darkColor: '#d4d4d8',
    strokeWidth: 4.5,
    penetrationTh: 'ทะลุยากมาก (-12 ถึง -16 dB)',
    penetrationEn: 'Very Low (-12 to -16 dB)',
  },
  brick: {
    id: 'brick',
    labelTh: 'กำแพงอิฐก่อ',
    labelEn: 'Brick Wall',
    loss24Ghz: 8,
    loss5Ghz: 10.5,
    loss6Ghz: 12,
    color: '#dc2626',
    darkColor: '#f87171',
    strokeWidth: 3.8,
    penetrationTh: 'ทะลุได้น้อย (-8 ถึง -10.5 dB)',
    penetrationEn: 'Low (-8 to -10.5 dB)',
  },
  wood: {
    id: 'wood',
    labelTh: 'ไม้ / ประตูไม้',
    labelEn: 'Wood / Door',
    loss24Ghz: 4,
    loss5Ghz: 6,
    loss6Ghz: 7,
    color: '#d97706',
    darkColor: '#fbbf24',
    strokeWidth: 3,
    penetrationTh: 'ทะลุได้ปานกลาง (-4 ถึง -6 dB)',
    penetrationEn: 'Moderate (-4 to -6 dB)',
  },
  drywall: {
    id: 'drywall',
    labelTh: 'ผนังยิปซัม / ผนังเบา',
    labelEn: 'Drywall',
    loss24Ghz: 3,
    loss5Ghz: 4,
    loss6Ghz: 5,
    color: '#71717a',
    darkColor: '#a1a1aa',
    strokeWidth: 2.6,
    penetrationTh: 'ทะลุได้ดี (-3 ถึง -4 dB)',
    penetrationEn: 'Good (-3 to -4 dB)',
  },
  glass: {
    id: 'glass',
    labelTh: 'กระจก / ผนังกระจก',
    labelEn: 'Glass',
    loss24Ghz: 2.5,
    loss5Ghz: 3.5,
    loss6Ghz: 4.5,
    color: '#0d9488',
    darkColor: '#2dd4bf',
    strokeWidth: 2.5,
    dashArray: '8 4',
    penetrationTh: 'ทะลุได้ดีมาก (-2.5 ถึง -3.5 dB)',
    penetrationEn: 'High (-2.5 to -3.5 dB)',
  },
  metal: {
    id: 'metal',
    labelTh: 'โลหะ / โถงลิฟต์',
    labelEn: 'Metal / Elevator',
    loss24Ghz: 18,
    loss5Ghz: 24,
    loss6Ghz: 28,
    color: '#991b1b',
    darkColor: '#ef4444',
    strokeWidth: 5,
    penetrationTh: 'แทบไม่ทะลุ (-18 ถึง -24 dB)',
    penetrationEn: 'Blocked (-18 to -24 dB)',
  },
};

export const WALL_MATERIAL_LIST: WallMaterialSpec[] = [
  WALL_MATERIALS.concrete,
  WALL_MATERIALS.brick,
  WALL_MATERIALS.drywall,
  WALL_MATERIALS.wood,
  WALL_MATERIALS.glass,
  WALL_MATERIALS.metal,
];

// Aspect ratio of SVG viewBox 1000 x 620
export const FLOOR_VIEWBOX_WIDTH = 1000;
export const FLOOR_VIEWBOX_HEIGHT = 620;
export const FLOOR_ASPECT_RATIO = FLOOR_VIEWBOX_HEIGHT / FLOOR_VIEWBOX_WIDTH; // 0.62

// Floor plan interior bounds inside the 1000x620 viewBox (rect x=40..960, y=40..580)
export const PLAN_MIN_X_PCT = 4;
export const PLAN_MAX_X_PCT = 96;
export const PLAN_MIN_Y_PCT = 6.45;
export const PLAN_MAX_Y_PCT = 93.55;

export function getWallLossDb(material: WallMaterial, frequency: AccessPoint['frequency']): number {
  const spec = WALL_MATERIALS[material] || WALL_MATERIALS.drywall;
  if (frequency === '2.4GHz') return spec.loss24Ghz;
  if (frequency === '6GHz') return spec.loss6Ghz;
  return spec.loss5Ghz;
}

/**
 * Derive realistic default wall segments from blueprint rooms so wall attenuation
 * works out-of-the-box before the user customizes or scans a floor plan.
 */
export function generateDefaultWallsFromRooms(rooms: FloorRoom[]): FloorWall[] {
  const walls: FloorWall[] = [
    // Exterior structural concrete shell (rect x=40..960, y=40..580 in 1000x620)
    { id: 'auto-ext-top', x1: 4, y1: 6.5, x2: 96, y2: 6.5, material: 'concrete', label: 'Exterior North' },
    { id: 'auto-ext-bottom', x1: 4, y1: 93.5, x2: 96, y2: 93.5, material: 'concrete', label: 'Exterior South' },
    { id: 'auto-ext-left', x1: 4, y1: 6.5, x2: 4, y2: 93.5, material: 'concrete', label: 'Exterior West' },
    { id: 'auto-ext-right', x1: 96, y1: 6.5, x2: 96, y2: 93.5, material: 'concrete', label: 'Exterior East' },
  ];

  rooms.forEach((room, idx) => {
    const lower = room.name.toLowerCase();
    const isCorridor =
      lower.includes('corridor') ||
      lower.includes('lobby') ||
      room.name.includes('โถง');
    if (isCorridor) return;

    const isHeavyRoom =
      lower.includes('server') ||
      lower.includes('mdf') ||
      lower.includes('lab') ||
      lower.includes('lecture');
    const partitionMaterial: WallMaterial = isHeavyRoom ? 'brick' : 'drywall';

    const x1 = room.x;
    const y1 = room.y;
    const x2 = room.x + room.width;
    const y2 = room.y + room.height;

    // Top, Bottom, Left, Right walls of room with a glass doorway gap on the corridor-facing side
    walls.push(
      { id: `auto-rm-${idx}-t`, x1, y1, x2, y2: y1, material: partitionMaterial, label: `${room.name} (N)` },
      { id: `auto-rm-${idx}-b`, x1, y1: y2, x2, y2, material: partitionMaterial, label: `${room.name} (S)` }
    );

    const facesRight = x2 < 50;
    const doorWallX = facesRight ? x2 : x1;
    const solidWallX = facesRight ? x1 : x2;

    // Solid outer-facing wall
    walls.push({
      id: `auto-rm-${idx}-solid`,
      x1: solidWallX,
      y1,
      x2: solidWallX,
      y2,
      material: partitionMaterial,
      label: `${room.name} (Wall)`,
    });

    // Corridor-facing wall split with a glass/wood doorway section in the middle
    const midY1 = y1 + (y2 - y1) * 0.36;
    const midY2 = y1 + (y2 - y1) * 0.64;
    walls.push(
      { id: `auto-rm-${idx}-door-a`, x1: doorWallX, y1, x2: doorWallX, y2: midY1, material: partitionMaterial },
      { id: `auto-rm-${idx}-door`, x1: doorWallX, y1: midY1, x2: doorWallX, y2: midY2, material: 'glass', label: 'Door / Glass' },
      { id: `auto-rm-${idx}-door-b`, x1: doorWallX, y1: midY2, x2: doorWallX, y2, material: partitionMaterial }
    );
  });

  return walls;
}

/**
 * Fast 2D line segment intersection test between ray (ax,ay)->(bx,by) and wall (cx,cy)->(dx,dy)
 */
function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  // Bounding box quick rejection
  if (
    Math.max(ax, bx) < Math.min(cx, dx) ||
    Math.max(cx, dx) < Math.min(ax, bx) ||
    Math.max(ay, by) < Math.min(cy, dy) ||
    Math.max(cy, dy) < Math.min(ay, by)
  ) {
    return false;
  }

  const rX = bx - ax;
  const rY = by - ay;
  const sX = dx - cx;
  const sY = dy - cy;

  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-9) return false;

  const qpX = cx - ax;
  const qpY = cy - ay;

  const t = (qpX * sY - qpY * sX) / denom;
  const u = (qpX * rY - qpY * rX) / denom;

  return t > 0.001 && t < 0.999 && u >= 0 && u <= 1;
}

export interface PointSignalReading {
  rssiDbm: number;
  bestApName: string | null;
  bestApFrequency: AccessPoint['frequency'] | null;
  distanceMeters: number;
  wallsCrossed: number;
  wallLossDb: number;
  quality: 'excellent' | 'good' | 'fair' | 'poor' | 'none';
}

/**
 * Calculate real RF signal strength at a single (xPct, yPct) point considering
 * real distance in meters, frequency-dependent Free-Space Path Loss, and wall attenuation.
 */
export function calculatePointSignal(
  xPct: number,
  yPct: number,
  aps: AccessPoint[],
  walls: FloorWall[],
  floorWidthMeters: number
): PointSignalReading {
  const activeAps = aps.filter(ap => ap.status !== 'down');
  if (activeAps.length === 0) {
    return {
      rssiDbm: -100,
      bestApName: null,
      bestApFrequency: null,
      distanceMeters: 0,
      wallsCrossed: 0,
      wallLossDb: 0,
      quality: 'none',
    };
  }

  const floorHeightMeters = floorWidthMeters * FLOOR_ASPECT_RATIO;
  let bestRssi = -110;
  let bestAp: AccessPoint | null = null;
  let bestDist = 0;
  let bestWallsCrossed = 0;
  let bestWallLoss = 0;

  for (let i = 0; i < activeAps.length; i++) {
    const ap = activeAps[i];
    const dxMeters = ((xPct - ap.x) / 100) * floorWidthMeters;
    const dyMeters = ((yPct - ap.y) / 100) * floorHeightMeters;
    const distMeters = Math.sqrt(dxMeters * dxMeters + dyMeters * dyMeters);
    const effectiveDist = Math.max(0.6, distMeters);

    const txPower = ap.txPowerDbm ?? 20;
    const antennaGain = 3; // dBi typical enterprise ceiling AP
    // Warning APs exhibit slightly degraded effective EIRP (-3 dB)
    const statusPenalty = ap.status === 'warning' ? 3 : 0;

    // Free-space path loss at 1m + indoor log-distance path loss exponent
    const fspl1m = ap.frequency === '2.4GHz' ? 40.0 : ap.frequency === '6GHz' ? 48.0 : 46.4;
    const pathLossExp = ap.frequency === '2.4GHz' ? 2.25 : ap.frequency === '6GHz' ? 2.65 : 2.5;
    const pathLossDb = fspl1m + 10 * pathLossExp * Math.log10(effectiveDist);

    let wallLossDb = 0;
    let wallsCrossed = 0;
    for (let w = 0; w < walls.length; w++) {
      const wall = walls[w];
      if (segmentsIntersect(ap.x, ap.y, xPct, yPct, wall.x1, wall.y1, wall.x2, wall.y2)) {
        wallLossDb += getWallLossDb(wall.material, ap.frequency);
        wallsCrossed++;
      }
    }

    const rssi = txPower + antennaGain - statusPenalty - pathLossDb - wallLossDb;
    if (rssi > bestRssi) {
      bestRssi = rssi;
      bestAp = ap;
      bestDist = distMeters;
      bestWallsCrossed = wallsCrossed;
      bestWallLoss = wallLossDb;
    }
  }

  const quality: PointSignalReading['quality'] =
    bestRssi >= -50
      ? 'excellent'
      : bestRssi >= -65
      ? 'good'
      : bestRssi >= -75
      ? 'fair'
      : bestRssi >= -86
      ? 'poor'
      : 'none';

  return {
    rssiDbm: Math.round(bestRssi),
    bestApName: bestAp?.name ?? null,
    bestApFrequency: bestAp?.frequency ?? null,
    distanceMeters: Math.round(bestDist * 10) / 10,
    wallsCrossed: bestWallsCrossed,
    wallLossDb: Math.round(bestWallLoss * 10) / 10,
    quality,
  };
}

/**
 * Map RSSI (dBm) to RGBA values matching the enterprise Lime/Emerald/Amber/Red legend.
 */
function rssiToRgba(rssi: number, isDarkMode: boolean): [number, number, number, number] {
  if (rssi < -87) return [0, 0, 0, 0];

  const maxAlpha = isDarkMode ? 155 : 145;

  // Color stops:
  // >= -46 : Emerald  (16, 185, 129)
  // -60    : Lime     (132, 204, 22)
  // -72    : Amber    (245, 158, 11)
  // -81    : Red      (239, 68, 68)
  // -87    : Transparent Red
  let r = 239;
  let g = 68;
  let b = 68;
  let a = maxAlpha;

  if (rssi >= -46) {
    r = 16;
    g = 185;
    b = 129;
    a = maxAlpha;
  } else if (rssi >= -60) {
    const t = (rssi - -60) / (-46 - -60); // 0 at -60, 1 at -46
    r = Math.round(132 + (16 - 132) * t);
    g = Math.round(204 + (185 - 204) * t);
    b = Math.round(22 + (129 - 22) * t);
    a = Math.round(maxAlpha * (0.85 + 0.15 * t));
  } else if (rssi >= -72) {
    const t = (rssi - -72) / (-60 - -72); // 0 at -72, 1 at -60
    r = Math.round(245 + (132 - 245) * t);
    g = Math.round(158 + (204 - 158) * t);
    b = Math.round(11 + (22 - 11) * t);
    a = Math.round(maxAlpha * (0.72 + 0.13 * t));
  } else if (rssi >= -81) {
    const t = (rssi - -81) / (-72 - -81); // 0 at -81, 1 at -72
    r = Math.round(239 + (245 - 239) * t);
    g = Math.round(68 + (158 - 68) * t);
    b = Math.round(68 + (11 - 68) * t);
    a = Math.round(maxAlpha * (0.48 + 0.24 * t));
  } else {
    const t = (rssi - -87) / (-81 - -87); // 0 at -87, 1 at -81
    r = 239;
    g = 68;
    b = 68;
    a = Math.round(maxAlpha * 0.48 * Math.max(0, t));
  }

  return [r, g, b, a];
}

/**
 * Render the ray-casted RF heatmap onto an HTMLCanvasElement.
 * Runs in ~4-8ms so it stays buttery smooth even while dragging an AP live!
 */
export function renderRfHeatmapCanvas(
  canvas: HTMLCanvasElement,
  aps: AccessPoint[],
  walls: FloorWall[],
  floorWidthMeters: number,
  isDarkMode: boolean,
  isDragging = false
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Lower internal resolution slightly while actively dragging for 60fps responsiveness
  const gridW = isDragging ? 130 : 185;
  const gridH = isDragging ? 80 : 115;

  if (canvas.width !== gridW || canvas.height !== gridH) {
    canvas.width = gridW;
    canvas.height = gridH;
  }

  ctx.clearRect(0, 0, gridW, gridH);

  const activeAps = aps.filter(ap => ap.status !== 'down');
  if (activeAps.length === 0) return;

  const imgData = ctx.createImageData(gridW, gridH);
  const data = imgData.data;

  const floorHeightMeters = floorWidthMeters * FLOOR_ASPECT_RATIO;

  // Precompute AP parameters and wall losses per AP frequency
  const apPre = activeAps.map(ap => {
    const txPower = ap.txPowerDbm ?? 20;
    const statusPenalty = ap.status === 'warning' ? 3 : 0;
    const fspl1m = ap.frequency === '2.4GHz' ? 40.0 : ap.frequency === '6GHz' ? 48.0 : 46.4;
    const pathLossExp = ap.frequency === '2.4GHz' ? 2.25 : ap.frequency === '6GHz' ? 2.65 : 2.5;
    const wallLosses = walls.map(w => getWallLossDb(w.material, ap.frequency));
    return {
      x: ap.x,
      y: ap.y,
      eirp: txPower + 3 - statusPenalty,
      fspl1m,
      pathLossFactor: 10 * pathLossExp,
      wallLosses,
    };
  });

  // Precompute wall arrays for tighter inner loop
  const wallCount = walls.length;
  const wx1 = new Float32Array(wallCount);
  const wy1 = new Float32Array(wallCount);
  const wx2 = new Float32Array(wallCount);
  const wy2 = new Float32Array(wallCount);
  const wMinX = new Float32Array(wallCount);
  const wMaxX = new Float32Array(wallCount);
  const wMinY = new Float32Array(wallCount);
  const wMaxY = new Float32Array(wallCount);

  for (let w = 0; w < wallCount; w++) {
    const wall = walls[w];
    wx1[w] = wall.x1;
    wy1[w] = wall.y1;
    wx2[w] = wall.x2;
    wy2[w] = wall.y2;
    wMinX[w] = wall.x1 < wall.x2 ? wall.x1 : wall.x2;
    wMaxX[w] = wall.x1 > wall.x2 ? wall.x1 : wall.x2;
    wMinY[w] = wall.y1 < wall.y2 ? wall.y1 : wall.y2;
    wMaxY[w] = wall.y1 > wall.y2 ? wall.y1 : wall.y2;
  }

  for (let py = 0; py < gridH; py++) {
    const yPct = ((py + 0.5) / gridH) * 100;
    if (yPct < PLAN_MIN_Y_PCT || yPct > PLAN_MAX_Y_PCT) continue;

    for (let px = 0; px < gridW; px++) {
      const xPct = ((px + 0.5) / gridW) * 100;
      if (xPct < PLAN_MIN_X_PCT || xPct > PLAN_MAX_X_PCT) continue;

      let bestRssi = -110;

      for (let a = 0; a < apPre.length; a++) {
        const ap = apPre[a];
        const dxM = ((xPct - ap.x) / 100) * floorWidthMeters;
        const dyM = ((yPct - ap.y) / 100) * floorHeightMeters;
        const distSq = dxM * dxM + dyM * dyM;
        const dist = distSq > 0.36 ? Math.sqrt(distSq) : 0.6;

        let rssi = ap.eirp - (ap.fspl1m + ap.pathLossFactor * Math.log10(dist));

        // Skip wall ray-casting if already weaker than current bestRssi or below threshold
        if (rssi <= bestRssi || rssi < -88) continue;

        const rayMinX = ap.x < xPct ? ap.x : xPct;
        const rayMaxX = ap.x > xPct ? ap.x : xPct;
        const rayMinY = ap.y < yPct ? ap.y : yPct;
        const rayMaxY = ap.y > yPct ? ap.y : yPct;
        const rX = xPct - ap.x;
        const rY = yPct - ap.y;

        for (let w = 0; w < wallCount; w++) {
          if (rayMaxX < wMinX[w] || wMaxX[w] < rayMinX || rayMaxY < wMinY[w] || wMaxY[w] < rayMinY) {
            continue;
          }
          const sX = wx2[w] - wx1[w];
          const sY = wy2[w] - wy1[w];
          const denom = rX * sY - rY * sX;
          if (denom > -1e-9 && denom < 1e-9) continue;

          const qpX = wx1[w] - ap.x;
          const qpY = wy1[w] - ap.y;
          const t = (qpX * sY - qpY * sX) / denom;
          if (t <= 0.001 || t >= 0.999) continue;
          const u = (qpX * rY - qpY * rX) / denom;
          if (u >= 0 && u <= 1) {
            rssi -= ap.wallLosses[w];
            if (rssi <= bestRssi || rssi < -88) break;
          }
        }

        if (rssi > bestRssi) {
          bestRssi = rssi;
        }
      }

      if (bestRssi >= -87) {
        const [r, g, b, alpha] = rssiToRgba(bestRssi, isDarkMode);
        const idx = (py * gridW + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = alpha;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Shortest distance from point (px, py) to segment (x1, y1)-(x2, y2) in percentage units.
 * Useful for clicking/selecting a wall segment accurately.
 */
export function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
