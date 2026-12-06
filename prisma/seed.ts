import { PrismaClient, UserRole, UserStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const users = [
  { username: 'superadmin', name: 'System Administrator', email: 'superadmin@fba.kmutnb.ac.th', password: 'Admin@FBA2026!', role: UserRole.Admin },
  { username: 's6706022511022', name: 'NOC Lead Engineer', email: 's6706022511022@email.kmutnb.ac.th', password: 'password123', role: UserRole.User },
];

async function main() {
  for (const input of users) {
    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await prisma.user.upsert({
      where: { email: input.email },
      update: { name: input.name, username: input.username, role: input.role, status: UserStatus.active, passwordHash },
      create: { name: input.name, username: input.username, email: input.email, role: input.role, passwordHash, department: 'Faculty of Business Administration', permissions: { canControlDevices: input.role === UserRole.Admin, canManageUsers: input.role === UserRole.Admin, canEditSettings: input.role === UserRole.Admin, canViewLogs: true } },
    });
    await prisma.userSettings.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id, notificationTriggers: { onDeviceDown: true, onDeviceWarning: true, onLatencyCritical: true, onApOverload: true, onUserLogin: false, onConfigChange: true, onDeviceControl: true } } });
  }
  await prisma.systemSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1, facultyName: 'คณะบริหารธุรกิจ', facultyNameEn: 'Faculty of Business Administration', departmentName: 'ศูนย์เทคโนโลยีสารสนเทศและเครือข่ายคอมพิวเตอร์', notificationTriggers: {} } });
}
main().finally(() => prisma.$disconnect());
