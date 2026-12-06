import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { Device, DeviceStatus, DeviceType } from '../../types';
import {
  Network,
  ZoomIn,
  ZoomOut,
  Maximize2,
  AlertTriangle,
  Server,
  Radio,
  Shield,
  HardDrive,
  Globe,
  Info,
  Plus,
  Move,
  Lock,
  RotateCcw,
  Search,
  RefreshCw,
  Eye,
  Edit,
  Trash2,
  X,
  SlidersHorizontal,
  ArrowUpDown,
  LayoutGrid,
  Table as TableIcon,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Cpu,
  Layers,
  Power,
  CheckCircle2,
  XCircle,
  Cable,
  Unlink,
  ArrowRight,
} from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge';
import { DeviceDetailModal } from '../devices/DeviceDetailModal';
import { AddDeviceModal } from '../devices/AddDeviceModal';
import { EditDeviceModal } from '../devices/EditDeviceModal';
import { formatDeviceUptime, formatDeviceUptimePercent } from '../../utils/formatters';

interface TopologyNode {
  id: string;
  name: string;
  type: DeviceType | 'Internet';
  ip: string;
  layer: 'wan' | 'core' | 'dist' | 'edge';
  x: number;
  y: number;
  status: 'up' | 'down' | 'warning';
  rawStatus: 'up' | 'down' | 'warning';
  isCascadedDown?: boolean;
  connectedTo: string[]; // default parent node IDs
}

interface TopologyEdge {
  source: string; // upstream parent node ID
  target: string; // downstream child node ID
  isCustom?: boolean;
}

interface TopologyLinkOverrides {
  added: { source: string; target: string }[];
  removed: string[]; // edge keys `${source}->${target}`
}

type CanvasMode = 'move' | 'connect' | 'lock';

const TOPOLOGY_POSITIONS_KEY = 'fba_topology_node_positions';
const TOPOLOGY_LINKS_KEY = 'fba_topology_custom_links';

const LAYER_RANK: Record<TopologyNode['layer'], number> = {
  wan: 0,
  core: 1,
  dist: 2,
  edge: 3,
};

const makeEdgeKey = (source: string, target: string) => `${source}->${target}`;

export const TopologyView: React.FC = () => {
  const {
    devices,
    buildings,
    language,
    isDarkMode,
    canManageNetwork,
    requireNetworkAdmin,
    showToast,
    refreshMockData,
    isRefreshing,
    deleteDevice,
    updateDeviceStatus,
  } = useApp();

  // Diagram state
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [highlightIssues, setHighlightIssues] = useState<boolean>(false);
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('move');
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [selectedLink, setSelectedLink] = useState<{ source: string; target: string } | null>(null);
  const [hoveredLinkKey, setHoveredLinkKey] = useState<string | null>(null);

  // Filters & Search (parity with DeviceListView)
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [buildingFilter, setBuildingFilter] = useState<string>('All');
  const [floorFilter, setFloorFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'name' | 'status' | 'responseTime' | 'ip'>('status');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [listViewMode, setListViewMode] = useState<'table' | 'grid'>('table');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 8;

  // Modals (resolved live by ID so edits immediately reflect)
  const [detailDeviceId, setDetailDeviceId] = useState<string | null>(null);
  const [editDeviceId, setEditDeviceId] = useState<string | null>(null);
  const [deviceToDelete, setDeviceToDelete] = useState<Device | null>(null);
  const [isAddDeviceOpen, setIsAddDeviceOpen] = useState<boolean>(false);

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);

  const activeNodeModalDevice = useMemo(
    () => (detailDeviceId ? devices.find(d => d.id === detailDeviceId) || null : null),
    [devices, detailDeviceId]
  );

  const deviceToEdit = useMemo(
    () => (editDeviceId ? devices.find(d => d.id === editDeviceId) || null : null),
    [devices, editDeviceId]
  );

  const focusedDevice = useMemo(
    () => (focusedNodeId ? devices.find(d => d.id === focusedNodeId) || null : null),
    [devices, focusedNodeId]
  );

  // Persisted custom node positions (id -> { x, y } in SVG units)
  const [customPositions, setCustomPositions] = useState<Record<string, { x: number; y: number }>>(() => {
    try {
      const saved = localStorage.getItem(TOPOLOGY_POSITIONS_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(TOPOLOGY_POSITIONS_KEY, JSON.stringify(customPositions));
    } catch {
      // Ignore storage quota issues
    }
  }, [customPositions]);

  // Persisted custom link overrides (added & removed edges)
  const [linkOverrides, setLinkOverrides] = useState<TopologyLinkOverrides>(() => {
    try {
      const saved = localStorage.getItem(TOPOLOGY_LINKS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          added: Array.isArray(parsed.added) ? parsed.added : [],
          removed: Array.isArray(parsed.removed) ? parsed.removed : [],
        };
      }
    } catch {
      // ignore
    }
    return { added: [], removed: [] };
  });

  useEffect(() => {
    try {
      localStorage.setItem(TOPOLOGY_LINKS_KEY, JSON.stringify(linkOverrides));
    } catch {
      // ignore
    }
  }, [linkOverrides]);

  // Dragging node refs & live state
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingNode, setDraggingNode] = useState<{ id: string; x: number; y: number } | null>(null);
  const dragMetaRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    offsetX: number;
    offsetY: number;
    x: number;
    y: number;
    hasMoved: boolean;
  } | null>(null);
  const suppressClickRef = useRef<boolean>(false);

  // Dragging cable (connecting two nodes) live state
  const [connectingCable, setConnectingCable] = useState<{
    fromId: string;
    fromX: number;
    fromY: number;
    cursorX: number;
    cursorY: number;
    hoverTargetId: string | null;
  } | null>(null);
  const connectingCableRef = useRef<{
    fromId: string;
    fromX: number;
    fromY: number;
    hoverTargetId: string | null;
  } | null>(null);

  // Dynamic building & floor options (matching DeviceListView)
  const buildingOptions = useMemo(() => {
    const map = new Map<string, string>();
    buildings.forEach(b => {
      const key = (b.name || '').split(' (')[0].trim();
      const label = b.thaiName ? `${b.thaiName} (${key})` : b.name;
      if (!map.has(key)) map.set(key, label);
    });
    devices.forEach(d => {
      const buildingValue = typeof d.building === 'string' ? d.building : '';
      const key = buildingValue.split(' (')[0].trim();
      if (key && !map.has(key)) map.set(key, buildingValue);
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [buildings, devices]);

  const availableFloors = useMemo(() => {
    const floorSet = new Set<string>();
    buildings.forEach(b => {
      const key = (b.name || '').split(' (')[0].trim();
      if (buildingFilter === 'All' || key === buildingFilter || b.name.includes(buildingFilter)) {
        b.floors?.forEach(f => {
          if (f) floorSet.add(f);
        });
      }
    });
    devices.forEach(d => {
      const buildingValue = typeof d.building === 'string' ? d.building : '';
      if (buildingFilter === 'All' || buildingValue.includes(buildingFilter)) {
        if (d.floor) floorSet.add(d.floor);
      }
    });
    return Array.from(floorSet).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [buildings, devices, buildingFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedType !== 'All' ||
    buildingFilter !== 'All' ||
    floorFilter !== 'All' ||
    statusFilter !== 'All';

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedType('All');
    setBuildingFilter('All');
    setFloorFilter('All');
    setStatusFilter('All');
    setCurrentPage(1);
  };

  // 1. Build base auto-layout nodes & default edges
  const baseTopologyNodes: TopologyNode[] = useMemo(() => {
    const nodes: TopologyNode[] = [];

    // 1. Internet / WAN Gateway (Root)
    nodes.push({
      id: 'NODE-WAN',
      name: 'UniNet / KMUTNB Gateway',
      type: 'Internet',
      ip: '202.44.32.1',
      layer: 'wan',
      x: 500,
      y: 45,
      status: 'up',
      rawStatus: 'up',
      connectedTo: [],
    });

    const firewalls = devices.filter(d => d.type === 'Firewall');
    const routers = devices.filter(d => d.type === 'Router');
    const allSwitches = devices.filter(d => d.type === 'Switch');

    let coreSwitches = allSwitches.filter(d => d.name.toLowerCase().includes('core'));
    if (coreSwitches.length === 0 && allSwitches.length > 0) {
      coreSwitches = [allSwitches[0]];
    }
    const distSwitches = allSwitches.filter(d => !coreSwitches.some(c => c.id === d.id));
    const servers = devices.filter(d => d.type === 'Server');
    const accessPoints = devices.filter(d => d.type === 'Access Point');
    const others = devices.filter(
      d => !['Firewall', 'Router', 'Switch', 'Server', 'Access Point'].includes(d.type)
    );

    // 2. Firewalls
    if (firewalls.length > 0) {
      const fwStep = Math.min(180, 500 / Math.max(1, firewalls.length));
      firewalls.forEach((fw, idx) => {
        const x =
          firewalls.length === 1
            ? 500
            : Math.round(500 - ((firewalls.length - 1) * fwStep) / 2 + idx * fwStep);
        nodes.push({
          id: fw.id,
          name: fw.name,
          type: fw.type,
          ip: fw.ipAddress,
          layer: 'wan',
          x,
          y: 135,
          status: fw.status,
          rawStatus: fw.status,
          connectedTo: ['NODE-WAN'],
        });
      });
    }

    // 3. Routers
    const primaryFwId = firewalls[0]?.id || 'NODE-WAN';
    if (routers.length > 0) {
      const rStep = Math.min(180, 500 / Math.max(1, routers.length));
      routers.forEach((r, idx) => {
        const x =
          routers.length === 1
            ? 500
            : Math.round(500 - ((routers.length - 1) * rStep) / 2 + idx * rStep);
        nodes.push({
          id: r.id,
          name: r.name,
          type: r.type,
          ip: r.ipAddress,
          layer: 'core',
          x,
          y: 225,
          status: r.status,
          rawStatus: r.status,
          connectedTo: [primaryFwId],
        });
      });
    }

    // 4. Core Switches
    const primaryRouterId = routers[0]?.id || primaryFwId;
    if (coreSwitches.length > 0) {
      const csStep = Math.min(180, 500 / Math.max(1, coreSwitches.length));
      coreSwitches.forEach((cs, idx) => {
        const x =
          coreSwitches.length === 1
            ? 500
            : Math.round(500 - ((coreSwitches.length - 1) * csStep) / 2 + idx * csStep);
        nodes.push({
          id: cs.id,
          name: cs.name,
          type: cs.type,
          ip: cs.ipAddress,
          layer: 'core',
          x,
          y: 315,
          status: cs.status,
          rawStatus: cs.status,
          connectedTo: [primaryRouterId],
        });
      });
    }

    // 5. Servers
    const primaryCoreSwitchId = coreSwitches[0]?.id || primaryRouterId;
    servers.forEach((srv, idx) => {
      nodes.push({
        id: srv.id,
        name: srv.name,
        type: srv.type,
        ip: srv.ipAddress,
        layer: 'dist',
        x: 825,
        y: 270 + idx * 80,
        status: srv.status,
        rawStatus: srv.status,
        connectedTo: [primaryCoreSwitchId],
      });
    });

    // 6. Distribution Switches
    const distNodesMap = new Map<string, { x: number; y: number }>();
    if (distSwitches.length > 0) {
      const minX = 180;
      const maxX = 680;
      const step = distSwitches.length === 1 ? 0 : (maxX - minX) / (distSwitches.length - 1);
      distSwitches.forEach((ds, idx) => {
        const x = distSwitches.length === 1 ? 440 : Math.round(minX + idx * step);
        const y = 420;
        distNodesMap.set(ds.id, { x, y });
        nodes.push({
          id: ds.id,
          name: ds.name,
          type: ds.type,
          ip: ds.ipAddress,
          layer: 'dist',
          x,
          y,
          status: ds.status,
          rawStatus: ds.status,
          connectedTo: [primaryCoreSwitchId],
        });
      });
    }

    // 7. Access Points
    if (accessPoints.length > 0) {
      const apParentMap: { ap: Device; parentId: string; parentX: number }[] = [];

      accessPoints.forEach((ap, idx) => {
        let parentId = primaryCoreSwitchId;
        let parentX = 500;

        if (distSwitches.length > 0) {
          const matchedDist = distSwitches.find(ds => {
            const apBldg = (ap.building || '').toLowerCase();
            const dsBldg = (ds.building || '').toLowerCase();
            const apName = ap.name.toLowerCase();
            const dsName = ds.name.toLowerCase();

            if (
              apBldg &&
              dsBldg &&
              (apBldg === dsBldg || dsBldg.includes(apBldg) || apBldg.includes(dsBldg))
            ) {
              return true;
            }
            if (apName.includes('building-a') && dsName.includes('-a-')) return true;
            if (apName.includes('building-b') && dsName.includes('-b-')) return true;
            if (apName.includes('building-c') && dsName.includes('-c-')) return true;
            return false;
          });

          if (matchedDist) {
            parentId = matchedDist.id;
            parentX = distNodesMap.get(matchedDist.id)?.x || 500;
          } else {
            const fallbackDist = distSwitches[idx % distSwitches.length];
            parentId = fallbackDist.id;
            parentX = distNodesMap.get(fallbackDist.id)?.x || 500;
          }
        }

        apParentMap.push({ ap, parentId, parentX });
      });

      apParentMap.sort((a, b) => a.parentX - b.parentX || a.ap.name.localeCompare(b.ap.name));

      const minX = 90;
      const maxX = 910;
      const apCount = apParentMap.length;
      const step = apCount === 1 ? 0 : Math.min(145, (maxX - minX) / (apCount - 1));
      const startX = apCount === 1 ? 500 : 500 - ((apCount - 1) * step) / 2;

      apParentMap.forEach((item, idx) => {
        const x = apCount === 1 ? item.parentX : Math.round(startX + idx * step);
        nodes.push({
          id: item.ap.id,
          name: item.ap.name,
          type: item.ap.type,
          ip: item.ap.ipAddress,
          layer: 'edge',
          x,
          y: 540,
          status: item.ap.status,
          rawStatus: item.ap.status,
          connectedTo: [item.parentId],
        });
      });
    }

    // 8. Other Devices
    others.forEach((dev, idx) => {
      nodes.push({
        id: dev.id,
        name: dev.name,
        type: dev.type,
        ip: dev.ipAddress,
        layer: 'dist',
        x: 160,
        y: 270 + idx * 80,
        status: dev.status,
        rawStatus: dev.status,
        connectedTo: [primaryCoreSwitchId],
      });
    });

    return nodes;
  }, [devices]);

  // 2. Compute active edges (default edges minus removed + custom added edges)
  const activeEdges: TopologyEdge[] = useMemo(() => {
    const validIds = new Set(baseTopologyNodes.map(n => n.id));
    const removedSet = new Set(linkOverrides.removed);
    const seenPairs = new Set<string>();
    const edges: TopologyEdge[] = [];

    // Default edges
    baseTopologyNodes.forEach(node => {
      node.connectedTo.forEach(parentId => {
        if (!validIds.has(parentId)) return;
        const key = makeEdgeKey(parentId, node.id);
        const reverseKey = makeEdgeKey(node.id, parentId);
        if (removedSet.has(key) || removedSet.has(reverseKey)) return;
        const pairKey = [parentId, node.id].sort().join('--');
        if (seenPairs.has(pairKey)) return;
        seenPairs.add(pairKey);
        edges.push({ source: parentId, target: node.id, isCustom: false });
      });
    });

    // Custom added edges
    linkOverrides.added.forEach(link => {
      if (!validIds.has(link.source) || !validIds.has(link.target)) return;
      if (link.source === link.target) return;
      const pairKey = [link.source, link.target].sort().join('--');
      if (seenPairs.has(pairKey)) return;
      seenPairs.add(pairKey);
      edges.push({ source: link.source, target: link.target, isCustom: true });
    });

    return edges;
  }, [baseTopologyNodes, linkOverrides]);

  // 3. Apply Cascading Outage Rule over the actual active edges (cycle-safe)
  const topologyNodes: TopologyNode[] = useMemo(() => {
    const cloned = baseTopologyNodes.map(n => ({ ...n, isCascadedDown: false }));
    const nodeMap = new Map<string, TopologyNode>();
    cloned.forEach(n => nodeMap.set(n.id, n));

    // Build incoming upstream parents list for each node from activeEdges
    const parentsMap = new Map<string, string[]>();
    activeEdges.forEach(e => {
      const list = parentsMap.get(e.target) || [];
      list.push(e.source);
      parentsMap.set(e.target, list);
    });

    // Fixed-point relaxation: if a node has >= 1 upstream parent and ALL upstream parents are down, it cascades down
    const maxPasses = Math.max(1, cloned.length);
    for (let pass = 0; pass < maxPasses; pass++) {
      let changed = false;
      cloned.forEach(node => {
        if (node.id === 'NODE-WAN' || node.status === 'down') return;
        const parents = parentsMap.get(node.id);
        if (!parents || parents.length === 0) return;

        const allParentsDown = parents.every(pid => {
          const parentNode = nodeMap.get(pid);
          return parentNode && parentNode.status === 'down';
        });

        if (allParentsDown) {
          node.status = 'down';
          if (node.rawStatus !== 'down') {
            node.isCascadedDown = true;
          }
          changed = true;
        }
      });
      if (!changed) break;
    }

    return cloned;
  }, [baseTopologyNodes, activeEdges]);

  // Quick lookup for effective topology status
  const topologyNodeById = useMemo(() => {
    const map = new Map<string, TopologyNode>();
    topologyNodes.forEach(n => map.set(n.id, n));
    return map;
  }, [topologyNodes]);

  // Filtered & sorted devices
  const filteredDevices = useMemo(() => {
    return devices
      .filter(device => {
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

        if (selectedType !== 'All' && device.type !== selectedType) return false;
        if (buildingFilter !== 'All' && !device.building.includes(buildingFilter)) return false;
        if (floorFilter !== 'All' && device.floor !== floorFilter) return false;

        if (statusFilter !== 'All') {
          const effectiveStatus = topologyNodeById.get(device.id)?.status || device.status;
          if (effectiveStatus !== statusFilter && device.status !== statusFilter) return false;
        }

        return true;
      })
      .sort((a, b) => {
        let comparison = 0;
        if (sortBy === 'status') {
          const priority: Record<DeviceStatus, number> = { down: 0, warning: 1, up: 2 };
          const aStatus = topologyNodeById.get(a.id)?.status || a.status;
          const bStatus = topologyNodeById.get(b.id)?.status || b.status;
          comparison = priority[aStatus] - priority[bStatus];
        } else if (sortBy === 'name') {
          comparison = a.name.localeCompare(b.name);
        } else if (sortBy === 'responseTime') {
          const aVal = a.status === 'down' ? 99999 : a.responseTime;
          const bVal = b.status === 'down' ? 99999 : b.responseTime;
          comparison = bVal - aVal;
        } else if (sortBy === 'ip') {
          comparison = a.ipAddress.localeCompare(b.ipAddress, undefined, { numeric: true });
        }
        return sortOrder === 'asc' ? comparison : -comparison;
      });
  }, [
    devices,
    searchQuery,
    selectedType,
    buildingFilter,
    floorFilter,
    statusFilter,
    sortBy,
    sortOrder,
    topologyNodeById,
  ]);

  const matchedDeviceIds = useMemo(
    () => new Set(filteredDevices.map(d => d.id)),
    [filteredDevices]
  );

  // Pagination for management table
  const totalPages = Math.max(1, Math.ceil(filteredDevices.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedDevices = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return filteredDevices.slice(start, start + itemsPerPage);
  }, [filteredDevices, safePage]);

  // Compute stable SVG bounds based on default auto-layout so dragging never shifts the viewBox
  const svgDimensions = useMemo(() => {
    if (topologyNodes.length === 0) return { width: 1000, height: 620 };
    const allX = topologyNodes.map(n => n.x);
    const allY = topologyNodes.map(n => n.y);
    const width = Math.max(1000, Math.max(...allX) + 100);
    const height = Math.max(620, Math.max(...allY) + 70);
    return { width, height };
  }, [topologyNodes]);

  // Apply persisted custom positions + live dragging position on top of auto-layout nodes
  const positionedNodes: TopologyNode[] = useMemo(() => {
    return topologyNodes.map(node => {
      if (draggingNode && draggingNode.id === node.id) {
        return { ...node, x: draggingNode.x, y: draggingNode.y };
      }
      const saved = customPositions[node.id];
      if (saved) {
        return { ...node, x: saved.x, y: saved.y };
      }
      return node;
    });
  }, [topologyNodes, customPositions, draggingNode]);

  const positionedNodesRef = useRef<TopologyNode[]>(positionedNodes);
  positionedNodesRef.current = positionedNodes;

  // Add a link between two nodes (auto-orienting upstream -> downstream by layer rank)
  const createTopologyLink = useCallback(
    (fromId: string, toId: string) => {
      if (fromId === toId) return;
      if (!canManageNetwork) {
        requireNetworkAdmin(language === 'th' ? 'เชื่อมต่อสายอุปกรณ์' : 'connect devices');
        return;
      }

      const fromNode = positionedNodesRef.current.find(n => n.id === fromId);
      const toNode = positionedNodesRef.current.find(n => n.id === toId);
      if (!fromNode || !toNode) return;

      // Orient parent (upstream) -> child (downstream) when connecting different layers
      const fromRank = LAYER_RANK[fromNode.layer];
      const toRank = LAYER_RANK[toNode.layer];
      const source = fromRank <= toRank ? fromId : toId;
      const target = fromRank <= toRank ? toId : fromId;

      const sourceNode = source === fromId ? fromNode : toNode;
      const targetNode = target === toId ? toNode : fromNode;

      // Prevent duplicate active link
      const alreadyExists = activeEdges.some(
        e =>
          (e.source === source && e.target === target) ||
          (e.source === target && e.target === source)
      );
      if (alreadyExists) {
        showToast(
          language === 'th' ? 'มีการเชื่อมต่ออยู่แล้ว' : 'Link Already Exists',
          `${sourceNode.name} ↔ ${targetNode.name}`,
          'info'
        );
        return;
      }

      const key = makeEdgeKey(source, target);
      const reverseKey = makeEdgeKey(target, source);

      setLinkOverrides(prev => {
        const nextRemoved = prev.removed.filter(k => k !== key && k !== reverseKey);
        const alreadyInAdded = prev.added.some(
          a =>
            (a.source === source && a.target === target) ||
            (a.source === target && a.target === source)
        );
        return {
          added: alreadyInAdded ? prev.added : [...prev.added, { source, target }],
          removed: nextRemoved,
        };
      });

      setSelectedLink({ source, target });
      setFocusedNodeId(null);

      showToast(
        language === 'th' ? 'เชื่อมต่อสายสำเร็จ' : 'Link Connected',
        `${sourceNode.name} → ${targetNode.name}`,
        'success'
      );
    },
    [activeEdges, canManageNetwork, requireNetworkAdmin, language, showToast]
  );

  // Remove a link between two nodes
  const removeTopologyLink = useCallback(
    (source: string, target: string) => {
      if (!canManageNetwork) {
        requireNetworkAdmin(language === 'th' ? 'ลบเส้นเชื่อมต่อ' : 'delete network link');
        return;
      }

      const sourceNode = positionedNodesRef.current.find(n => n.id === source);
      const targetNode = positionedNodesRef.current.find(n => n.id === target);
      const key = makeEdgeKey(source, target);
      const reverseKey = makeEdgeKey(target, source);

      setLinkOverrides(prev => {
        const wasCustomAdded = prev.added.some(
          a =>
            (a.source === source && a.target === target) ||
            (a.source === target && a.target === source)
        );
        const nextAdded = prev.added.filter(
          a =>
            !(
              (a.source === source && a.target === target) ||
              (a.source === target && a.target === source)
            )
        );

        // If it was a default auto-generated edge, record it in `removed` so it stays deleted
        const isDefaultEdge = baseTopologyNodes.some(
          n =>
            (n.id === target && n.connectedTo.includes(source)) ||
            (n.id === source && n.connectedTo.includes(target))
        );

        const nextRemoved =
          isDefaultEdge && !prev.removed.includes(key) && !prev.removed.includes(reverseKey)
            ? [...prev.removed, key]
            : prev.removed;

        if (!wasCustomAdded && !isDefaultEdge) return prev;
        return { added: nextAdded, removed: nextRemoved };
      });

      setSelectedLink(prev =>
        prev &&
        ((prev.source === source && prev.target === target) ||
          (prev.source === target && prev.target === source))
          ? null
          : prev
      );

      showToast(
        language === 'th' ? 'ลบเส้นเชื่อมต่อแล้ว' : 'Link Removed',
        `${sourceNode?.name || source} ✕ ${targetNode?.name || target}`,
        'warning'
      );
    },
    [baseTopologyNodes, canManageNetwork, requireNetworkAdmin, language, showToast]
  );

  // Start dragging a cable from a node (either via port handle or in Connect mode)
  const startConnectingFromNode = (
    e: React.PointerEvent,
    node: TopologyNode,
    anchorX?: number,
    anchorY?: number
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!svgRef.current) return;

    if (!canManageNetwork) {
      requireNetworkAdmin(language === 'th' ? 'ลากเชื่อมต่อสายอุปกรณ์' : 'connect devices');
      return;
    }

    e.stopPropagation();
    const rect = svgRef.current.getBoundingClientRect();
    const cursorX = ((e.clientX - rect.left) / rect.width) * svgDimensions.width;
    const cursorY = ((e.clientY - rect.top) / rect.height) * svgDimensions.height;
    const fromX = anchorX ?? node.x;
    const fromY = anchorY ?? node.y;

    connectingCableRef.current = {
      fromId: node.id,
      fromX,
      fromY,
      hoverTargetId: null,
    };

    setConnectingCable({
      fromId: node.id,
      fromX,
      fromY,
      cursorX,
      cursorY,
      hoverTargetId: null,
    });
  };

  // Pointer down on node body
  const handleNodePointerDown = (e: React.PointerEvent<SVGGElement>, node: TopologyNode) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!svgRef.current) return;

    if (canvasMode === 'connect') {
      startConnectingFromNode(e, node, node.x, node.y);
      return;
    }

    if (canvasMode !== 'move') return;

    e.stopPropagation();
    const rect = svgRef.current.getBoundingClientRect();
    const pointerX = ((e.clientX - rect.left) / rect.width) * svgDimensions.width;
    const pointerY = ((e.clientY - rect.top) / rect.height) * svgDimensions.height;

    dragMetaRef.current = {
      id: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      offsetX: node.x - pointerX,
      offsetY: node.y - pointerY,
      x: node.x,
      y: node.y,
      hasMoved: false,
    };
  };

  // Global pointer handlers for both node dragging and cable connecting
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      // 1. Cable connecting drag
      const cableMeta = connectingCableRef.current;
      if (cableMeta && svgRef.current) {
        const rect = svgRef.current.getBoundingClientRect();
        const cursorX = ((e.clientX - rect.left) / rect.width) * svgDimensions.width;
        const cursorY = ((e.clientY - rect.top) / rect.height) * svgDimensions.height;

        // Hit-test target nodes (excluding source node)
        const hitTarget = positionedNodesRef.current.find(
          n =>
            n.id !== cableMeta.fromId &&
            Math.abs(cursorX - n.x) <= 78 &&
            Math.abs(cursorY - n.y) <= 32
        );

        cableMeta.hoverTargetId = hitTarget ? hitTarget.id : null;

        setConnectingCable({
          fromId: cableMeta.fromId,
          fromX: cableMeta.fromX,
          fromY: cableMeta.fromY,
          cursorX: hitTarget ? hitTarget.x : cursorX,
          cursorY: hitTarget ? hitTarget.y : cursorY,
          hoverTargetId: cableMeta.hoverTargetId,
        });
        return;
      }

      // 2. Node position drag
      const meta = dragMetaRef.current;
      if (!meta || !svgRef.current) return;

      const dx = e.clientX - meta.startClientX;
      const dy = e.clientY - meta.startClientY;
      if (!meta.hasMoved && Math.hypot(dx, dy) < 5) return;

      const rect = svgRef.current.getBoundingClientRect();
      const rawX = ((e.clientX - rect.left) / rect.width) * svgDimensions.width + meta.offsetX;
      const rawY = ((e.clientY - rect.top) / rect.height) * svgDimensions.height + meta.offsetY;

      const clampedX = Math.round(Math.min(svgDimensions.width - 75, Math.max(75, rawX)));
      const clampedY = Math.round(Math.min(svgDimensions.height - 32, Math.max(32, rawY)));

      meta.hasMoved = true;
      meta.x = clampedX;
      meta.y = clampedY;

      setDraggingNode({ id: meta.id, x: clampedX, y: clampedY });
    };

    const handlePointerUp = () => {
      // 1. Finish cable connect
      const cableMeta = connectingCableRef.current;
      if (cableMeta) {
        connectingCableRef.current = null;
        setConnectingCable(null);

        if (cableMeta.hoverTargetId) {
          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 80);
          createTopologyLink(cableMeta.fromId, cableMeta.hoverTargetId);
        }
        return;
      }

      // 2. Finish node drag
      const meta = dragMetaRef.current;
      if (!meta) return;

      dragMetaRef.current = null;

      if (meta.hasMoved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);

        setCustomPositions(prev => ({
          ...prev,
          [meta.id]: { x: meta.x, y: meta.y },
        }));
      }

      setDraggingNode(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [svgDimensions.width, svgDimensions.height, createTopologyLink]);

  // Keyboard shortcut: Delete/Backspace deletes selected link (when not inside input)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedLink) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        removeTopologyLink(selectedLink.source, selectedLink.target);
      } else if (e.key === 'Escape') {
        setSelectedLink(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedLink, removeTopologyLink]);

  const handleResetLayout = () => {
    setCustomPositions({});
    showToast(
      language === 'th' ? 'รีเซ็ตการจัดวางแล้ว' : 'Layout Reset',
      language === 'th'
        ? 'จัดเรียงแผนผังเครือข่ายกลับสู่ตำแหน่งมาตรฐานเรียบร้อย'
        : 'Topology nodes restored to default layout',
      'info'
    );
  };

  const handleResetLinks = () => {
    if (!canManageNetwork) {
      requireNetworkAdmin(language === 'th' ? 'รีเซ็ตเส้นเชื่อมต่อ' : 'reset network links');
      return;
    }
    setLinkOverrides({ added: [], removed: [] });
    setSelectedLink(null);
    showToast(
      language === 'th' ? 'รีเซ็ตเส้นสายแล้ว' : 'Links Restored',
      language === 'th'
        ? 'คืนค่าเส้นเชื่อมต่อทั้งหมดกลับเป็นค่าเริ่มต้นเรียบร้อย'
        : 'All network links restored to default topology',
      'info'
    );
  };

  const hasCustomLayout = Object.keys(customPositions).length > 0;
  const hasCustomLinks = linkOverrides.added.length > 0 || linkOverrides.removed.length > 0;

  const handleNodeClick = (node: TopologyNode) => {
    if (suppressClickRef.current) return;
    if (node.id === 'NODE-WAN') return;
    setSelectedLink(null);
    setFocusedNodeId(node.id);
  };

  const handleNodeDoubleClick = (node: TopologyNode) => {
    if (suppressClickRef.current) return;
    if (node.id === 'NODE-WAN') return;
    const matched = devices.find(d => d.id === node.id || d.name === node.name);
    if (matched) {
      setSelectedLink(null);
      setFocusedNodeId(matched.id);
      setDetailDeviceId(matched.id);
    }
  };

  const handleOpenEdit = (device: Device) => {
    if (!canManageNetwork) {
      requireNetworkAdmin(language === 'th' ? 'แก้ไขอุปกรณ์' : 'edit devices');
      return;
    }
    setEditDeviceId(device.id);
  };

  const handleOpenDelete = (device: Device) => {
    if (!canManageNetwork) {
      requireNetworkAdmin(language === 'th' ? 'ลบอุปกรณ์' : 'delete devices');
      return;
    }
    setDeviceToDelete(device);
  };

  const handleQuickStatusChange = (device: Device, newStatus: DeviceStatus) => {
    if (!canManageNetwork) {
      requireNetworkAdmin(language === 'th' ? 'เปลี่ยนสถานะอุปกรณ์' : 'change device status');
      return;
    }
    if (device.status === newStatus) return;
    const latency =
      newStatus === 'down'
        ? 0
        : newStatus === 'warning'
        ? Math.max(95, device.responseTime || 120)
        : Math.min(25, Math.max(4, device.responseTime || 12));
    updateDeviceStatus(device.id, newStatus, latency);
    showToast(
      language === 'th' ? 'อัปเดตสถานะอุปกรณ์แล้ว' : 'Device Status Updated',
      `${device.name} → ${
        newStatus === 'up'
          ? language === 'th'
            ? 'ออนไลน์'
            : 'Online'
          : newStatus === 'warning'
          ? language === 'th'
            ? 'แจ้งเตือน'
            : 'Warning'
          : language === 'th'
          ? 'ออฟไลน์'
          : 'Offline'
      }`,
      newStatus === 'down' ? 'error' : newStatus === 'warning' ? 'warning' : 'success'
    );
  };

  const handleLocateOnTopology = (device: Device) => {
    setSelectedLink(null);
    setFocusedNodeId(device.id);
    canvasContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSort = (column: 'name' | 'status' | 'responseTime' | 'ip') => {
    if (sortBy === column) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
  };

  const getNodeIcon = (type: string) => {
    switch (type) {
      case 'Internet':
        return Globe;
      case 'Firewall':
        return Shield;
      case 'Router':
        return Network;
      case 'Switch':
        return Server;
      case 'Access Point':
        return Radio;
      case 'Server':
        return HardDrive;
      default:
        return Cpu;
    }
  };

  const getDeviceListIcon = (type: string) => {
    switch (type) {
      case 'Router':
        return <Layers className="w-4 h-4 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />;
      case 'Switch':
        return <Server className="w-4 h-4 text-zinc-700 dark:text-zinc-300" strokeWidth={1.75} />;
      case 'Access Point':
        return <Radio className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />;
      case 'Server':
        return <HardDrive className="w-4 h-4 text-zinc-700 dark:text-zinc-300" strokeWidth={1.75} />;
      case 'Firewall':
        return <Shield className="w-4 h-4 text-amber-600 dark:text-amber-400" strokeWidth={1.75} />;
      default:
        return <Cpu className="w-4 h-4 text-zinc-600 dark:text-zinc-400" strokeWidth={1.75} />;
    }
  };

  const focusedNodeMeta = focusedNodeId ? topologyNodeById.get(focusedNodeId) : undefined;

  // Connected edges for the currently focused node (for quick unlink inside Selected Node Card)
  const focusedNodeEdges = useMemo(() => {
    if (!focusedNodeId) return [];
    return activeEdges
      .filter(e => e.source === focusedNodeId || e.target === focusedNodeId)
      .map(e => {
        const peerId = e.source === focusedNodeId ? e.target : e.source;
        const peerNode = topologyNodeById.get(peerId);
        const direction = e.source === focusedNodeId ? 'downstream' : 'upstream';
        return {
          ...e,
          peerId,
          peerName: peerNode?.name || peerId,
          direction,
        };
      });
  }, [focusedNodeId, activeEdges, topologyNodeById]);

  // Resolved nodes for selectedLink overlay card
  const selectedLinkInfo = useMemo(() => {
    if (!selectedLink) return null;
    const sourceNode = positionedNodes.find(n => n.id === selectedLink.source);
    const targetNode = positionedNodes.find(n => n.id === selectedLink.target);
    if (!sourceNode || !targetNode) return null;
    return { sourceNode, targetNode };
  }, [selectedLink, positionedNodes]);

  return (
    <div className="space-y-5 pb-12">
      {/* Header & Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Title: Mobile only, on Desktop it is in Header */}
        <div className="lg:hidden">
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-zinc-100 tracking-tight">
              {language === 'th' ? 'แผนผังระบบเครือข่าย' : 'Network Topology'}
            </h2>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              {language === 'th' ? 'อัปเดตอัตโนมัติ' : 'Live Sync'}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2.5 ml-auto lg:ml-0">
          {/* Add Device Button */}
          <button
            onClick={() => {
              if (!canManageNetwork) {
                requireNetworkAdmin(language === 'th' ? 'เพิ่มอุปกรณ์' : 'add device');
                return;
              }
              setIsAddDeviceOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>{language === 'th' ? 'เพิ่มอุปกรณ์' : 'Add Device'}</span>
          </button>

          {/* Refresh Telemetry Button */}
          <button
            onClick={() => refreshMockData()}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            <span>{language === 'th' ? 'อัปเดต' : 'Refresh'}</span>
          </button>

          {/* Canvas Interaction Mode Switcher: Move Nodes / Connect Cables / Lock */}
          <div className="flex items-center rounded-xl border border-[#E4E4E7] dark:border-zinc-800 p-1 bg-white dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setCanvasMode('move')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                canvasMode === 'move'
                  ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B]'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100'
              }`}
              title={language === 'th' ? 'โหมดลากย้ายตำแหน่งอุปกรณ์' : 'Move nodes mode'}
            >
              <Move className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{language === 'th' ? 'ย้ายโหนด' : 'Move'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!canManageNetwork) {
                  requireNetworkAdmin(language === 'th' ? 'ลากเชื่อมต่อสายอุปกรณ์' : 'connect links');
                  return;
                }
                setCanvasMode('connect');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                canvasMode === 'connect'
                  ? 'bg-[#84CC16] text-[#18181B]'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100'
              }`}
              title={
                language === 'th'
                  ? 'ลากจากอุปกรณ์หนึ่งไปยังอีกอุปกรณ์เพื่อต่อสาย'
                  : 'Drag from one device to another to connect'
              }
            >
              <Cable className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{language === 'th' ? 'ลากต่อสาย' : 'Connect'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCanvasMode('lock')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                canvasMode === 'lock'
                  ? 'bg-zinc-200 dark:bg-zinc-700 text-[#18181B] dark:text-zinc-100'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-100'
              }`}
              title={language === 'th' ? 'ล็อกตำแหน่งแผนผัง' : 'Lock canvas'}
            >
              <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">{language === 'th' ? 'ล็อก' : 'Lock'}</span>
            </button>
          </div>

          {/* Highlight Issues Toggle */}
          <button
            onClick={() => setHighlightIssues(prev => !prev)}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
              highlightIssues
                ? 'bg-red-600 text-white border-red-600'
                : 'bg-white dark:bg-zinc-900 border-[#E4E4E7] dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{language === 'th' ? 'ไฮไลต์ปัญหา' : 'Issues'}</span>
          </button>

          {/* Reset Layout Button */}
          {hasCustomLayout && (
            <button
              type="button"
              onClick={handleResetLayout}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
              title={language === 'th' ? 'จัดเรียงอุปกรณ์กลับเป็นผังเริ่มต้น' : 'Reset topology to default layout'}
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
              <span>{language === 'th' ? 'จัดเรียงใหม่' : 'Reset Layout'}</span>
            </button>
          )}

          {/* Reset Custom Links Button */}
          {hasCustomLinks && (
            <button
              type="button"
              onClick={handleResetLinks}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
              title={language === 'th' ? 'คืนค่าเส้นเชื่อมต่อเริ่มต้นทั้งหมด' : 'Restore default links'}
            >
              <Unlink className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" strokeWidth={1.75} />
              <span>{language === 'th' ? 'รีเซ็ตสาย' : 'Reset Links'}</span>
            </button>
          )}

          {/* Zoom controls */}
          <div className="flex items-center rounded-xl border border-[#E4E4E7] dark:border-zinc-800 p-1 bg-white dark:bg-zinc-900">
            <button
              onClick={() => setZoomLevel(z => Math.max(0.6, z - 0.15))}
              className="p-1.5 rounded-lg text-zinc-600 hover:text-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <span className="px-2 font-mono text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 min-w-[44px] text-center tabular-nums">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel(z => Math.min(1.8, z + 0.15))}
              className="p-1.5 rounded-lg text-zinc-600 hover:text-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              className="p-1.5 rounded-lg text-zinc-600 hover:text-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 ml-1 border-l border-[#E4E4E7] dark:border-zinc-800 cursor-pointer transition-colors"
              title="Reset Zoom"
            >
              <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      {/* Search & Multi-Criteria Filter Bar */}
      <div className="p-4 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="md:col-span-4 relative">
            <Search
              className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={e => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={
                language === 'th'
                  ? 'ค้นหาชื่ออุปกรณ์, IP Address, MAC, อาคาร หรือห้อง...'
                  : 'Search device name, IP, MAC, building, room...'
              }
              className="w-full pl-10 pr-8 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/60 text-[#18181B] dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-[#18181B] dark:focus:border-[#84CC16] transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>

          {/* Type Filter */}
          <div className="md:col-span-2">
            <select
              value={selectedType}
              onChange={e => {
                setSelectedType(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/60 text-[#18181B] dark:text-zinc-200 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-[#18181B] dark:focus:border-[#84CC16]"
            >
              <option value="All">{language === 'th' ? 'ทุกประเภทอุปกรณ์' : 'All Types'}</option>
              <option value="Switch">Switch</option>
              <option value="Router">Router</option>
              <option value="Access Point">Access Point</option>
              <option value="Server">Server / Storage</option>
              <option value="Firewall">Firewall</option>
            </select>
          </div>

          {/* Building Filter */}
          <div className="md:col-span-2">
            <select
              value={buildingFilter}
              onChange={e => {
                setBuildingFilter(e.target.value);
                setFloorFilter('All');
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/60 text-[#18181B] dark:text-zinc-200 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-[#18181B] dark:focus:border-[#84CC16]"
            >
              <option value="All">{language === 'th' ? 'ทุกอาคาร' : 'All Buildings'}</option>
              {buildingOptions.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Floor Filter */}
          <div className="md:col-span-2">
            <select
              value={floorFilter}
              onChange={e => {
                setFloorFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/60 text-[#18181B] dark:text-zinc-200 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-[#18181B] dark:focus:border-[#84CC16]"
            >
              <option value="All">{language === 'th' ? 'ทุกชั้น' : 'All Floors'}</option>
              {availableFloors.map(f => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/60 text-[#18181B] dark:text-zinc-200 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-[#18181B] dark:focus:border-[#84CC16]"
            >
              <option value="All">{language === 'th' ? 'ทุกสถานะ' : 'All Status'}</option>
              <option value="up">{language === 'th' ? 'ออนไลน์ (Online)' : 'Online'}</option>
              <option value="warning">{language === 'th' ? 'แจ้งเตือน (Warning)' : 'Warning'}</option>
              <option value="down">{language === 'th' ? 'ออฟไลน์ (Offline)' : 'Offline'}</option>
            </select>
          </div>
        </div>

        {/* Filter Summary & Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E4E7]/70 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
            <span className="tabular-nums">
              {language === 'th'
                ? `แสดง ${filteredDevices.length} จาก ${devices.length} อุปกรณ์ • ${activeEdges.length} เส้นเชื่อมต่อ`
                : `Showing ${filteredDevices.length} of ${devices.length} devices • ${activeEdges.length} links`}
            </span>
          </div>

          {hasActiveFilters && (
            <button
              onClick={resetAllFilters}
              className="text-xs font-semibold text-[#4D7C0F] dark:text-[#A3E635] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{language === 'th' ? 'ล้างตัวกรองทั้งหมด' : 'Reset Filters'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Interactive Diagram Canvas */}
      <div
        ref={canvasContainerRef}
        onClick={() => {
          setFocusedNodeId(null);
          setSelectedLink(null);
        }}
        className={`relative rounded-2xl border bg-white dark:bg-zinc-900 overflow-hidden min-h-[580px] p-6 flex items-center justify-center transition-colors ${
          canvasMode === 'connect'
            ? 'border-[#84CC16] ring-1 ring-[#84CC16]/30'
            : 'border-[#E4E4E7] dark:border-zinc-800'
        }`}
      >
        {/* Subtle grid pattern background */}
        <div
          className="absolute inset-0 opacity-60 dark:opacity-30 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(${isDarkMode ? '#3f3f46' : '#d4d4d8'} 1px, transparent 1px)`,
            backgroundSize: '26px 26px',
          }}
        />

        {/* Scaled Topology Area */}
        <div
          className={`relative w-full max-w-5xl aspect-[16/10] transition-transform duration-200 select-none ${
            draggingNode
              ? 'cursor-grabbing'
              : connectingCable || canvasMode === 'connect'
              ? 'cursor-crosshair'
              : ''
          }`}
          style={{ transform: `scale(${zoomLevel})` }}
        >
          <svg
            ref={svgRef}
            className="w-full h-full overflow-visible"
            viewBox={`0 0 ${svgDimensions.width} ${svgDimensions.height}`}
          >
            <defs>
              <linearGradient id="linkGradientUp" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#84CC16" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.85" />
              </linearGradient>
            </defs>

            {/* Precision Alignment Guides while dragging a node */}
            {draggingNode && (
              <g className="pointer-events-none">
                <line
                  x1={draggingNode.x}
                  y1={0}
                  x2={draggingNode.x}
                  y2={svgDimensions.height}
                  stroke="#84CC16"
                  strokeWidth="1.25"
                  strokeDasharray="5 4"
                  strokeOpacity="0.7"
                />
                <line
                  x1={0}
                  y1={draggingNode.y}
                  x2={svgDimensions.width}
                  y2={draggingNode.y}
                  stroke="#84CC16"
                  strokeWidth="1.25"
                  strokeDasharray="5 4"
                  strokeOpacity="0.7"
                />
              </g>
            )}

            {/* Connection Lines (Clickable to Select / Delete) */}
            {activeEdges.map(edge => {
              const parent = positionedNodes.find(n => n.id === edge.source);
              const node = positionedNodes.find(n => n.id === edge.target);
              if (!parent || !node) return null;

              const edgeKey = makeEdgeKey(edge.source, edge.target);
              const isLinkBroken = node.status === 'down' || parent.status === 'down';
              const isLinkWarning = node.status === 'warning' || parent.status === 'warning';
              const isLinkDragging = draggingNode?.id === node.id || draggingNode?.id === parent.id;
              const isLinkFocused = focusedNodeId === node.id || focusedNodeId === parent.id;
              const isLinkSelected =
                selectedLink &&
                ((selectedLink.source === edge.source && selectedLink.target === edge.target) ||
                  (selectedLink.source === edge.target && selectedLink.target === edge.source));
              const isLinkHovered = hoveredLinkKey === edgeKey;

              const isNodeMatched = node.id === 'NODE-WAN' || matchedDeviceIds.has(node.id);
              const isParentMatched = parent.id === 'NODE-WAN' || matchedDeviceIds.has(parent.id);
              const isFilteredOut = hasActiveFilters && !isNodeMatched && !isParentMatched;

              const baseOpacity = isLinkSelected || isLinkHovered
                ? 1
                : isFilteredOut
                ? 0.14
                : highlightIssues && !isLinkBroken && !isLinkWarning
                ? 0.15
                : isDarkMode
                ? 0.85
                : 0.92;

              const midX = (parent.x + node.x) / 2;
              const midY = (parent.y + node.y) / 2;

              return (
                <g
                  key={`link-${edgeKey}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredLinkKey(edgeKey)}
                  onMouseLeave={() => setHoveredLinkKey(prev => (prev === edgeKey ? null : prev))}
                  onClick={e => {
                    e.stopPropagation();
                    setFocusedNodeId(null);
                    setSelectedLink({ source: edge.source, target: edge.target });
                  }}
                >
                  {/* Generous invisible hit area for effortless clicking */}
                  <path
                    d={`M ${parent.x} ${parent.y} L ${node.x} ${node.y}`}
                    stroke="transparent"
                    strokeWidth={14}
                    fill="none"
                  />

                  {/* Visible Line */}
                  <path
                    d={`M ${parent.x} ${parent.y} L ${node.x} ${node.y}`}
                    stroke={
                      isLinkSelected
                        ? '#ef4444'
                        : isLinkDragging || isLinkFocused || isLinkHovered
                        ? '#84CC16'
                        : isLinkBroken
                        ? '#ef4444'
                        : isLinkWarning
                        ? '#f59e0b'
                        : isDarkMode
                        ? '#52525b'
                        : '#a1a1aa'
                    }
                    strokeWidth={
                      isLinkSelected
                        ? 3.25
                        : isLinkDragging || isLinkFocused || isLinkHovered
                        ? 2.75
                        : isLinkBroken
                        ? 1.75
                        : 2
                    }
                    strokeDasharray={
                      isLinkSelected
                        ? undefined
                        : isLinkBroken
                        ? '6 6'
                        : isLinkWarning
                        ? '4 4'
                        : 'none'
                    }
                    strokeOpacity={baseOpacity}
                    fill="none"
                    strokeLinecap="round"
                  />

                  {/* Active flow animation */}
                  {!isLinkBroken &&
                    !isLinkDragging &&
                    !isFilteredOut &&
                    !isLinkSelected &&
                    (!highlightIssues || isLinkWarning) && (
                      <circle r="3" fill={isLinkWarning ? '#f59e0b' : '#84CC16'} className="pointer-events-none">
                        <animateMotion
                          path={`M ${parent.x} ${parent.y} L ${node.x} ${node.y}`}
                          dur="3s"
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}

                  {/* Inline Red Delete Badge on Midpoint when Link is Selected */}
                  {isLinkSelected && (
                    <g
                      transform={`translate(${midX}, ${midY})`}
                      onClick={e => {
                        e.stopPropagation();
                        removeTopologyLink(edge.source, edge.target);
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        r="11"
                        fill="#dc2626"
                        stroke={isDarkMode ? '#18181b' : '#ffffff'}
                        strokeWidth="2"
                      />
                      <line x1="-3.5" y1="-3.5" x2="3.5" y2="3.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
                      <line x1="3.5" y1="-3.5" x2="-3.5" y2="3.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
                    </g>
                  )}
                </g>
              );
            })}

            {/* Live Rubber-Band Cable while Dragging a New Connection */}
            {connectingCable && (
              <g className="pointer-events-none">
                <line
                  x1={connectingCable.fromX}
                  y1={connectingCable.fromY}
                  x2={connectingCable.cursorX}
                  y2={connectingCable.cursorY}
                  stroke="#84CC16"
                  strokeWidth="2.75"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                />
                <circle cx={connectingCable.fromX} cy={connectingCable.fromY} r="4.5" fill="#84CC16" />
                <circle
                  cx={connectingCable.cursorX}
                  cy={connectingCable.cursorY}
                  r={connectingCable.hoverTargetId ? 7 : 5}
                  fill="#84CC16"
                  fillOpacity={connectingCable.hoverTargetId ? 0.35 : 0.85}
                  stroke="#84CC16"
                  strokeWidth="2"
                />
              </g>
            )}

            {/* Nodes Render */}
            {positionedNodes.map(node => {
              const Icon = getNodeIcon(node.type);
              const isProblematic = node.status !== 'up';
              const isDraggingThis = draggingNode?.id === node.id;
              const isFocusedThis = focusedNodeId === node.id;
              const isMatchedByFilter = node.id === 'NODE-WAN' || matchedDeviceIds.has(node.id);
              const isCableSource = connectingCable?.fromId === node.id;
              const isCableTarget = connectingCable?.hoverTargetId === node.id;

              const isDimmed =
                !isCableSource &&
                !isCableTarget &&
                ((highlightIssues && !isProblematic) ||
                  (hasActiveFilters && !isMatchedByFilter && !isFocusedThis));

              const showPortHandles =
                canvasMode !== 'lock' &&
                !draggingNode &&
                (canvasMode === 'connect' || isFocusedThis || isCableSource || isCableTarget);

              return (
                <g
                  key={`node-elem-${node.id}`}
                  transform={`translate(${node.x}, ${node.y})`}
                  className={`group touch-none ${
                    isDraggingThis
                      ? 'cursor-grabbing'
                      : canvasMode === 'connect'
                      ? 'cursor-crosshair'
                      : canvasMode === 'move'
                      ? 'cursor-grab'
                      : 'cursor-pointer'
                  }`}
                  onPointerDown={e => handleNodePointerDown(e, node)}
                  onClick={e => {
                    e.stopPropagation();
                    handleNodeClick(node);
                  }}
                  onDoubleClick={e => {
                    e.stopPropagation();
                    handleNodeDoubleClick(node);
                  }}
                  opacity={isDimmed ? 0.22 : 1}
                >
                  {/* Active Drag / Focused / Cable Target / Problematic Halo */}
                  {(isProblematic ||
                    isDraggingThis ||
                    isFocusedThis ||
                    isCableSource ||
                    isCableTarget ||
                    (hasActiveFilters && isMatchedByFilter && node.id !== 'NODE-WAN')) && (
                    <rect
                      x="-74"
                      y="-28"
                      width="148"
                      height="56"
                      rx="14"
                      fill={
                        isDraggingThis || isFocusedThis || isCableSource || isCableTarget
                          ? '#84CC16'
                          : 'none'
                      }
                      fillOpacity={isCableTarget ? 0.18 : isDraggingThis || isFocusedThis || isCableSource ? 0.1 : 0}
                      stroke={
                        isDraggingThis || isFocusedThis || isCableSource || isCableTarget
                          ? '#84CC16'
                          : node.status === 'down'
                          ? '#ef4444'
                          : node.status === 'warning'
                          ? '#f59e0b'
                          : '#84CC16'
                      }
                      strokeWidth={isCableTarget ? '3' : isDraggingThis || isFocusedThis || isCableSource ? '2.25' : '1.5'}
                      strokeDasharray={
                        isDraggingThis || isFocusedThis || isCableSource || isCableTarget ? undefined : '4 3'
                      }
                    />
                  )}

                  {/* Main Node Box */}
                  <rect
                    x="-70"
                    y="-24"
                    width="140"
                    height="48"
                    rx="10"
                    fill={isDarkMode ? '#18181b' : '#ffffff'}
                    stroke={
                      isDraggingThis || isFocusedThis || isCableSource || isCableTarget
                        ? '#84CC16'
                        : node.status === 'down'
                        ? '#ef4444'
                        : node.status === 'warning'
                        ? '#f59e0b'
                        : isDarkMode
                        ? '#3f3f46'
                        : '#d4d4d8'
                    }
                    strokeWidth={
                      isDraggingThis || isFocusedThis || isCableSource || isCableTarget || isProblematic
                        ? 2
                        : 1.5
                    }
                    className="group-hover:stroke-[#84CC16] transition-colors"
                  />

                  {/* Icon Box */}
                  <g transform="translate(-58, -12)">
                    <rect
                      x="0"
                      y="0"
                      width="24"
                      height="24"
                      rx="7"
                      fill={
                        node.status === 'down'
                          ? isDarkMode
                            ? '#450a0a'
                            : '#fef2f2'
                          : node.status === 'warning'
                          ? isDarkMode
                            ? '#451a03'
                            : '#fffbeb'
                          : isDarkMode
                          ? '#27272a'
                          : '#f6f7f9'
                      }
                    />
                    <foreignObject x="4" y="4" width="16" height="16">
                      <div className="w-full h-full flex items-center justify-center">
                        <Icon
                          className={`w-3.5 h-3.5 ${
                            node.status === 'down'
                              ? 'text-red-600 dark:text-red-400'
                              : node.status === 'warning'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#4D7C0F] dark:text-[#A3E635]'
                          }`}
                          strokeWidth={1.75}
                        />
                      </div>
                    </foreignObject>
                  </g>

                  {/* Node Label Text */}
                  <text
                    x="-28"
                    y="-3"
                    fill={isDarkMode ? '#f4f4f5' : '#18181b'}
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="sans-serif"
                    className="truncate"
                  >
                    {node.name.length > 15 ? `${node.name.slice(0, 14)}…` : node.name}
                  </text>

                  {/* IP Sub-label */}
                  <text
                    x="-28"
                    y="12"
                    fill={isDarkMode ? '#a1a1aa' : '#71717a'}
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {node.ip}
                  </text>

                  {/* Status Indicator Dot */}
                  <circle
                    cx="58"
                    cy="-12"
                    r="4"
                    fill={
                      node.status === 'up'
                        ? '#10b981'
                        : node.status === 'warning'
                        ? '#f59e0b'
                        : '#ef4444'
                    }
                  />

                  {/* Draggable Connection Port Handles (Top & Bottom — always usable on hover or in Connect mode) */}
                  {canvasMode !== 'lock' && !draggingNode && (
                    <>
                      {/* Bottom Port Handle */}
                      <g
                        transform="translate(0, 24)"
                        onPointerDown={e => startConnectingFromNode(e, node, node.x, node.y + 24)}
                        onClick={e => e.stopPropagation()}
                        className={`cursor-crosshair transition-opacity ${
                          showPortHandles ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        <circle r="9" fill="transparent" />
                        <circle
                          r="4.5"
                          fill="#84CC16"
                          stroke={isDarkMode ? '#18181b' : '#ffffff'}
                          strokeWidth="1.75"
                        />
                        <title>
                          {language === 'th'
                            ? 'ลากจากจุดนี้ไปต่อกับอุปกรณ์อื่น'
                            : 'Drag to connect to another device'}
                        </title>
                      </g>

                      {/* Top Port Handle (not needed on root WAN node) */}
                      {node.id !== 'NODE-WAN' && (
                        <g
                          transform="translate(0, -24)"
                          onPointerDown={e => startConnectingFromNode(e, node, node.x, node.y - 24)}
                          onClick={e => e.stopPropagation()}
                          className={`cursor-crosshair transition-opacity ${
                            showPortHandles ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <circle r="9" fill="transparent" />
                          <circle
                            r="4.5"
                            fill="#84CC16"
                            stroke={isDarkMode ? '#18181b' : '#ffffff'}
                            strokeWidth="1.75"
                          />
                          <title>
                            {language === 'th'
                              ? 'ลากจากจุดนี้ไปต่อกับอุปกรณ์อื่น'
                              : 'Drag to connect to another device'}
                          </title>
                        </g>
                      )}
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Link Quick Action Card (Overlay Top-Right) */}
        {selectedLinkInfo && !focusedDevice && (
          <div
            onClick={e => e.stopPropagation()}
            className="absolute top-4 right-4 z-20 w-[310px] max-w-[calc(100%-2rem)] rounded-2xl border border-[#E4E4E7] dark:border-zinc-700 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm p-4 space-y-3 shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#ECFCCB] dark:bg-[#84CC16]/15 flex items-center justify-center shrink-0">
                  <Cable className="w-4 h-4 text-[#4D7C0F] dark:text-[#A3E635]" strokeWidth={1.75} />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#18181B] dark:text-zinc-100">
                    {language === 'th' ? 'เส้นเชื่อมต่อเครือข่าย' : 'Network Link'}
                  </h4>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {language === 'th' ? 'คลิกปุ่มด้านล่างเพื่อลบเส้นนี้' : 'Click below to remove this link'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedLink(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-700 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-500">
                  {language === 'th' ? 'ต้นทาง:' : 'From:'}
                </span>
                <span className="font-bold text-[#18181B] dark:text-zinc-100 truncate">
                  {selectedLinkInfo.sourceNode.name}
                </span>
              </div>
              <div className="flex justify-center">
                <ArrowRight className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#A3E635] rotate-90" strokeWidth={2} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-500">
                  {language === 'th' ? 'ปลายทาง:' : 'To:'}
                </span>
                <span className="font-bold text-[#18181B] dark:text-zinc-100 truncate">
                  {selectedLinkInfo.targetNode.name}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                removeTopologyLink(selectedLinkInfo.sourceNode.id, selectedLinkInfo.targetNode.id)
              }
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
            >
              <Unlink className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{language === 'th' ? 'ลบเส้นเชื่อมต่อนี้' : 'Delete This Link'}</span>
            </button>
          </div>
        )}

        {/* Selected Node Quick Control & Action Card (Overlay Top-Right) */}
        {focusedDevice && (
          <div
            onClick={e => e.stopPropagation()}
            className="absolute top-4 right-4 z-20 w-[330px] max-w-[calc(100%-2rem)] max-h-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-[#E4E4E7] dark:border-zinc-700 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm p-4 space-y-3 shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F6F7F9] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                    {focusedDevice.type}
                  </span>
                  <StatusBadge status={focusedNodeMeta?.status || focusedDevice.status} size="sm" />
                </div>
                <h4 className="text-sm font-bold text-[#18181B] dark:text-zinc-100 truncate mt-1.5">
                  {focusedDevice.name}
                </h4>
                <p className="text-[11px] font-mono text-[#4D7C0F] dark:text-[#A3E635] tabular-nums">
                  {focusedDevice.ipAddress}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {focusedDevice.building} • {focusedDevice.floor}
                  {focusedDevice.location ? ` (${focusedDevice.location})` : ''}
                </p>
              </div>
              <button
                onClick={() => setFocusedNodeId(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                title={language === 'th' ? 'ปิดแถบควบคุม' : 'Close panel'}
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Cascading Outage Note */}
            {focusedNodeMeta?.isCascadedDown && (
              <div className="px-2.5 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-[11px] text-red-700 dark:text-red-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>
                  {language === 'th'
                    ? 'ออฟไลน์ตามอุปกรณ์ต้นทาง (Cascading Outage)'
                    : 'Offline due to upstream parent outage'}
                </span>
              </div>
            )}

            {/* Quick Status Switcher */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                <Power className="w-3 h-3" strokeWidth={1.75} />
                {language === 'th' ? 'ปรับสถานะด่วน' : 'Quick Status'}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQuickStatusChange(focusedDevice, 'up')}
                  className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                    focusedDevice.status === 'up'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-[#F6F7F9] dark:bg-zinc-800 border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-emerald-400'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
                  <span>Online</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickStatusChange(focusedDevice, 'warning')}
                  className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                    focusedDevice.status === 'warning'
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-[#F6F7F9] dark:bg-zinc-800 border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-amber-400'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" strokeWidth={1.75} />
                  <span>Warning</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickStatusChange(focusedDevice, 'down')}
                  className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                    focusedDevice.status === 'down'
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-[#F6F7F9] dark:bg-zinc-800 border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-red-400'
                  }`}
                >
                  <XCircle className="w-3 h-3" strokeWidth={1.75} />
                  <span>Offline</span>
                </button>
              </div>
            </div>

            {/* Connected Links List with Unlink Button */}
            <div className="space-y-1.5 pt-2 border-t border-[#E4E4E7]/80 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <Cable className="w-3 h-3" strokeWidth={1.75} />
                  {language === 'th'
                    ? `สายเชื่อมต่อ (${focusedNodeEdges.length})`
                    : `Connected Links (${focusedNodeEdges.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (!canManageNetwork) {
                      requireNetworkAdmin(language === 'th' ? 'ลากเชื่อมต่อสายอุปกรณ์' : 'connect links');
                      return;
                    }
                    setCanvasMode('connect');
                    showToast(
                      language === 'th' ? 'โหมดลากต่อสายเปิดแล้ว' : 'Connect Mode Active',
                      language === 'th'
                        ? 'ลากจากอุปกรณ์นี้ไปยังอุปกรณ์ปลายทางเพื่อต่อสาย'
                        : 'Drag from this device to another device to link',
                      'info'
                    );
                  }}
                  className="text-[11px] font-semibold text-[#4D7C0F] dark:text-[#A3E635] hover:underline cursor-pointer"
                >
                  + {language === 'th' ? 'ลากต่อสาย' : 'Connect'}
                </button>
              </div>

              {focusedNodeEdges.length === 0 ? (
                <p className="text-[11px] text-zinc-400 py-1">
                  {language === 'th'
                    ? 'ยังไม่มีสายเชื่อมต่อ ลากจุดสีเขียวบนโหนดเพื่อต่อสาย'
                    : 'No links yet. Drag green dot on node to connect.'}
                </p>
              ) : (
                <div className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
                  {focusedNodeEdges.map(edge => (
                    <div
                      key={`node-link-${edge.source}-${edge.target}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/70 text-[11px]"
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="text-[10px] font-medium text-zinc-400 shrink-0">
                          {edge.direction === 'upstream'
                            ? language === 'th'
                              ? 'ต้นทาง:'
                              : 'Up:'
                            : language === 'th'
                            ? 'ปลายทาง:'
                            : 'Down:'}
                        </span>
                        <span className="font-semibold text-[#18181B] dark:text-zinc-200 truncate">
                          {edge.peerName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeTopologyLink(edge.source, edge.target)}
                        className="p-1 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors cursor-pointer shrink-0"
                        title={language === 'th' ? 'ลบเส้นเชื่อมต่อนี้' : 'Delete link'}
                      >
                        <Unlink className="w-3 h-3" strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action Buttons: Details / Edit / Delete Device */}
            <div className="flex items-center gap-2 pt-2 border-t border-[#E4E4E7]/80 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setDetailDeviceId(focusedDevice.id)}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'th' ? 'รายละเอียด' : 'Details'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenEdit(focusedDevice)}
                className="flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-[#84CC16] transition-colors cursor-pointer"
                title={language === 'th' ? 'แก้ไขข้อมูลอุปกรณ์' : 'Edit device'}
              >
                <Edit className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'th' ? 'แก้ไข' : 'Edit'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenDelete(focusedDevice)}
                className="flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                title={language === 'th' ? 'ลบอุปกรณ์นี้ทิ้ง' : 'Delete device'}
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'th' ? 'ลบ' : 'Delete'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Legend Overlay at Bottom */}
        <div className="absolute bottom-4 left-4 px-3.5 py-2.5 rounded-xl bg-white/95 dark:bg-zinc-900/95 border border-[#E4E4E7] dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 flex flex-wrap items-center gap-4 transition-colors">
          <span className="font-semibold uppercase tracking-wider text-[10px] text-zinc-500 dark:text-zinc-400">
            Legend:
          </span>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-[11px] font-medium">Online (10G/1G)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span className="text-[11px] font-medium">Warning</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span className="text-[11px] font-medium">Offline</span>
          </div>
        </div>

        {/* Interactive Tip */}
        <div className="absolute top-4 left-4 hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/95 dark:bg-zinc-900/95 border border-[#E4E4E7] dark:border-zinc-800 text-[11px] font-medium text-zinc-600 dark:text-zinc-400 transition-colors">
          <Info className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
          <span>
            {canvasMode === 'connect'
              ? language === 'th'
                ? 'โหมดต่อสาย: ลากจากอุปกรณ์หนึ่งไปยังอีกอุปกรณ์เพื่อต่อเส้น • คลิกที่เส้นเพื่อลบ'
                : 'Connect Mode: Drag between devices to link • Click any link to delete'
              : canvasMode === 'move'
              ? language === 'th'
                ? 'ลากโหนดเพื่อย้าย • ลากจุดสีเขียวบนโหนดเพื่อต่อสาย • คลิกที่เส้นเพื่อลบ'
                : 'Drag node to move • Drag green dot to connect • Click line to delete'
              : language === 'th'
              ? 'คลิกที่โหนดเพื่อแก้ไข/ลบ • คลิกที่เส้นเพื่อลบสาย'
              : 'Click node to edit/delete • Click line to remove link'}
          </span>
        </div>
      </div>

      {/* Synchronized Device Management Panel (Full Parity with อุปกรณ์ & APs) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#18181B] dark:text-zinc-100">
              {language === 'th' ? 'จัดการอุปกรณ์ในแผนผัง' : 'Devices in Topology'}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {language === 'th'
                ? 'แก้ไขข้อมูล ปรับสถานะ เพิ่ม หรือลบอุปกรณ์ได้โดยตรง แผนผังด้านบนจะอัปเดตทันที'
                : 'Edit, toggle status, add, or remove devices directly — topology updates live'}
            </p>
          </div>

          {/* Table / Grid View Toggle */}
          <div className="flex items-center rounded-xl border border-[#E4E4E7] dark:border-zinc-800 p-1 bg-white dark:bg-zinc-900 self-start sm:self-auto">
            <button
              onClick={() => setListViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                listViewMode === 'table'
                  ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B]'
                  : 'text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-200'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{language === 'th' ? 'ตาราง' : 'Table'}</span>
            </button>
            <button
              onClick={() => setListViewMode('grid')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                listViewMode === 'grid'
                  ? 'bg-[#18181B] dark:bg-zinc-100 text-white dark:text-[#18181B]'
                  : 'text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{language === 'th' ? 'การ์ด' : 'Grid'}</span>
            </button>
          </div>
        </div>

        {filteredDevices.length === 0 ? (
          <div className="p-10 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center space-y-2">
            <p className="text-sm font-semibold text-[#18181B] dark:text-zinc-100">
              {language === 'th' ? 'ไม่พบอุปกรณ์ที่ตรงกับเงื่อนไข' : 'No matching devices found'}
            </p>
            <button
              onClick={resetAllFilters}
              className="text-xs font-semibold text-[#4D7C0F] dark:text-[#A3E635] hover:underline cursor-pointer"
            >
              {language === 'th' ? 'ล้างตัวกรองเพื่อแสดงทั้งหมด' : 'Reset filters to view all'}
            </button>
          </div>
        ) : listViewMode === 'table' ? (
          <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-800/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4">
                      <button
                        onClick={() => handleSort('name')}
                        className="flex items-center gap-1 hover:text-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
                      >
                        <span>{language === 'th' ? 'อุปกรณ์' : 'Device'}</span>
                        <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                      </button>
                    </th>
                    <th className="py-3 px-4">
                      <button
                        onClick={() => handleSort('ip')}
                        className="flex items-center gap-1 hover:text-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
                      >
                        <span>IP Address</span>
                        <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                      </button>
                    </th>
                    <th className="py-3 px-4">{language === 'th' ? 'สถานที่ติดตั้ง' : 'Location'}</th>
                    <th className="py-3 px-4">
                      <button
                        onClick={() => handleSort('status')}
                        className="flex items-center gap-1 hover:text-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
                      >
                        <span>{language === 'th' ? 'สถานะ' : 'Status'}</span>
                        <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                      </button>
                    </th>
                    <th className="py-3 px-4">
                      <button
                        onClick={() => handleSort('responseTime')}
                        className="flex items-center gap-1 hover:text-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
                      >
                        <span>{language === 'th' ? 'เวลาตอบสนอง / Uptime' : 'Latency / Uptime'}</span>
                        <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">{language === 'th' ? 'จัดการ' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800 text-xs">
                  {paginatedDevices.map(device => {
                    const nodeMeta = topologyNodeById.get(device.id);
                    const effectiveStatus = nodeMeta?.status || device.status;
                    const isSelectedRow = focusedNodeId === device.id;

                    return (
                      <tr
                        key={device.id}
                        onClick={() => {
                          setSelectedLink(null);
                          setFocusedNodeId(device.id);
                        }}
                        className={`transition-colors cursor-pointer ${
                          isSelectedRow
                            ? 'bg-[#ECFCCB]/40 dark:bg-[#84CC16]/10'
                            : 'hover:bg-[#F6F7F9]/80 dark:hover:bg-zinc-800/40'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800 border border-[#E4E4E7] dark:border-zinc-700 flex items-center justify-center shrink-0">
                              {getDeviceListIcon(device.type)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-[#18181B] dark:text-zinc-100 truncate">
                                {device.name}
                              </div>
                              <div className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                                <span>{device.type}</span>
                                <span>•</span>
                                <span className="font-mono">{device.macAddress}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-[#4D7C0F] dark:text-[#A3E635] tabular-nums whitespace-nowrap">
                          {device.ipAddress}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#18181B] dark:text-zinc-200 truncate max-w-[200px]">
                            {device.building} • {device.floor}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate max-w-[200px]">
                            {device.location}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={effectiveStatus} size="sm" />
                            {nodeMeta?.isCascadedDown && (
                              <span className="text-[10px] font-medium text-red-500 dark:text-red-400">
                                {language === 'th' ? 'ต้นทางออฟไลน์' : 'Upstream down'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-[#18181B] dark:text-zinc-200">
                            {effectiveStatus === 'down' ? 'Timeout' : `${device.responseTime} ms`}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {formatDeviceUptimePercent(device)} ({formatDeviceUptime(device)})
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div
                            className="flex items-center justify-end gap-1.5"
                            onClick={e => e.stopPropagation()}
                          >
                            {/* Locate on Topology */}
                            <button
                              onClick={() => handleLocateOnTopology(device)}
                              title={language === 'th' ? 'ชี้ตำแหน่งบนแผนผัง' : 'Locate on topology'}
                              className="p-1.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-[#4D7C0F] hover:border-[#84CC16] dark:hover:text-[#A3E635] transition-colors cursor-pointer"
                            >
                              <Crosshair className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>

                            {/* Details */}
                            <button
                              onClick={() => setDetailDeviceId(device.id)}
                              title={language === 'th' ? 'ดูรายละเอียดและสถานะพอร์ตเชิงลึก' : 'View full details'}
                              className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>{language === 'th' ? 'รายละเอียด' : 'Details'}</span>
                            </button>

                            {/* Edit */}
                            <button
                              onClick={() => handleOpenEdit(device)}
                              title={language === 'th' ? 'แก้ไขข้อมูลอุปกรณ์' : 'Edit device'}
                              className="p-1.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-[#18181B] hover:border-zinc-400 dark:hover:text-zinc-100 transition-colors cursor-pointer"
                            >
                              <Edit className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>

                            {/* Delete */}
                            <button
                              onClick={() => handleOpenDelete(device)}
                              title={language === 'th' ? 'ลบอุปกรณ์ออกจากระบบ' : 'Delete device'}
                              className="p-1.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-red-600 hover:border-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* CARD GRID VIEW */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {paginatedDevices.map(device => {
              const nodeMeta = topologyNodeById.get(device.id);
              const effectiveStatus = nodeMeta?.status || device.status;
              const isSelectedCard = focusedNodeId === device.id;

              return (
                <div
                  key={device.id}
                  onClick={() => setDetailDeviceId(device.id)}
                  className={`p-5 rounded-2xl border bg-white dark:bg-zinc-900 hover:border-[#84CC16] dark:hover:border-[#84CC16] cursor-pointer transition-all flex flex-col justify-between group ${
                    isSelectedCard
                      ? 'border-[#84CC16] ring-1 ring-[#84CC16]/40'
                      : 'border-[#E4E4E7] dark:border-zinc-800'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F6F7F9] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                        {device.type}
                      </span>
                      <StatusBadge status={effectiveStatus} size="sm" />
                    </div>

                    <h4 className="text-sm font-bold text-[#18181B] dark:text-zinc-100 truncate group-hover:text-[#4D7C0F] dark:group-hover:text-[#A3E635] transition-colors">
                      {device.name}
                    </h4>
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
                  </div>

                  <div
                    className="mt-4 pt-3 border-t border-[#E4E4E7]/70 dark:border-zinc-800 flex items-center justify-between"
                    onClick={e => e.stopPropagation()}
                  >
                    <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                      {effectiveStatus === 'down' ? 'Timeout' : `${device.responseTime} ms`}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleLocateOnTopology(device)}
                        title={language === 'th' ? 'ชี้ตำแหน่งบนแผนผัง' : 'Locate on topology'}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-[#4D7C0F] dark:hover:text-[#A3E635] hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        onClick={() => handleOpenEdit(device)}
                        title={language === 'th' ? 'แก้ไขอุปกรณ์' : 'Edit Device'}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-[#18181B] dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        onClick={() => handleOpenDelete(device)}
                        title={language === 'th' ? 'ลบอุปกรณ์' : 'Delete Device'}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-zinc-500 tabular-nums">
              {language === 'th' ? 'หน้า' : 'Page'} {safePage} / {totalPages} ({filteredDevices.length}{' '}
              {language === 'th' ? 'อุปกรณ์' : 'total'})
            </span>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={safePage === 1}
                className="p-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={safePage === totalPages}
                className="p-2 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Device Detail Modal */}
      {activeNodeModalDevice && (
        <DeviceDetailModal
          device={activeNodeModalDevice}
          isOpen={Boolean(activeNodeModalDevice)}
          onClose={() => setDetailDeviceId(null)}
        />
      )}

      {/* Add Device Modal */}
      {isAddDeviceOpen && (
        <AddDeviceModal
          isOpen={isAddDeviceOpen}
          onClose={() => setIsAddDeviceOpen(false)}
        />
      )}

      {/* Edit Device Modal */}
      {deviceToEdit && (
        <EditDeviceModal
          isOpen={Boolean(deviceToEdit)}
          onClose={() => setEditDeviceId(null)}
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
                <p className="text-xs font-mono text-zinc-500">{deviceToDelete.id}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-700 text-xs space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">{language === 'th' ? 'ชื่ออุปกรณ์:' : 'Name:'}</span>
                <span className="font-semibold text-[#18181B] dark:text-zinc-100">
                  {deviceToDelete.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">{language === 'th' ? 'ประเภท:' : 'Type:'}</span>
                <span className="text-zinc-700 dark:text-zinc-300">{deviceToDelete.type}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">IP Address:</span>
                <span className="font-mono text-[#18181B] dark:text-zinc-200">
                  {deviceToDelete.ipAddress}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">{language === 'th' ? 'สถานที่:' : 'Location:'}</span>
                <span className="text-zinc-700 dark:text-zinc-300">
                  {deviceToDelete.building} • {deviceToDelete.location}
                </span>
              </div>
            </div>

            <p className="text-xs text-red-600 dark:text-red-400 leading-relaxed">
              {language === 'th'
                ? 'คำเตือน: อุปกรณ์จะถูกถอดออกจากแผนผัง ระบบเฝ้าระวัง และแปลน Heat Map โดยทันที'
                : 'Warning: This device will be immediately removed from the topology, NOC monitoring, and Heat Map.'}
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
                  const removedId = deviceToDelete.id;
                  deleteDevice(removedId);
                  setLinkOverrides(prev => ({
                    added: prev.added.filter(
                      a => a.source !== removedId && a.target !== removedId
                    ),
                    removed: prev.removed.filter(
                      k => !k.startsWith(`${removedId}->`) && !k.endsWith(`->${removedId}`)
                    ),
                  }));
                  if (focusedNodeId === removedId) setFocusedNodeId(null);
                  if (detailDeviceId === removedId) setDetailDeviceId(null);
                  if (editDeviceId === removedId) setEditDeviceId(null);
                  if (
                    selectedLink &&
                    (selectedLink.source === removedId || selectedLink.target === removedId)
                  ) {
                    setSelectedLink(null);
                  }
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
