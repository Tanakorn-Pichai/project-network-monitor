import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { useApp } from '../../context/AppContext';
import { User, UserRole } from '../../types';
import {
  UserPlus,
  Shield,
  Trash2,
  Edit2,
  CheckCircle2,
  XCircle,
  X,
  ShieldCheck,
  Key,
  Send,
  Mail,
  ExternalLink,
  Lock,
  QrCode,
} from 'lucide-react';
import { TelegramAlertGuideModal } from '../common/TelegramAlertGuideModal';

export const UsersView: React.FC = () => {
  const {
    users,
    currentUser,
    isAdmin,
    setCurrentView,
    addUser,
    updateUser,
    deleteUser,
    resetUserPassword,
    bindUserTelegram,
    bindUserEmail,
    language,
    showToast,
  } = useApp();

  // Modals state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<User | null>(null);

  // Password Reset Modal
  const [passwordModalUser, setPasswordModalUser] = useState<User | null>(null);
  const [newPasswordValue, setNewPasswordValue] = useState('');

  // Telegram & Notification Binding Modal
  const [bindingModalUser, setBindingModalUser] = useState<User | null>(null);
  const [bindingTelegramChatId, setBindingTelegramChatId] = useState('');
  const [bindingEmail, setBindingEmail] = useState('');
  const [telegramGuideOpen, setTelegramGuideOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const telegramBotUrl = 'https://t.me/fba_noc_kmutnb_bot';

  // Form State for User creation/edit
  const [formData, setFormData] = useState<{
    username: string;
    name: string;
    email: string;
    password: string;
    role: UserRole;
    department: string;
    status: 'active' | 'inactive';
    notificationEmail: string;
  }>({
    username: '',
    name: '',
    email: '',
    password: '',
    role: 'User',
    department: 'CIT Faculty of Business Administration',
    status: 'active',
    notificationEmail: '',
  });

  useEffect(() => {
    QRCode.toDataURL(telegramBotUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: '#18181b',
        light: '#ffffff',
      },
    })
      .then(url => setQrDataUrl(url))
      .catch(err => console.error('QR code generation failed:', err));
  }, [telegramBotUrl]);

  // If current user is not Admin, block access with clear message
  if (!isAdmin) {
    return (
      <div className="p-12 text-center rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 max-w-xl mx-auto my-12">
        <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6 text-red-600 dark:text-red-400" strokeWidth={1.75} />
        </div>
        <h2 className="text-xl font-bold text-[#18181B] dark:text-zinc-100">
          {language === 'th' ? 'ไม่มีสิทธิ์เข้าถึงหน้านี้' : 'Access Restricted'}
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
          {language === 'th'
            ? 'หน้านี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น บัญชีระดับผู้ใช้งานทั่วไป (User) ไม่สามารถดูหรือจัดการข้อมูลผู้ใช้งานได้'
            : 'This page is restricted to Admin accounts only. User accounts are not permitted to view or manage user accounts.'}
        </p>
        <button
          onClick={() => setCurrentView('dashboard')}
          className="mt-6 px-5 py-2.5 rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] font-semibold text-sm cursor-pointer transition-colors"
        >
          {language === 'th' ? 'กลับสู่หน้าแดชบอร์ด' : 'Return to Dashboard'}
        </button>
      </div>
    );
  }

  const handleOpenAdd = () => {
    setEditingUser(null);
    setFormData({
      username: '',
      name: '',
      email: '',
      password: 'User@FBA' + Math.floor(100 + Math.random() * 900) + '!',
      role: 'User',
      department: 'Faculty of Business Administration (KMUTNB)',
      status: 'active',
      notificationEmail: '',
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    const normalizedRole: UserRole = user.role === 'Admin' ? 'Admin' : 'User';
    setFormData({
      username: user.username || user.email.split('@')[0],
      name: user.name,
      email: user.email,
      password: user.password || '',
      role: normalizedRole,
      department: user.department || 'Faculty of Business Administration (KMUTNB)',
      status: user.status === 'suspended' ? 'inactive' : user.status,
      notificationEmail: user.notificationEmail || user.email,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email) {
      showToast(
        language === 'th' ? 'กรุณากรอกข้อมูลให้ครบถ้วน' : 'Incomplete Form',
        'Name and Email are required fields.',
        'warning'
      );
      return;
    }

    if (editingUser) {
      updateUser(editingUser.id, {
        username: formData.username.trim(),
        name: formData.name.trim(),
        email: formData.email.trim(),
        role: formData.role,
        department: formData.department.trim(),
        status: formData.status,
        notificationEmail: formData.notificationEmail.trim() || formData.email.trim(),
      });
      if (formData.password && formData.password !== editingUser.password) {
        resetUserPassword(editingUser.id, formData.password.trim());
      }
    } else {
      addUser({
        username: formData.username.trim() || formData.email.split('@')[0],
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password.trim() || 'FbaAdmin2026!',
        role: formData.role,
        department: formData.department.trim(),
        status: formData.status,
        notificationEmail: formData.notificationEmail.trim() || formData.email.trim(),
        authProvider: 'email',
        permissions: {
          canControlDevices: true,
          canManageUsers: formData.role === 'Admin',
          canEditSettings: formData.role === 'Admin',
          canViewLogs: true,
        },
      });
    }
    setModalOpen(false);
  };

  // Open Password Reset Modal
  const handleOpenPasswordReset = (user: User) => {
    setPasswordModalUser(user);
    setNewPasswordValue('Pass@' + Math.floor(1000 + Math.random() * 9000));
  };

  const handleSavePasswordReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalUser || !newPasswordValue.trim()) return;

    resetUserPassword(passwordModalUser.id, newPasswordValue.trim());
    setPasswordModalUser(null);
  };

  // Open Telegram & Email binding modal
  const handleOpenBinding = (user: User) => {
    setBindingModalUser(user);
    setBindingTelegramChatId(user.telegramChatId || '');
    setBindingEmail(user.notificationEmail || user.email || '');
  };

  const handleSaveBinding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bindingModalUser) return;

    if (bindingTelegramChatId.trim()) {
      bindUserTelegram(bindingModalUser.id, {
        chatId: bindingTelegramChatId.trim(),
        username: bindingModalUser.name,
      });
    }

    if (bindingEmail.trim()) {
      bindUserEmail(bindingModalUser.id, bindingEmail.trim());
    }

    setBindingModalUser(null);
  };

  const handleDelete = (userId: string) => {
    deleteUser(userId);
    setDeleteConfirmUser(null);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Title: Mobile only, on Desktop it is in Header */}
        <div className="lg:hidden">
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-zinc-100 tracking-tight">
              {language === 'th' ? 'การจัดการบัญชีผู้ใช้งาน' : 'User Management'}
            </h2>
            {isAdmin && (
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-[#ECFCCB] text-[#3F6212] dark:bg-[#84CC16]/15 dark:text-[#A3E635] border border-[#84CC16]/40">
                Admin
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto ml-auto lg:ml-0">
          <button
            onClick={() => setTelegramGuideOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-xl bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-[#E4E4E7] dark:border-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4 text-[#65A30D] dark:text-[#84CC16]" strokeWidth={1.75} />
            <span>{language === 'th' ? 'วิธีรับแจ้งเตือน Telegram' : 'Telegram Guide'}</span>
          </button>

          {isAdmin && (
            <button
              onClick={handleOpenAdd}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" strokeWidth={1.75} />
              <span>{language === 'th' ? 'เพิ่มผู้ใช้งานใหม่' : 'Add User'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Admin Authority & 2-Level RBAC Notice Banner */}
      <div className="p-4 rounded-2xl bg-[#ECFCCB]/45 dark:bg-[#84CC16]/10 border border-[#84CC16]/40 dark:border-[#84CC16]/30 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#4D7C0F] dark:text-[#A3E635] mt-0.5 shrink-0" strokeWidth={1.75} />
        <div className="text-xs">
          <span className="font-bold text-[#18181B] dark:text-zinc-100 block">
            {language === 'th'
              ? 'การแบ่งสิทธิ์ผู้ใช้งาน 2 ระดับ (Admin / User) ตามขอบเขตระบบ'
              : '2-Level Role-Based Access Control (Admin / User)'}
          </span>
          <span className="text-zinc-600 dark:text-zinc-400 mt-0.5 block leading-relaxed">
            {language === 'th'
              ? 'Admin เข้าถึงได้ทุกหน้า รวมถึงจัดการผู้ใช้งานและตั้งค่าระบบส่วนกลาง • User ดู Dashboard, แผนผัง, Logs, รายงาน และเพิ่ม/แก้ไข/ลบอุปกรณ์ได้ (ไม่แสดงเมนูจัดการผู้ใช้และตั้งค่าระบบส่วนกลาง)'
              : 'Admin has full access including User Management & Global Settings • User can monitor dashboards, maps, logs, reports, and manage devices (User Management & Global Settings are hidden).'}
          </span>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F7F9] dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 text-[11px] font-semibold uppercase tracking-wider border-b border-[#E4E4E7] dark:border-zinc-800">
              <tr>
                <th className="py-3.5 px-4">User & Username</th>
                <th className="py-3.5 px-3">Role</th>
                <th className="py-3.5 px-3">Telegram Bot Alert</th>
                <th className="py-3.5 px-3">Notification Email</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-4 text-right">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-zinc-800">
              {users.map(u => {
                const isUserAdmin = u.role === 'Admin';
                const isPrimaryAdmin = u.username === 'superadmin';
                const isSelf = currentUser?.id === u.id;
                const isTelegramBound = !!u.telegramChatId && u.telegramChatId.trim().length > 0;

                return (
                  <tr key={u.id} className="hover:bg-[#F6F7F9]/80 dark:hover:bg-zinc-800/40 transition-colors">
                    {/* User & Username */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl font-bold flex items-center justify-center text-xs ${
                          isUserAdmin
                            ? 'bg-[#18181B] dark:bg-zinc-100 text-[#84CC16] dark:text-[#18181B]'
                            : 'bg-[#F6F7F9] dark:bg-zinc-800 text-[#18181B] dark:text-zinc-200 border border-[#E4E4E7] dark:border-zinc-700'
                        }`}>
                          {u.name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#18181B] dark:text-zinc-100">
                              {u.name}
                            </span>
                            {isSelf && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ECFCCB] text-[#3F6212] dark:bg-[#84CC16]/15 dark:text-[#A3E635]">
                                YOU
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-zinc-500 block">
                            User: <code className="font-mono text-zinc-700 dark:text-zinc-300 font-semibold">{u.username || u.email.split('@')[0]}</code>
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Role */}
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          isUserAdmin
                            ? 'bg-[#18181B] text-[#A3E635] border-[#18181B] dark:bg-zinc-100 dark:text-[#18181B] dark:border-zinc-100'
                            : 'bg-[#F6F7F9] text-zinc-700 border-[#E4E4E7] dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        <Shield className="w-3 h-3" strokeWidth={1.75} />
                        {isUserAdmin ? 'Admin' : 'User'}
                      </span>
                    </td>

                    {/* Telegram Account Binding */}
                    <td className="py-3.5 px-3 font-mono">
                      {isTelegramBound ? (
                        <div className="flex items-center gap-1.5 text-[#4D7C0F] dark:text-[#A3E635]">
                          <div className="w-5 h-5 bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#4D7C0F] dark:text-[#A3E635] rounded-lg flex items-center justify-center">
                            <Send className="w-3 h-3" strokeWidth={1.75} />
                          </div>
                          <span className="text-[11px] font-semibold font-mono tabular-nums">
                            {u.telegramChatId}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenBinding(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-sans font-medium text-zinc-600 dark:text-zinc-400 hover:text-[#3F6212] dark:hover:text-[#A3E635] hover:bg-[#ECFCCB]/60 dark:hover:bg-[#84CC16]/15 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 transition-colors cursor-pointer"
                        >
                          <Send className="w-3 h-3" strokeWidth={1.75} />
                          <span>+ ผูก Telegram</span>
                        </button>
                      )}
                    </td>

                    {/* Notification Email */}
                    <td className="py-3.5 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                        <span>{u.notificationEmail || u.email}</span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider ${
                          u.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {u.status === 'active' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                        )}
                        <span>{u.status}</span>
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Reset Password Button */}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleOpenPasswordReset(u)}
                            className="p-1.5 text-zinc-600 dark:text-zinc-300 hover:text-[#18181B] dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 transition-colors cursor-pointer"
                            title="Admin: Reset Password"
                          >
                            <Key className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        )}

                        {/* Telegram & Email Binding Button */}
                        <button
                          type="button"
                          onClick={() => handleOpenBinding(u)}
                          className="p-1.5 text-[#4D7C0F] dark:text-[#A3E635] hover:bg-[#ECFCCB]/60 dark:hover:bg-[#84CC16]/15 rounded-xl border border-[#84CC16]/40 dark:border-[#84CC16]/30 transition-colors cursor-pointer"
                          title="Manage Telegram & Email Notifications"
                        >
                          <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>

                        {/* Edit User Button */}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(u)}
                            className="p-1.5 text-zinc-600 dark:text-zinc-300 hover:text-[#18181B] dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 transition-colors cursor-pointer"
                            title="Edit User Details"
                          >
                            <Edit2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        )}

                        {/* Delete User Button */}
                        {isAdmin && !isSelf && !isPrimaryAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmUser(u)}
                            className="p-1.5 text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 hover:border-red-300 transition-colors cursor-pointer"
                            title="Delete User Account"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reset Password Modal (Admin Feature) */}
      {passwordModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7] dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#18181B] dark:bg-zinc-100 text-[#84CC16] dark:text-[#18181B] flex items-center justify-center">
                  <Key className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'กำหนดรหัสผ่านใหม่ (Admin Password Reset)' : 'Reset User Password'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalUser(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-700 text-xs">
              <span className="font-semibold text-[#18181B] dark:text-zinc-100 block">
                {passwordModalUser.name} ({passwordModalUser.role})
              </span>
              <span className="text-zinc-500 font-mono text-[11px]">
                Username: {passwordModalUser.username || passwordModalUser.email}
              </span>
            </div>

            <form onSubmit={handleSavePasswordReset} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                  รหัสผ่านใหม่ (New Password) *
                </label>
                <input
                  type="text"
                  required
                  value={newPasswordValue}
                  onChange={e => setNewPasswordValue(e.target.value)}
                  placeholder="พิมพ์รหัสผ่านใหม่..."
                  className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordModalUser(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] cursor-pointer"
                >
                  บันทึกรหัสผ่านใหม่
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Telegram & Email Notification Binding Modal */}
      {bindingModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7] dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#ECFCCB] dark:bg-[#84CC16]/15 text-[#4D7C0F] dark:text-[#A3E635] flex items-center justify-center">
                  <Send className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                  {language === 'th' ? 'ผูกบัญชี Telegram และอีเมลแจ้งเตือน' : 'Bind Telegram & Email Alerts'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBindingModalUser(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="text-xs text-zinc-500">
              กำหนดช่องทางรับการแจ้งเตือนเฉพาะสำหรับคุณ <b className="text-[#18181B] dark:text-zinc-100">{bindingModalUser.name}</b>
            </div>

            <form onSubmit={handleSaveBinding} className="space-y-4 text-xs">
              {/* Telegram Notification Binding Card */}
              <div className="p-4 rounded-xl border border-[#84CC16]/40 dark:border-[#84CC16]/30 bg-[#ECFCCB]/35 dark:bg-[#84CC16]/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#3F6212] dark:text-[#A3E635] flex items-center gap-1.5 text-xs">
                    <Send className="w-4 h-4" strokeWidth={1.75} />
                    <span>การผูกบัญชี Telegram สำหรับรับแจ้งเตือน (Telegram Bot API)</span>
                  </span>
                </div>

                {/* Step 1: Start Telegram Bot via QR Code */}
                <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 space-y-2.5">
                  <div className="flex items-center gap-2 text-[#18181B] dark:text-zinc-100 font-semibold text-xs">
                    <span className="w-5 h-5 bg-[#18181B] dark:bg-zinc-100 text-[#84CC16] dark:text-[#18181B] rounded-lg text-[10px] flex items-center justify-center font-mono font-bold">1</span>
                    <span>เปิดบอท Telegram แล้วกด Start (/start)</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-relaxed">
                    สแกน QR Code หรือเปิดลิงก์เพื่อเริ่มแชทกับ Telegram Bot สำหรับรับข้อความแจ้งเตือนเมื่อเกิดเหตุอุปกรณ์ขัดข้อง:
                  </p>

                  <div className="flex flex-col sm:flex-row items-center gap-4 p-3 rounded-xl bg-[#F6F7F9] dark:bg-zinc-800/60 border border-[#E4E4E7] dark:border-zinc-700">
                    <div className="bg-white p-2 rounded-xl border border-[#E4E4E7] shrink-0">
                      {qrDataUrl ? (
                        <img src={qrDataUrl} alt="Telegram Bot QR Code" className="w-28 h-28 object-contain" />
                      ) : (
                        <div className="w-28 h-28 flex items-center justify-center text-[10px] text-zinc-400">
                          กำลังโหลด QR Code...
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5 text-left flex-1">
                      <div className="text-[11px] font-mono text-[#4D7C0F] dark:text-[#A3E635] font-semibold flex items-center gap-1.5">
                        <QrCode className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Bot: @fba_noc_kmutnb_bot</span>
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed">
                        เปิดแอป Telegram แล้วกด Start เพื่อให้บอทส่งแจ้งเตือนถึงผู้ใช้งานนี้ได้
                      </p>
                      <a
                        href={telegramBotUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] text-[11px] font-semibold transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                        <span>เปิดบอทในแอป Telegram</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Step 2: Enter Telegram Chat ID */}
                <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-[#E4E4E7] dark:border-zinc-800 space-y-2">
                  <div className="flex items-center gap-2 text-[#18181B] dark:text-zinc-100 font-semibold text-xs">
                    <span className="w-5 h-5 bg-[#18181B] dark:bg-zinc-100 text-[#84CC16] dark:text-[#18181B] rounded-lg text-[10px] flex items-center justify-center font-mono font-bold">2</span>
                    <span>กรอก Telegram Chat ID (ดูได้จาก @userinfobot)</span>
                  </div>
                  <div className="pt-1">
                    <label className="text-[11px] text-zinc-500 block mb-1.5">
                      Telegram Chat ID (ตัวเลขส่วนตัว เช่น <code className="font-mono">123456789</code> หรือ Group ID เช่น <code className="font-mono">-1001234567890</code>):
                    </label>
                    <input
                      type="text"
                      value={bindingTelegramChatId}
                      onChange={e => setBindingTelegramChatId(e.target.value)}
                      placeholder="123456789 หรือ -1001234567890"
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 font-mono focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                    />
                  </div>
                </div>
              </div>

              {/* Notification Email Section */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  อีเมล (Email สำหรับรับแจ้งเตือน):
                </label>
                <input
                  type="email"
                  value={bindingEmail}
                  onChange={e => setBindingEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 font-mono focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBindingModalUser(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] cursor-pointer"
                >
                  บันทึกการผูกบัญชี
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-[#F6F7F9] dark:bg-zinc-900">
              <h3 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
                {editingUser ? 'แก้ไขข้อมูลผู้ใช้ (Edit User)' : 'สร้างบัญชีผู้ใช้งานใหม่ (Add User)'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                    ชื่อผู้ใช้ (Username) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น somchai.p"
                    value={formData.username}
                    onChange={e => setFormData({ ...formData, username: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 font-mono focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                    ชื่อ - สกุล *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น สมชาย ประเสริฐ"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                  อีเมล (Email) *
                </label>
                <input
                  type="email"
                  required
                  placeholder="user@example.com"
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 font-mono focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                />
              </div>

              {/* Password field - Admin sets it */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    รหัสผ่านเข้าสู่ระบบ (Password) *
                  </label>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ECFCCB] text-[#3F6212] dark:bg-[#84CC16]/15 dark:text-[#A3E635]">
                    Admin Assigned
                  </span>
                </div>
                <input
                  type="text"
                  required
                  placeholder="••••••••••••"
                  value={formData.password}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 font-mono focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                    ระดับสิทธิ์ (Role)
                  </label>
                  <select
                    value={formData.role === 'Admin' ? 'Admin' : 'User'}
                    onChange={e => setFormData({ ...formData, role: e.target.value as UserRole })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                  >
                    <option value="Admin">Admin (ผู้ดูแลระบบ)</option>
                    <option value="User">User (ผู้ใช้งานทั่วไป)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                    สถานะ (Status)
                  </label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/70 text-[#18181B] dark:text-zinc-100 focus:outline-none focus:border-[#18181B] dark:focus:border-[#84CC16]"
                  >
                    <option value="active">Active (เปิดใช้งาน)</option>
                    <option value="inactive">Inactive (ระงับ)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E4E7] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] cursor-pointer"
                >
                  {editingUser ? 'บันทึกการแก้ไข' : 'สร้างบัญชีผู้ใช้'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteConfirmUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
            <h4 className="text-sm font-bold text-[#18181B] dark:text-zinc-100">
              ยืนยันการลบบัญชีผู้ใช้?
            </h4>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              คุณต้องการลบบัญชี <b className="text-[#18181B] dark:text-zinc-100">{deleteConfirmUser.name}</b> ({deleteConfirmUser.email}) หรือไม่?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmUser(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deleteConfirmUser.id)}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                ยืนยันลบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Telegram Alert Guide Modal */}
      <TelegramAlertGuideModal
        isOpen={telegramGuideOpen}
        onClose={() => setTelegramGuideOpen(false)}
      />
    </div>
  );
};
