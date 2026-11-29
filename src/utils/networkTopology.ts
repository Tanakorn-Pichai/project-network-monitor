import { Device } from '../types';

/**
 * Identifies the parent device ID for any device according to the FBA KMUTNB Network Topology.
 * Root of the hierarchy is 'NODE-WAN' (UniNet / KMUTNB Gateway).
 */
export function getParentDeviceId(device: Device, allDevices: Device[]): string {
  const firewalls = allDevices.filter(d => d.type === 'Firewall');
  const routers = allDevices.filter(d => d.type === 'Router');
  const allSwitches = allDevices.filter(d => d.type === 'Switch');

  let coreSwitches = allSwitches.filter(d => d.name.toLowerCase().includes('core'));
  if (coreSwitches.length === 0 && allSwitches.length > 0) {
    coreSwitches = [allSwitches[0]];
  }

  const distSwitches = allSwitches.filter(d => !coreSwitches.some(c => c.id === d.id));

  const primaryFwId = firewalls[0]?.id || 'NODE-WAN';
  const primaryRouterId = routers[0]?.id || primaryFwId;
  const primaryCoreSwitchId = coreSwitches[0]?.id || primaryRouterId;

  // 1. Firewall -> Connected to NODE-WAN
  if (device.type === 'Firewall') {
    return 'NODE-WAN';
  }

  // 2. Router -> Connected to primary Firewall (or NODE-WAN)
  if (device.type === 'Router') {
    return primaryFwId;
  }

  // 3. Core Switch -> Connected to primary Router
  if (device.type === 'Switch' && (device.name.toLowerCase().includes('core') || device.id === primaryCoreSwitchId)) {
    return primaryRouterId;
  }

  // 4. Server -> Connected to primary Core Switch
  if (device.type === 'Server') {
    return primaryCoreSwitchId;
  }

  // 5. Distribution Switch -> Connected to primary Core Switch
  if (device.type === 'Switch') {
    return primaryCoreSwitchId;
  }

  // 6. Access Point -> Connected to local Distribution Switch of that building
  if (device.type === 'Access Point') {
    if (distSwitches.length > 0) {
      const apBldg = (device.building || '').toLowerCase();
      const apName = device.name.toLowerCase();

      // Find matching distribution switch
      const matchedDist = distSwitches.find(ds => {
        const dsBldg = (ds.building || '').toLowerCase();
        const dsName = ds.name.toLowerCase();

        if (apBldg && dsBldg && (apBldg === dsBldg || dsBldg.includes(apBldg) || apBldg.includes(dsBldg))) {
          return true;
        }
        if (apName.includes('building-a') && (dsName.includes('-a-') || dsName.includes('hall a') || dsName.includes('dist-switch-a'))) return true;
        if (apName.includes('building-b') && (dsName.includes('-b-') || dsName.includes('lab b') || dsName.includes('dist-switch-b'))) return true;
        if (apName.includes('building-c') && (dsName.includes('-c-') || dsName.includes('auditorium') || dsName.includes('dist-switch-c'))) return true;
        return false;
      });

      if (matchedDist) {
        return matchedDist.id;
      }

      // Fallback: assign to first dist switch or by index hash
      const hash = Math.abs(device.name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0));
      return distSwitches[hash % distSwitches.length].id;
    }

    // If no dist switches exist, connect directly to core switch
    return primaryCoreSwitchId;
  }

  // 7. Other peripheral devices -> Connected to primary Core Switch
  return primaryCoreSwitchId;
}

/**
 * Returns all direct child devices whose parent is `deviceId`.
 */
export function getDirectChildDeviceIds(deviceId: string, allDevices: Device[]): string[] {
  return allDevices
    .filter(d => getParentDeviceId(d, allDevices) === deviceId)
    .map(d => d.id);
}

/**
 * Returns all downstream descendant device IDs (children, grandchildren, etc.) of `deviceId`.
 * e.g., if a Core Switch is passed, it returns all Dist Switches, Servers, and Access Points below it.
 */
export function getDownstreamDeviceIds(deviceId: string, allDevices: Device[]): string[] {
  const descendants: string[] = [];
  const queue: string[] = [deviceId];
  const visited = new Set<string>([deviceId]);

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const children = getDirectChildDeviceIds(currentId, allDevices);

    for (const childId of children) {
      if (!visited.has(childId)) {
        visited.add(childId);
        descendants.push(childId);
        queue.push(childId);
      }
    }
  }

  return descendants;
}

/**
 * Returns the ancestor chain from immediate parent up to the root.
 */
export function getUpstreamDeviceIds(deviceId: string, allDevices: Device[]): string[] {
  const ancestors: string[] = [];
  let currentDev = allDevices.find(d => d.id === deviceId);
  const visited = new Set<string>();

  while (currentDev) {
    const parentId = getParentDeviceId(currentDev, allDevices);
    if (!parentId || parentId === 'NODE-WAN' || visited.has(parentId)) {
      break;
    }
    visited.add(parentId);
    ancestors.push(parentId);
    currentDev = allDevices.find(d => d.id === parentId);
  }

  return ancestors;
}

/**
 * Checks whether any upstream ancestor of `deviceId` is currently in 'down' status.
 */
export function isUpstreamDeviceDown(deviceId: string, allDevices: Device[]): boolean {
  const upstreamIds = getUpstreamDeviceIds(deviceId, allDevices);
  return upstreamIds.some(upId => {
    const upDev = allDevices.find(d => d.id === upId);
    return upDev?.status === 'down';
  });
}

/**
 * Returns the closest upstream device that is currently down (if any).
 */
export function getDownstreamFaultOrigin(deviceId: string, allDevices: Device[]): Device | null {
  const upstreamIds = getUpstreamDeviceIds(deviceId, allDevices);
  for (const upId of upstreamIds) {
    const upDev = allDevices.find(d => d.id === upId);
    if (upDev && upDev.status === 'down') {
      return upDev;
    }
  }
  return null;
}
