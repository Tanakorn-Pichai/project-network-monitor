import { Router, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import ping from 'ping';
import crypto from 'node:crypto';
import { prisma } from './config/prisma';
import { env } from './config/env';
import { authenticateToken, requireAdmin, requireSelfOrAdmin } from './middleware/auth.middleware';

const router = Router();
router.use(cookieParser());
const asyncRoute = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response) => fn(req, res).catch((e: any) => { console.error(e); res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'Internal server error' : (e?.message || 'Internal server error') }); });
const idParam = z.object({ id: z.string().min(1) });
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const deviceSchema = z.object({ name: z.string().min(1), type: z.enum(['Switch','Router','AccessPoint','Firewall','Server']), ipAddress: z.string().min(1), macAddress: z.string().optional(), model: z.string().optional(), buildingId: z.string().nullable().optional(), floorId: z.string().nullable().optional(), location: z.string().optional(), monitorProtocol: z.enum(['icmp','snmp_v2c','snmp_v3','api']).optional() });
const signToken = (u: { id: string; role: string; email: string }) => jwt.sign({ sub: u.id, role: u.role, email: u.email }, env.JWT_SECRET, { expiresIn: '8h' });
const publicUser = (u: any) => { if (!u) return u; const { passwordHash, ...safe } = u; return safe; };
const audit = (req: Request, actionType: string, description: string, result: any = 'success', deviceId?: string) => prisma.auditLog.create({ data: { actorName: req.authUser?.email || 'system', userId: req.authUser?.id, actionType, description, result, deviceId, ipAddress: req.ip } as any }).catch(() => undefined);

router.get('/health', (_req, res) => res.json({ status: 'ok', database: 'configured', timestamp: new Date().toISOString() }));
router.post('/auth/register', asyncRoute(async (req, res) => {
  const body = z.object({ name: z.string().min(1), email: z.string().email(), password: z.string().min(8), username: z.string().optional() }).parse(req.body);
  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) return res.status(409).json({ error: 'Email already registered' });
  const user = await prisma.user.create({ data: { name: body.name, email: body.email, username: body.username, passwordHash: await bcrypt.hash(body.password, 12) } as any });
  await prisma.userSettings.create({ data: { userId: user.id } }).catch(() => undefined);
  res.status(201).json({ user: publicUser(user) });
}));
router.post('/auth/login', asyncRoute(async (req, res) => {
  const body = loginSchema.parse(req.body); const user: any = await prisma.user.findFirst({ where: { OR: [{ email: body.email }, { username: body.email }] } });
  if (!user || user.status !== 'active' || !(await bcrypt.compare(body.password, user.passwordHash))) return res.status(401).json({ error: 'Invalid credentials' });
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date(), lastActivityAt: new Date() } });
  res.cookie('fba_token', signToken(user), { httpOnly: true, sameSite: 'lax', secure: env.NODE_ENV === 'production', maxAge: 8 * 60 * 60 * 1000 });
  await audit(req, 'login', `User ${user.email} logged in`);
  res.json({ user: publicUser(user) });
}));
router.post('/auth/logout', (_req, res) => { res.clearCookie('fba_token'); res.json({ success: true }); });
router.get('/auth/me', authenticateToken, asyncRoute(async (req, res) => { const u = await prisma.user.findUnique({ where: { id: req.authUser!.id }, include: { settings: true } }); res.json({ user: publicUser(u) }); }));

router.get('/users', authenticateToken, requireAdmin, asyncRoute(async (_req, res) => res.json({ users: (await prisma.user.findMany({ include: { settings: true }, orderBy: { createdAt: 'desc' } })).map(publicUser) })));
router.post('/users', authenticateToken, requireAdmin, asyncRoute(async (req, res) => { const b = z.object({ name:z.string().min(1), email:z.string().email(), password:z.string().min(8), role:z.enum(['Admin','User']).default('User') }).parse(req.body); const u=await prisma.user.create({data:{name:b.name,email:b.email,role:b.role,passwordHash:await bcrypt.hash(b.password,12)} as any}); await prisma.userSettings.create({data:{userId:u.id}}); res.status(201).json({user:publicUser(u)}); }));
router.patch('/users/:id', authenticateToken, requireAdmin, asyncRoute(async (req,res)=>{ const {id}=idParam.parse(req.params); const u=await prisma.user.update({where:{id},data:{...req.body,passwordHash:undefined} as any}); res.json({user:publicUser(u)}); }));
router.delete('/users/:id', authenticateToken, requireAdmin, asyncRoute(async (req,res)=>{const {id}=idParam.parse(req.params); await prisma.user.delete({where:{id}}); res.json({success:true});}));
router.get('/users/:userId/settings', authenticateToken, requireSelfOrAdmin, asyncRoute(async(req,res)=>{res.json(await prisma.userSettings.findUnique({where:{userId:req.params.userId}}));}));
router.put('/users/:userId/settings', authenticateToken, requireSelfOrAdmin, asyncRoute(async(req,res)=>{const s=await prisma.userSettings.upsert({where:{userId:req.params.userId},update:req.body,create:{...req.body,userId:req.params.userId}}); res.json(s);}));

router.get('/devices', authenticateToken, asyncRoute(async (_req,res)=>res.json(await prisma.device.findMany({include:{ports:true,accessPoint:true,building:true,floor:true},orderBy:{name:'asc'}}))));
router.get('/access-points', authenticateToken, asyncRoute(async (_req, res) => {
  const points = await prisma.accessPoint.findMany({ include: { device: { include: { building: true, floor: true } } }, orderBy: { deviceId: 'asc' } });
  res.json(points);
}));
router.get('/devices/:id', authenticateToken, asyncRoute(async(req,res)=>res.json(await prisma.device.findUniqueOrThrow({where:{id:req.params.id},include:{ports:true,accessPoint:true,metrics:{take:100,orderBy:{recordedAt:'desc'}},alerts:true}}))));
router.post('/devices', authenticateToken, requireAdmin, asyncRoute(async(req,res)=>{
  const b=deviceSchema.parse(req.body);
  try {
    const d=await prisma.device.create({data:b as any});
    await audit(req,'device.create',`Created device ${d.name}`, 'success',d.id);
    res.status(201).json(d);
  } catch (error: any) {
    if (error?.code === 'P2002' && Array.isArray(error?.meta?.target) && error.meta.target.includes('ip_address')) {
      return res.status(409).json({ error: 'IP address นี้มีอยู่ในระบบแล้ว', field: 'ipAddress' });
    }
    throw error;
  }
}));
router.patch('/devices/:id', authenticateToken, requireAdmin, asyncRoute(async(req,res)=>{const d=await prisma.device.update({where:{id:req.params.id},data:req.body}); await audit(req,'device.update',`Updated device ${d.name}`,'success',d.id); res.json(d);}));
router.delete('/devices/:id', authenticateToken, requireAdmin, asyncRoute(async(req,res)=>{await prisma.device.delete({where:{id:req.params.id}}); res.json({success:true});}));
router.post('/devices/:id/ping', authenticateToken, asyncRoute(async(req,res)=>{
  const d=await prisma.device.findUniqueOrThrow({where:{id:req.params.id}});
  const result=await ping.promise.probe(d.ipAddress,{timeout:2, min_reply:1});
  const ms=Number(result.time)||0;
  const status=result.alive?'up':'down';
  const packetLossPct=result.alive?0:100;
  await prisma.device.update({where:{id:d.id},data:{status,responseTime:ms,packetLossPct,lastCheckedAt:new Date()}});
  await prisma.deviceMetricHistory.create({data:{deviceId:d.id,status,responseTimeMs:ms,packetLossPct,trafficInMbps:d.trafficInMbps,trafficOutMbps:d.trafficOutMbps,cpuUsage:d.cpuUsage,memoryUsage:d.memoryUsage,temperature:d.temperature}}).catch(()=>undefined);
  await audit(req,'device.ping',`ICMP ping ${d.ipAddress}: ${status}, ${packetLossPct}% packet loss, ${ms} ms`,'success',d.id);
  res.json({alive:result.alive,time:ms,status,packetLossPct,output:result.output || ''});
}));
router.patch('/devices/:id/status', authenticateToken, requireAdmin, asyncRoute(async(req,res)=>res.json(await prisma.device.update({where:{id:req.params.id},data:{status:req.body.status}}))));
router.get('/devices/:id/metrics', authenticateToken, asyncRoute(async(req,res)=>res.json(await prisma.deviceMetricHistory.findMany({where:{deviceId:req.params.id},orderBy:{recordedAt:'desc'},take:500}))));
router.get('/devices/:id/backups', authenticateToken, asyncRoute(async(req,res)=>res.json(await prisma.deviceConfigBackup.findMany({where:{deviceId:req.params.id},orderBy:{createdAt:'desc'}}))));
router.post('/devices/:id/backups', authenticateToken, requireAdmin, asyncRoute(async(req,res)=>{const content=String(req.body.configContent||''); if(!content) return res.status(400).json({error:'configContent is required'}); const filename=String(req.body.filename||`device-${req.params.id}-${Date.now()}.conf`); const backup=await prisma.deviceConfigBackup.create({data:{deviceId:req.params.id,filename,configContent:content,checksumSha256:crypto.createHash('sha256').update(content).digest('hex'),createdById:req.authUser?.id}}); res.status(201).json(backup);}));
router.post('/devices/:id/restore', authenticateToken, requireAdmin, asyncRoute(async(req,res)=>{const backup=await prisma.deviceConfigBackup.findFirst({where:{id:req.body.backupId,deviceId:req.params.id}}); if(!backup) return res.status(404).json({error:'Backup not found'}); res.json({success:false,unsupported:true,message:'Device restore requires a configured vendor adapter; backup was not sent to the device.',backupId:backup.id});}));
router.patch('/devices/:id/ports/:portNo', authenticateToken, requireAdmin, asyncRoute(async(req,res)=>res.json(await prisma.devicePort.update({where:{deviceId_portNumber:{deviceId:req.params.id,portNumber:Number(req.params.portNo)}},data:{status:req.body.status}}))));
router.post('/devices/refresh', authenticateToken, asyncRoute(async(_req,res)=>{const ds=await prisma.device.findMany({where:{pollEnabled:true}}); const results=await Promise.allSettled(ds.map(async d=>{const r=await ping.promise.probe(d.ipAddress,{timeout:2}); await prisma.device.update({where:{id:d.id},data:{status:r.alive?'up':'down',responseTime:Number(r.time)||0,packetLossPct:r.alive?0:100,lastCheckedAt:new Date()}}); return r.alive;})); res.json({updated:results.length});}));

router.get('/buildings', authenticateToken, asyncRoute(async(_req,res)=>res.json(await prisma.building.findMany({include:{floors:{include:{rooms:true,walls:true,devices:{include:{accessPoint:true}}},orderBy:{sortOrder:'asc'}}}}))));
router.post('/buildings',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>res.status(201).json(await prisma.building.create({data:req.body}))));
router.patch('/buildings/:id',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>res.json(await prisma.building.update({where:{id:req.params.id},data:req.body}))));
router.delete('/buildings/:id',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>{await prisma.building.delete({where:{id:req.params.id}});res.json({success:true});}));
router.post('/buildings/:buildingId/floors',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>res.status(201).json(await prisma.floor.create({data:{...req.body,buildingId:req.params.buildingId}}))));
router.patch('/floors/:floorId',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>res.json(await prisma.floor.update({where:{id:req.params.floorId},data:req.body}))));
router.delete('/floors/:floorId',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>{await prisma.floor.delete({where:{id:req.params.floorId}});res.json({success:true});}));
router.post('/floors/:floorId/rooms',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>res.status(201).json(await prisma.floorRoom.create({data:{...req.body,floorId:req.params.floorId}}))));
router.patch('/floors/:floorId/rooms/:roomId',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>res.json(await prisma.floorRoom.update({where:{id:req.params.roomId},data:req.body}))));
router.delete('/floors/:floorId/rooms/:roomId',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>{await prisma.floorRoom.delete({where:{id:req.params.roomId}});res.json({success:true});}));
router.post('/floors/:floorId/walls',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>res.status(201).json(await prisma.floorWall.create({data:{...req.body,floorId:req.params.floorId}}))));
router.patch('/floors/:floorId/walls/:wallId',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>res.json(await prisma.floorWall.update({where:{id:req.params.wallId},data:req.body}))));
router.delete('/floors/:floorId/walls/:wallId',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>{await prisma.floorWall.delete({where:{id:req.params.wallId}});res.json({success:true});}));

router.get('/alerts',authenticateToken,asyncRoute(async(_req,res)=>res.json(await prisma.notificationAlert.findMany({include:{timelineEvents:true},orderBy:{createdAt:'desc'},take:500}))));
router.get('/alerts/:id',authenticateToken,asyncRoute(async(req,res)=>res.json(await prisma.notificationAlert.findUniqueOrThrow({where:{id:req.params.id},include:{timelineEvents:true}}))));
router.patch('/alerts/:id/read',authenticateToken,asyncRoute(async(req,res)=>res.json(await prisma.notificationAlert.update({where:{id:req.params.id},data:{status:'read'}}))));
router.patch('/alerts/read-all',authenticateToken,asyncRoute(async(_req,res)=>{await prisma.notificationAlert.updateMany({where:{status:'unread'},data:{status:'read'}});res.json({success:true});}));
router.delete('/alerts/:id',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>{await prisma.notificationAlert.delete({where:{id:req.params.id}});res.json({success:true});}));
router.get('/logs',authenticateToken,asyncRoute(async(_req,res)=>res.json(await prisma.auditLog.findMany({orderBy:{timestamp:'desc'},take:500}))));
router.delete('/logs',authenticateToken,requireAdmin,asyncRoute(async(_req,res)=>{await prisma.auditLog.deleteMany({});res.json({success:true});}));
router.get('/topology',authenticateToken,asyncRoute(async(_req,res)=>res.json({devices:await prisma.device.findMany({include:{ports:true}}),positions:await prisma.topologyNodePosition.findMany(),links:await prisma.topologyLink.findMany()})));
router.put('/topology/positions',authenticateToken,asyncRoute(async(req,res)=>{const positions=Array.isArray(req.body)?req.body:req.body.positions||[]; await prisma.$transaction(positions.map((p:any)=>prisma.topologyNodePosition.upsert({where:{nodeKey:p.nodeKey},update:{x:p.x,y:p.y,deviceId:p.deviceId||null},create:{nodeKey:p.nodeKey,x:p.x,y:p.y,deviceId:p.deviceId||null}})));res.json({success:true});}));
router.post('/topology/links',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>res.status(201).json(await prisma.topologyLink.create({data:req.body}))));
router.delete('/topology/links/:id',authenticateToken,requireAdmin,asyncRoute(async(req,res)=>{await prisma.topologyLink.delete({where:{id:req.params.id}});res.json({success:true});}));
router.get('/system-settings', authenticateToken, asyncRoute(async (_req, res) => {
  const settings = await prisma.systemSettings.findUnique({ where: { id: 1 } });
  res.json(settings || {});
}));
router.patch('/system-settings', authenticateToken, requireAdmin, asyncRoute(async (req, res) => {
  const settings = await prisma.systemSettings.upsert({ where: { id: 1 }, update: req.body, create: { id: 1, ...req.body } as any });
  res.json(settings);
}));
router.get('/dashboard/summary',authenticateToken,asyncRoute(async(_req,res)=>{const [total,up,down,warning,unread]=await Promise.all([prisma.device.count(),prisma.device.count({where:{status:'up'}}),prisma.device.count({where:{status:'down'}}),prisma.device.count({where:{status:'warning'}}),prisma.notificationAlert.count({where:{status:'unread'}})]);res.json({totalDevices:total,upDevices:up,downDevices:down,warningDevices:warning,unreadAlerts:unread});}));

const streams = new Set<Response>();
router.get('/stream/events',authenticateToken,(req,res)=>{res.setHeader('Content-Type','text/event-stream');res.setHeader('Cache-Control','no-cache');res.setHeader('Connection','keep-alive');res.flushHeaders();res.write(`data: ${JSON.stringify({type:'connected',timestamp:new Date()})}\n\n`);streams.add(res);req.on('close',()=>streams.delete(res));});
export function publishEvent(event: unknown) { for (const res of streams) res.write(`data: ${JSON.stringify(event)}\n\n`); }
export default router;
