import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../../utils/api';
import { DatabaseHealth } from '../../types';
import { RouteTheme } from '../../styles/pageThemes';
import {
  Leaf,
  LayoutDashboard,
  Calculator,
  Sliders,
  BarChart3,
  Compass,
  Cpu,
  FileText,
  Menu,
  X,
  Database,
  Settings,
} from 'lucide-react';

const NAV_ITEMS = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Calculator', path: '/calculator', icon: Calculator },
  { name: 'Impact Lab', path: '/simulator', icon: Sliders },
  { name: 'Scenarios', path: '/scenarios', icon: BarChart3 },
  { name: '3D Campus', path: '/campus', icon: Compass },
  { name: 'AI Advisor', path: '/ai', icon: Cpu },
  { name: 'Reports', path: '/reports', icon: FileText },
  { name: 'Settings', path: '/settings', icon: Settings },
];

export default function Navbar({ theme }: { theme: RouteTheme }) {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ connected: boolean; model: string } | null>(null);
  const [dbHealth, setDbHealth] = useState<DatabaseHealth | null>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    let isMounted = true;
    api.getAiStatus()
      .then((status) => {
        if (isMounted) setAiStatus(status);
      })
      .catch(() => {
        if (isMounted) setAiStatus({ connected: false, model: 'gemini-flash-lite-latest' });
      });

    api.getDatabaseHealth()
      .then((health) => {
        if (isMounted) setDbHealth(health);
      })
      .catch((err) => {
        if (isMounted) {
          setDbHealth({
            status: 'disconnected',
            connected: false,
            storage_mode: 'storage_unavailable',
            database: 'MySQL 8.0',
            latency_ms: 0,
            error: err.message,
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const statusPillBase = theme.isDark
    ? 'bg-slate-900/90 border-slate-700/80'
    : 'bg-white border-slate-300/80 shadow-xs';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 print:hidden ${
        scrolled ? 'py-2 shadow-lg' : 'py-3'
      } ${theme.navClass}`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm transition-transform group-hover:scale-105"
            style={{ backgroundColor: theme.accentColorHex }}
          >
            <Leaf className="w-4 h-4 text-white" />
          </div>
          <div className="flex flex-col">
            <span className={`text-lg font-bold tracking-tight font-space ${theme.navBrandPrimary}`}>
              Green<span className={theme.navBrandAccent}>Campus</span>
            </span>
            <span className={`text-[9px] tracking-wider uppercase font-mono hidden sm:inline ${theme.navSubText}`}>
              Environmental Intelligence
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className={`hidden xl:flex items-center gap-1 border px-2 py-1 rounded-full ${theme.navPillContainer}`}>
          {NAV_ITEMS.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`px-3 py-1.5 rounded-full text-xs font-mono font-medium transition-all flex items-center gap-1.5 ${
                  isActive ? theme.navLinkActive : theme.navLinkInactive
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Telemetry Pills */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <div
            title={
              dbHealth?.connected
                ? `Connected to ${dbHealth.database_name || 'greencampus_db'} (${dbHealth.latency_ms}ms)`
                : dbHealth?.error || 'Database disconnected'
            }
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono ${statusPillBase} ${
              dbHealth?.connected
                ? theme.isDark
                  ? 'text-emerald-400'
                  : 'text-emerald-700'
                : theme.isDark
                ? 'text-rose-400'
                : 'text-rose-700'
            }`}
          >
            <Database className="w-3 h-3" />
            <span>{dbHealth?.connected ? 'MYSQL 8.0' : 'DB OFFLINE'}</span>
          </div>

          <div
            title={aiStatus?.connected ? `Live: ${aiStatus.model}` : 'Gemini standby'}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono ${statusPillBase} ${
              aiStatus?.connected
                ? theme.isDark
                  ? 'text-teal-300'
                  : 'text-teal-700'
                : theme.isDark
                ? 'text-amber-300'
                : 'text-amber-700'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                aiStatus?.connected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span>{aiStatus?.connected ? 'GEMINI LIVE' : 'AI STANDBY'}</span>
          </div>
        </div>

        {/* Mobile menu button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className={`xl:hidden p-2 rounded-lg border ${statusPillBase} ${theme.navBrandPrimary}`}
          aria-label="Toggle Navigation"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile / Tablet Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className={`xl:hidden border-b px-4 pt-3 pb-5 ${theme.navClass}`}
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {NAV_ITEMS.map((item) => {
                const isActive = location.pathname === item.path;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-mono font-medium ${
                      isActive ? theme.navLinkActive : theme.navLinkInactive
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
