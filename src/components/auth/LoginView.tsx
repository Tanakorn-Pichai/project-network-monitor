import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { AppLogo } from '../common/AppLogo';
import {
  Lock,
  UserCheck,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  Sun,
  Moon,
  Globe,
} from 'lucide-react';

export const LoginView: React.FC = () => {
  const {
    login,
    isDarkMode,
    toggleDarkMode,
    language,
    toggleLanguage,
  } = useApp();

  // Login credentials
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!identifier.trim()) {
      setErrorMessage(language === 'th' ? 'กรุณาระบุชื่อผู้ใช้หรืออีเมล' : 'Please enter username or email');
      return;
    }

    if (!password) {
      setErrorMessage(language === 'th' ? 'กรุณาระบุรหัสผ่าน' : 'Please enter password');
      return;
    }

    setIsLoading(true);
    const result = await login(identifier.trim(), password);
    setIsLoading(false);

    if (!result.success) {
      setErrorMessage(result.error || (language === 'th' ? 'ข้อมูลเข้าสู่ระบบไม่ถูกต้อง' : 'Invalid credentials'));
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-[#F6F7F9] dark:bg-zinc-950 text-[#18181B] dark:text-zinc-100 transition-colors duration-200">
      {/* Top Bar: University Branding & Theme/Language controls */}
      <header className="w-full border-b border-[#E4E4E7] dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between z-20">
        <div className="flex items-center gap-3">
          <AppLogo size="md" />
          <div>
            <div className="text-xs sm:text-sm font-bold tracking-tight text-[#18181B] dark:text-zinc-100">
              Network Device &amp; AP Monitor
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Faculty of Business Administration • KMUTNB
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Language Switch */}
          <button
            type="button"
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 transition-colors cursor-pointer"
            title="Toggle Language"
          >
            <Globe className="w-3.5 h-3.5 text-[#18181B] dark:text-[#84CC16]" strokeWidth={1.75} />
            <span>{language === 'th' ? 'TH' : 'EN'}</span>
          </button>

          {/* Theme Switch */}
          <button
            type="button"
            onClick={toggleDarkMode}
            className="p-2 text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 hover:bg-[#F6F7F9] dark:hover:bg-zinc-800 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 transition-colors cursor-pointer"
            title="Toggle Dark/Light Mode"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.75} /> : <Moon className="w-4 h-4 text-zinc-600" strokeWidth={1.75} />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md">
          {/* Card Container */}
          <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
            {/* Header banner */}
            <div className="px-6 pt-6 pb-5 border-b border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECFCCB] dark:bg-lime-950/60 text-[#3F6212] dark:text-[#84CC16] text-[11px] font-semibold mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-[#84CC16]" />
                <span>FBA • KMUTNB NOC</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#18181B] dark:text-zinc-100">
                {language === 'th' ? 'เข้าสู่ระบบจัดการเครือข่าย' : 'Network NOC Sign-In'}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                {language === 'th'
                  ? 'ระบบเฝ้าระวังอุปกรณ์ Switch, AP และโครงข่าย คณะบริหารธุรกิจ มจพ.'
                  : 'KMUTNB Faculty of Business Administration - Network Operations Center'}
              </p>
            </div>

            {/* Error Notification Banner */}
            {errorMessage && (
              <div className="mx-6 mt-5 p-3.5 rounded-xl bg-[#FEF2F2] dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-[#DC2626] dark:text-red-200 flex items-start gap-2.5 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 text-[#EF4444] mt-0.5" strokeWidth={1.75} />
                <div>
                  <span className="font-semibold block">
                    {language === 'th' ? 'การเข้าสู่ระบบไม่สำเร็จ' : 'Authentication Error'}
                  </span>
                  <span className="text-[11px] mt-0.5 block opacity-90">{errorMessage}</span>
                </div>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handlePasswordLogin} className="p-6 space-y-4">
              {/* Username or Email Input */}
              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                  {language === 'th' ? 'ชื่อผู้ใช้งาน หรือ อีเมล (Username / Email)' : 'Username or Email Address'} *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
                    <UserCheck className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={e => {
                      setIdentifier(e.target.value);
                      setErrorMessage('');
                    }}
                    placeholder="เช่น superadmin หรือ admin@fba.kmutnb.ac.th"
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/80 text-[#18181B] dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-[#18181B] dark:focus:border-[#84CC16] transition-colors"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {language === 'th' ? 'รหัสผ่าน (Password)' : 'Password'} *
                  </label>
                  <span className="text-[11px] text-zinc-400">
                    {language === 'th' ? 'จากผู้ดูแลระบบ (Admin)' : 'Issued by Admin'}
                  </span>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
                    <Lock className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={e => {
                      setPassword(e.target.value);
                      setErrorMessage('');
                    }}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-10 py-2.5 text-xs rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-[#F6F7F9] dark:bg-zinc-800/80 text-[#18181B] dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-[#18181B] dark:focus:border-[#84CC16] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-[#18181B] dark:hover:text-zinc-200 transition-colors cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.75} /> : <Eye className="w-4 h-4" strokeWidth={1.75} />}
                  </button>
                </div>
              </div>

              {/* Remember me option */}
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#18181B] dark:accent-[#84CC16] focus:ring-0"
                  />
                  <span>{language === 'th' ? 'จดจำการเข้าสู่ระบบบนเครื่องนี้' : 'Remember my session'}</span>
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-[#27272A] dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-[#18181B] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? (
                  <span>{language === 'th' ? 'กำลังตรวจสอบสิทธิ์...' : 'Authenticating...'}</span>
                ) : (
                  <>
                    <span>{language === 'th' ? 'เข้าสู่ระบบ (Sign In)' : 'Sign In'}</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-[#E4E4E7] dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 px-4 py-3 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
        คณะบริหารธุรกิจ มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ (KMUTNB FBA) © 2026
      </footer>
    </div>
  );
};
