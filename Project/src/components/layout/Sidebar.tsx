import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { RouteTheme } from '../../styles/pageThemes';
import {
  LayoutDashboard,
  ClipboardList,
  Calculator,
  Cpu,
  Sliders,
  BarChart3,
  Compass,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';

export const SIDEBAR_ITEMS = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, badge: 'Cmd' },
  { name: 'Campus Data', path: '/calculator?tab=history', icon: ClipboardList, badge: null },
  { name: 'Impact Calculator', path: '/calculator', icon: Calculator, badge: 'Lab' },
  { name: 'AI Advisor', path: '/ai', icon: Cpu, badge: 'Gemini' },
  { name: 'Impact Lab', path: '/simulator', icon: Sliders, badge: 'Sim' },
  { name: 'Scenarios', path: '/scenarios', icon: BarChart3, badge: null },
  { name: '3D Campus', path: '/campus', icon: Compass, badge: 'Map' },
  { name: 'Reports', path: '/reports', icon: FileText, badge: 'PDF' },
  { name: 'Settings', path: '/settings', icon: Settings, badge: null },
];

export default function Sidebar({
  theme,
  collapsed,
  onToggleCollapse,
}: {
  theme: RouteTheme;
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const location = useLocation();

  return (
    <aside
      className={`hidden md:flex fixed top-16 left-0 bottom-0 z-40 flex-col transition-all duration-300 select-none print:hidden ${
        theme.sidebarClass
      } ${collapsed ? 'w-20' : 'w-64'}`}
    >
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-current/10">
        {!collapsed && (
          <span className="text-[11px] font-mono uppercase tracking-wider opacity-70 font-semibold truncate">
            Workspace Suite
          </span>
        )}
        <button
          onClick={onToggleCollapse}
          className={`p-1.5 rounded-lg border border-current/15 opacity-75 hover:opacity-100 transition-opacity ${
            collapsed ? 'mx-auto' : ''
          }`}
          title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          aria-label={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
        {SIDEBAR_ITEMS.map((item) => {
          const hasQuery = item.path.includes('?');
          const isActive = hasQuery
            ? `${location.pathname}${location.search}` === item.path
            : location.pathname === item.path && !location.search.includes('tab=history');
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              to={item.path}
              title={collapsed ? item.name : undefined}
              className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-mono transition-all group ${
                isActive ? theme.sidebarActiveClass : theme.sidebarInactiveClass
              }`}
            >
              <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-105" />

              {!collapsed && (
                <div className="flex-1 flex items-center justify-between truncate">
                  <span className="truncate">{item.name}</span>
                  {item.badge && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full border border-current/20 opacity-80 font-mono font-semibold">
                      {item.badge}
                    </span>
                  )}
                </div>
              )}

              {isActive && (
                <motion.div
                  layoutId="active-nav-indicator"
                  className={`absolute left-0 top-2 bottom-2 w-1 rounded-r-full ${theme.sidebarIndicatorClass}`}
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
                />
              )}
            </Link>
          );
        })}
      </nav>

      {!collapsed ? (
        <div className="p-3.5 border-t border-current/10 text-[10px] font-mono opacity-80 space-y-1">
          <div className="flex items-center justify-between font-semibold">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: theme.accentColorHex }} />
              <span>GHG Protocol</span>
            </span>
            <span>Tier 1</span>
          </div>
          <p className="text-[9px] opacity-70 leading-tight">
            Deterministic MySQL & Gemini Intelligence Engine.
          </p>
        </div>
      ) : (
        <div className="p-3 border-t border-current/10 flex justify-center">
          <ShieldCheck className="w-4 h-4" style={{ color: theme.accentColorHex }} />
        </div>
      )}
    </aside>
  );
}
