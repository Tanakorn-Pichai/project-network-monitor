import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Device, DeviceType } from '../../types';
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
  CheckCircle2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { DeviceDetailModal } from '../devices/DeviceDetailModal';
import { AddDeviceModal } from '../devices/AddDeviceModal';

interface TopologyNode {
  id: string;
  name: string;
  type: DeviceType | 'Internet';
  ip: string;
  layer: 'wan' | 'core' | 'dist' | 'edge';
  x: number;
  y: number;
  status: 'up' | 'down' | 'warning';
  connectedTo: string[]; // parent node IDs
}

export const TopologyView: React.FC = () => {
  const { devices, language, isDarkMode, canManageNetwork, requireNetworkAdmin } = useApp();

  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [highlightIssues, setHighlightIssues] = useState<boolean>(false);
  const [selectedType, setSelectedType] = useState<string>('All');
  const [activeNodeModalDevice, setActiveNodeModalDevice] = useState<Device | null>(null);
  const [isAddDeviceOpen, setIsAddDeviceOpen] = useState<boolean>(false);

  // Dynamically map all devices to visual topology coordinates and connections
  const topologyNodes: TopologyNode[] = useMemo(() => {
    const nodes: TopologyNode[] = [];

    // 1. Internet / WAN Gateway (Root)
    const wanNode: TopologyNode = {
      id: 'NODE-WAN',
      name: 'UniNet / KMUTNB Gateway',
      type: 'Internet',
      ip: '202.44.32.1',
      layer: 'wan',
      x: 500,
      y: 45,
      status: 'up',
      connectedTo: [],
    };
    nodes.push(wanNode);

    // Group devices by type and roles
    const firewalls = devices.filter(d => d.type === 'Firewall');
    const routers = devices.filter(d => d.type === 'Router');
    const allSwitches = devices.filter(d => d.type === 'Switch');

    // Separate core switches vs distribution switches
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

    // 2. Firewalls (Layer: wan, y: 135) - connected to NODE-WAN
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
          connectedTo: ['NODE-WAN'],
        });
      });
    }

    // 3. Routers (Layer: core, y: 225) - connected to primary firewall or NODE-WAN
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
          connectedTo: [primaryFwId],
        });
      });
    }

    // 4. Core Switches (Layer: core, y: 315) - connected to primary router or primary firewall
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
          connectedTo: [primaryRouterId],
        });
      });
    }

    // 5. Servers (Side Tier on right: x = 825) - connected to primary core switch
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
        connectedTo: [primaryCoreSwitchId],
      });
    });

    // 6. Distribution Switches (Layer: dist, y: 420) - connected to primary core switch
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
          connectedTo: [primaryCoreSwitchId],
        });
      });
    }

    // 7. Access Points (Layer: edge, y: 540)
    if (accessPoints.length > 0) {
      const apParentMap: { ap: Device; parentId: string; parentX: number }[] = [];

      accessPoints.forEach((ap, idx) => {
        let parentId = primaryCoreSwitchId;
        let parentX = 500;

        if (distSwitches.length > 0) {
          // Attempt to match AP to local distribution switch by building or name
          const matchedDist = distSwitches.find(ds => {
            const apBldg = (ap.building || '').toLowerCase();
            const dsBldg = (ds.building || '').toLowerCase();
            const apName = ap.name.toLowerCase();
            const dsName = ds.name.toLowerCase();

            if (apBldg && dsBldg && (apBldg === dsBldg || dsBldg.includes(apBldg) || apBldg.includes(dsBldg))) {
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
            // Distribute round-robin among distribution switches
            const fallbackDist = distSwitches[idx % distSwitches.length];
            parentId = fallbackDist.id;
            parentX = distNodesMap.get(fallbackDist.id)?.x || 500;
          }
        }

        apParentMap.push({ ap, parentId, parentX });
      });

      // Sort APs by parent X then by name so connection links don't cross awkwardly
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
          connectedTo: [item.parentId],
        });
      });
    }

    // 8. Other Devices (Layer: dist, left column x: 160)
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
        connectedTo: [primaryCoreSwitchId],
      });
    });

    // 9. Cascading Outage Rule: If any upstream parent is DOWN, downstream devices are also DOWN
    const nodeMap = new Map<string, TopologyNode>();
    nodes.forEach(n => nodeMap.set(n.id, n));

    const layersOrder: ('wan' | 'core' | 'dist' | 'edge')[] = ['wan', 'core', 'dist', 'edge'];
    layersOrder.forEach(layer => {
      nodes
        .filter(n => n.layer === layer)
        .forEach(n => {
          const isUpstreamDown = n.connectedTo.some(parentId => {
            const parent = nodeMap.get(parentId);
            return parent && parent.status === 'down';
          });
          if (isUpstreamDown) {
            n.status = 'down';
          }
        });
    });

    return nodes;
  }, [devices]);

  // Compute responsive SVG bounds
  const svgDimensions = useMemo(() => {
    if (topologyNodes.length === 0) return { width: 1000, height: 620 };
    const allX = topologyNodes.map(n => n.x);
    const allY = topologyNodes.map(n => n.y);
    const width = Math.max(1000, Math.max(...allX) + 100);
    const height = Math.max(620, Math.max(...allY) + 70);
    return { width, height };
  }, [topologyNodes]);

  const handleNodeClick = (node: TopologyNode) => {
    if (node.id === 'NODE-WAN') return;
    const matched = devices.find(d => d.id === node.id || d.name === node.name);
    if (matched) {
      setActiveNodeModalDevice(matched);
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
        return Server;
    }
  };

  const filteredNodes = useMemo(() => {
    if (selectedType === 'All') return topologyNodes;
    return topologyNodes.filter(n => n.type === selectedType || n.type === 'Internet');
  }, [topologyNodes, selectedType]);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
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

        {/* Controls: Add device, Highlight issues, type filter, zoom */}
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
            <span>{language === 'th' ? 'ไฮไลต์อุปกรณ์มีปัญหา' : 'Highlight Issues'}</span>
          </button>

          {/* Filter by Device Type */}
          <select
            value={selectedType}
            onChange={e => setSelectedType(e.target.value)}
            className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-[#18181B] dark:text-zinc-200 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
          >
            <option value="All">ทุกประเภทอุปกรณ์</option>
            <option value="Switch">เฉพาะ Switch</option>
            <option value="Router">เฉพาะ Router</option>
            <option value="Access Point">เฉพาะ Access Points</option>
            <option value="Server">เฉพาะ Servers / Storage</option>
            <option value="Firewall">เฉพาะ Firewall</option>
          </select>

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

      {/* Main Interactive Diagram Canvas */}
      <div className="relative rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden min-h-[580px] p-6 flex items-center justify-center transition-colors">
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
          className="relative w-full max-w-5xl aspect-[16/10] transition-transform duration-200 select-none"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          <svg
            className="w-full h-full overflow-visible"
            viewBox={`0 0 ${svgDimensions.width} ${svgDimensions.height}`}
          >
            <defs>
              <linearGradient id="linkGradientUp" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#84CC16" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.85" />
              </linearGradient>
            </defs>

            {/* Connection Lines */}
            {filteredNodes.map(node => {
              return node.connectedTo.map(parentId => {
                const parent = topologyNodes.find(n => n.id === parentId);
                if (!parent) return null;

                const isLinkBroken = node.status === 'down' || parent.status === 'down';
                const isLinkWarning = node.status === 'warning' || parent.status === 'warning';

                return (
                  <g key={`link-${node.id}-${parent.id}`}>
                    {/* Line */}
                    <path
                      d={`M ${parent.x} ${parent.y} L ${node.x} ${node.y}`}
                      stroke={
                        isLinkBroken ? '#ef4444' : isLinkWarning ? '#f59e0b' : (isDarkMode ? '#52525b' : '#a1a1aa')
                      }
                      strokeWidth={isLinkBroken ? 1.75 : 2}
                      strokeDasharray={isLinkBroken ? '6 6' : isLinkWarning ? '4 4' : 'none'}
                      strokeOpacity={highlightIssues && !isLinkBroken && !isLinkWarning ? 0.15 : (isDarkMode ? 0.8 : 0.9)}
                      fill="none"
                      strokeLinecap="round"
                    />

                    {/* Active flow animation if up */}
                    {!isLinkBroken && (!highlightIssues || isLinkWarning) && (
                      <circle r="3" fill={isLinkWarning ? '#f59e0b' : '#84CC16'}>
                        <animateMotion
                          path={`M ${parent.x} ${parent.y} L ${node.x} ${node.y}`}
                          dur="3s"
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}
                  </g>
                );
              });
            })}

            {/* Nodes Render */}
            {filteredNodes.map(node => {
              const Icon = getNodeIcon(node.type);
              const isProblematic = node.status !== 'up';
              const isDimmed = highlightIssues && !isProblematic;

              return (
                <g
                  key={`node-elem-${node.id}`}
                  transform={`translate(${node.x}, ${node.y})`}
                  className="cursor-pointer group"
                  onClick={() => handleNodeClick(node)}
                  opacity={isDimmed ? 0.25 : 1}
                >
                  {/* Outer glowing ring if problematic */}
                  {isProblematic && (
                    <rect
                      x="-74"
                      y="-28"
                      width="148"
                      height="56"
                      rx="14"
                      fill="none"
                      stroke={node.status === 'down' ? '#ef4444' : '#f59e0b'}
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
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
                      node.status === 'down'
                        ? '#ef4444'
                        : node.status === 'warning'
                        ? '#f59e0b'
                        : isDarkMode
                        ? '#3f3f46'
                        : '#d4d4d8'
                    }
                    strokeWidth={isProblematic ? 2 : 1.5}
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
                          ? (isDarkMode ? '#450a0a' : '#fef2f2')
                          : node.status === 'warning'
                          ? (isDarkMode ? '#451a03' : '#fffbeb')
                          : (isDarkMode ? '#27272a' : '#f6f7f9')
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
                </g>
              );
            })}
          </svg>
        </div>

        {/* Legend Overlay at Bottom */}
        <div className="absolute bottom-4 left-4 px-3.5 py-2.5 rounded-xl bg-white/95 dark:bg-zinc-900/95 border border-[#E4E4E7] dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 flex flex-wrap items-center gap-4 transition-colors">
          <span className="font-semibold uppercase tracking-wider text-[10px] text-zinc-500 dark:text-zinc-400">Legend:</span>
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
          <span>Click node for diagnostics, edit & delete</span>
        </div>
      </div>

      {/* Device Detail Modal on Node Click */}
      {activeNodeModalDevice && (
        <DeviceDetailModal
          device={activeNodeModalDevice}
          isOpen={Boolean(activeNodeModalDevice)}
          onClose={() => setActiveNodeModalDevice(null)}
        />
      )}

      {/* Add Device Modal */}
      {isAddDeviceOpen && (
        <AddDeviceModal
          isOpen={isAddDeviceOpen}
          onClose={() => setIsAddDeviceOpen(false)}
        />
      )}
    </div>
  );
};
