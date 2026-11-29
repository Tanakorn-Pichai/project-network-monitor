import { Device } from '../types';

/**
 * Generates an authentic Cisco IOS / Network CLI running-configuration file
 * based on the device's real specifications, IP address, and ports.
 */
export function generateRunningConfig(device: Device): string {
  const dateStr = new Date().toUTCString();
  const hostname = device.name.replace(/[^a-zA-Z0-9_-]/g, '-');

  const portsConfig = (device.ports || []).map(p => {
    return `!
interface GigabitEthernet1/0/${p.portNumber}
 description Port ${p.portNumber} - ${p.name || 'Access Port'}
 switchport mode access
 switchport access vlan ${p.vlan || (p.portNumber % 2 === 0 ? 20 : 10)}
 spanning-tree portfast
 ${p.status === 'disabled' ? 'shutdown' : 'no shutdown'}`;
  }).join('\n');

  return `!
! ====================================================================
! FBA KMUTNB NOC - RUNNING-CONFIGURATION ARCHIVE
! ====================================================================
! Timestamp: ${dateStr}
! Hostname: ${hostname}
! Device Model: ${device.model} (${device.type})
! Management IP: ${device.ipAddress}
! MAC Address: ${device.macAddress}
! Firmware / OS: ${device.firmware}
! Location: ${device.building || 'Building B'}, Floor ${device.floor || 'FL1'} (${device.location || 'Server Room'})
! Serial Number: ${device.serialNumber || 'SN-FBA-KMUTNB-9901'}
! Backup Target: SAN Storage (san-storage.fba.kmutnb.ac.th:/backups/)
! ====================================================================
!
version 16.12
service timestamps debug datetime msec
service timestamps log datetime msec
service password-encryption
service compress-config
!
hostname ${hostname}
!
boot-start-marker
boot-end-marker
!
logging buffered 64000
enable secret 5 $1$mERr$hx5rVt7rPNoS4wqbXKX7m0
!
aaa new-model
aaa authentication login default local
aaa authorization exec default local
!
ip domain-name fba.kmutnb.ac.th
ip name-server 192.168.1.1 8.8.8.8
!
vlan 10
 name MANAGEMENT_NOC
!
vlan 20
 name FACULTY_STAFF
!
vlan 30
 name STUDENT_WIFI
!
vlan 99
 name GUEST_NETWORK
!
${portsConfig || `!
interface GigabitEthernet1/0/1
 description Uplink to KMUTNB Core Gateway
 switchport mode trunk
 switchport trunk allowed vlan 10,20,30,99
 no shutdown`}
!
interface Vlan10
 description Management Interface (FBA NOC)
 ip address ${device.ipAddress} 255.255.255.0
 no shutdown
!
ip default-gateway 192.168.1.1
ip forward-protocol nd
no ip http server
ip http secure-server
ip ssh version 2
ip ssh time-out 60
ip ssh authentication-retries 3
!
snmp-server community kmutnb-fba-noc RO
snmp-server location "${device.building || 'FBA'} - ${device.location || 'Server Room'}"
snmp-server contact "fba-noc-support@kmutnb.ac.th"
!
banner motd ^C
====================================================================
 KING MONGKUT'S UNIVERSITY OF TECHNOLOGY NORTH BANGKOK
 FACULTY OF BUSINESS ADMINISTRATION (FBA) - NOC NETWORK SYSTEM
 ALL ACCESS IS MONITORED AND LOGGED PER THAILAND COMPUTER CRIME ACT.
====================================================================
^C
!
line con 0
 exec-timeout 15 0
 stopbits 2
line vty 0 4
 transport input ssh
 exec-timeout 15 0
line vty 5 15
 transport input ssh
!
ntp server 192.168.1.1 prefer
!
end
`;
}

/**
 * Triggers a browser download of the device's running-configuration as a .cfg file.
 */
export function downloadRunningConfigFile(device: Device): void {
  const content = generateRunningConfig(device);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const safeName = device.name.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  anchor.href = url;
  anchor.download = `${safeName}_running_config.cfg`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
