import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { ToastContainer } from './components/common/ToastContainer';
import { IncidentDiagnosisModal } from './components/alerts/IncidentDiagnosisModal';
import { DeviceDetailModal } from './components/devices/DeviceDetailModal';
import { Device } from './types';

// Views
import { DashboardView } from './components/dashboard/DashboardView';
import { DeviceListView } from './components/devices/DeviceListView';
import { WifiHeatmapView } from './components/wifi/WifiHeatmapView';
import { TopologyView } from './components/topology/TopologyView';
import { AlertsView } from './components/alerts/AlertsView';
import { LogsView } from './components/logs/LogsView';
import { ReportsView } from './components/reports/ReportsView';
import { UsersView } from './components/users/UsersView';
import { SettingsView } from './components/settings/SettingsView';
import { LoginView } from './components/auth/LoginView';

const MainLayout: React.FC = () => {
  const { currentView, currentUser, isAdmin, diagnosisAlert, closeIncidentDiagnosis } = useApp();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [deviceDetailTarget, setDeviceDetailTarget] = useState<Device | null>(null);
  const [systemTime, setSystemTime] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setSystemTime(now.toTimeString().split(' ')[0] + ' UTC');
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // When unauthenticated or explicitly on the login view, show full screen login portal
  if (!currentUser || currentView === 'login') {
    return (
      <div className="h-screen w-screen overflow-y-auto bg-[#F6F7F9] dark:bg-zinc-950 text-[#18181B] dark:text-zinc-100 font-sans antialiased">
        <LoginView />
        <ToastContainer />
      </div>
    );
  }

  const renderCurrentView = () => {
    switch (currentView) {
      case 'dashboard':
        return <DashboardView />;
      case 'devices':
        return <DeviceListView />;
      case 'wifi':
        return <WifiHeatmapView />;
      case 'topology':
        return <TopologyView />;
      case 'alerts':
        return <AlertsView />;
      case 'logs':
        return <LogsView />;
      case 'reports':
        return <ReportsView />;
      case 'users':
        return isAdmin ? <UsersView /> : <DashboardView />;
      case 'settings':
        return isAdmin ? <SettingsView /> : <DashboardView />;
      case 'login':
        return <LoginView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden print:h-auto print:overflow-visible bg-[#F6F7F9] dark:bg-zinc-950 print:bg-white text-[#18181B] dark:text-zinc-100 print:text-[#18181B] flex font-sans antialiased">
      {/* Navigation Sidebar (Full Height Column on Desktop, Drawer on Mobile) */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Workspace Column: Header + Scrollable Viewport + Status Footer */}
      <div className="flex-1 flex flex-col h-screen print:h-auto min-w-0 overflow-hidden print:overflow-visible">
        {/* Top Application Header */}
        <Header onToggleMobileSidebar={() => setIsMobileSidebarOpen(prev => !prev)} />

        {/* Dynamic Viewport Container */}
        <main
          id="main-content-viewport"
          className="flex-1 overflow-y-auto print:overflow-visible px-4 sm:px-6 lg:px-8 py-6 print:p-0 w-full"
        >
          <div className="max-w-7xl mx-auto print:max-w-none">
            {renderCurrentView()}
          </div>
        </main>

        {/* System Status Footer */}
        <footer className="print:hidden h-10 bg-white dark:bg-zinc-900 border-t border-[#E4E4E7] dark:border-zinc-800 px-4 sm:px-8 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 font-medium shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-[#84CC16] rounded-full inline-block"></span>
            <span className="text-[#18181B] dark:text-zinc-200 font-medium">Network Device &amp; AP Monitor • คณะบริหารธุรกิจ มจพ.</span>
          </div>
          <div className="hidden md:flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#10B981] font-medium text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
              สัญญาณเครือข่ายเสถียร
            </span>
          </div>
          <div className="font-mono tabular-nums text-xs text-zinc-500 dark:text-zinc-400">เวลา: {systemTime || '14:48:02 UTC'}</div>
        </footer>
      </div>

      {/* Global Toast Notifications Container */}
      <ToastContainer />

      {/* Global Incident Diagnosis Modal (วันนั้นเกิดอะไรขึ้น ทำไมระบบถึงขึ้นแจ้งเตือน) */}
      <IncidentDiagnosisModal
        alert={diagnosisAlert}
        isOpen={!!diagnosisAlert}
        onClose={closeIncidentDiagnosis}
        onOpenDevice={(dev) => setDeviceDetailTarget(dev)}
      />

      {/* Global Device Detail Modal (when inspected from incident report) */}
      {deviceDetailTarget && (
        <DeviceDetailModal
          device={deviceDetailTarget}
          isOpen={!!deviceDetailTarget}
          onClose={() => setDeviceDetailTarget(null)}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}

