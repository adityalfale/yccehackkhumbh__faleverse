import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UploadCloud,
  BarChart3,
  Dna,
  BrainCircuit,
  Box,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  MessageSquareText,
  Glasses,
} from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';

const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', short: 'Home', num: '01', icon: LayoutDashboard },
  { path: '/upload', label: 'Upload Data', short: 'Upload', num: '02', icon: UploadCloud },
  { path: '/analysis', label: 'Data Analysis', short: 'Analysis', num: '03', icon: BarChart3 },
  { path: '/genetic-analysis', label: 'Genetic Analysis', short: 'Genetic', num: '04', icon: Dna },
  { path: '/model-training', label: 'Test and Train Model', short: 'ML Lab', num: '05', icon: BrainCircuit },
  { path: '/explorer', label: 'Interactive Explorer', short: 'Explorer', num: '06', icon: Box },
  { path: '/reports', label: 'Evaluation & Reports', short: 'Reports', num: '07', icon: FileText },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { sidebarCollapsed, toggleSidebar, assistantOpen, setAssistantOpen, backendOnline } =
    useAppStore();

  const currentItem = NAV_ITEMS.find((i) => location.pathname.startsWith(i.path));

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col lg:flex-row">
      {/* Desktop Fixed Collapsible Left Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 bg-surface border-r border-line transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-sidebar'
        }`}
        aria-label="Primary navigation"
      >
        {/* Brand */}
        <div className="h-topbar flex items-center justify-between px-4 border-b border-line">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
            title="BioScope Home"
          >
            <div className="w-8 h-8 rounded bg-accent text-white flex items-center justify-center shrink-0 font-heading font-bold text-sm tracking-tight">
              BS
            </div>
            {!sidebarCollapsed && (
              <div className="truncate">
                <div className="font-heading font-bold text-sm leading-tight text-ink">BioScope</div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-muted">
                  NiV Research Atlas
                </div>
              </div>
            )}
          </button>
          <button
            onClick={toggleSidebar}
            className="p-1.5 rounded text-muted hover:text-ink hover:bg-accent-subtle transition-colors"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Links (Strictly 5 sections) */}
        <nav className="flex-1 py-4 px-2.5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `group flex items-center gap-3 px-2.5 py-2.5 rounded text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent-subtle text-accent border border-accent/20'
                      : 'text-muted hover:text-ink hover:bg-canvas border border-transparent'
                  }`
                }
                title={sidebarCollapsed ? item.label : undefined}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.8} />
                {!sidebarCollapsed && (
                  <>
                    <span className="flex-1 truncate">{item.label}</span>
                    <span className="text-[10px] font-mono text-muted/70">{item.num}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer metadata */}
        <div className="p-3 border-t border-line">
          {!sidebarCollapsed ? (
            <div className="space-y-2">
              <button
                onClick={() => navigate('/explorer?vr=setup')}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded bg-immerse-bg text-white text-xs font-medium hover:bg-immerse-surface transition-colors"
              >
                <Glasses className="w-3.5 h-3.5" />
                Launch VR Mode
              </button>
              <div className="flex items-center justify-between text-[11px] text-muted px-1">
                <span className="flex items-center gap-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      backendOnline ? 'bg-accent' : 'bg-amber-500'
                    }`}
                  />
                  {backendOnline ? 'API Connected' : 'Local Mode'}
                </span>
                <span className="font-mono">NiV</span>
              </div>
            </div>
          ) : (
            <button
              onClick={() => navigate('/explorer?vr=setup')}
              className="w-full flex items-center justify-center p-2 rounded bg-immerse-bg text-white hover:bg-immerse-surface transition-colors"
              title="Launch VR Mode"
              aria-label="Launch VR Mode"
            >
              <Glasses className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[margin] duration-200 ${
          sidebarCollapsed ? 'lg:ml-[72px]' : 'lg:ml-sidebar'
        }`}
      >
        {/* Upper Bar (Desktop & Mobile compact top nav) */}
        <header className="sticky top-0 z-20 h-topbar bg-surface/95 backdrop-blur border-b border-line px-4 lg:px-8 flex items-center justify-between pt-safe">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => navigate('/')}
              className="lg:hidden w-7 h-7 rounded bg-accent text-white flex items-center justify-center font-heading font-bold text-xs shrink-0"
              aria-label="BioScope Home"
            >
              BS
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-[11px] font-mono text-muted uppercase tracking-wider">
                  {currentItem?.num ?? '00'} /
                </span>
                <h1 className="font-heading font-semibold text-sm sm:text-base text-ink truncate">
                  {currentItem?.label ?? 'BioScope'}
                </h1>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-mono text-muted bg-canvas border border-line px-2.5 py-1 rounded">
              Case Study: Nipah Virus (NiV)
            </span>
            <button
              onClick={() => setAssistantOpen(!assistantOpen)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-line bg-surface hover:bg-accent-subtle hover:border-accent/30 text-xs font-medium text-ink transition-colors"
              aria-label="Toggle MCP Research Assistant"
            >
              <MessageSquareText className="w-3.5 h-3.5 text-accent" />
              <span className="hidden sm:inline">Assistant</span>
            </button>
          </div>
        </header>

        {/* Central Workspace */}
        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (7 clearly identifiable icons) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur border-t border-line pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-7 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors min-h-[44px] ${
                    isActive ? 'text-accent' : 'text-muted'
                  }`
                }
              >
                <Icon className="w-5 h-5" strokeWidth={1.8} />
                <span className="truncate max-w-[64px]">{item.short}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
