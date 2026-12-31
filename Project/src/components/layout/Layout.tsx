import React, { ReactNode, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import { getRouteTheme } from '../../styles/pageThemes';
import { Leaf, ShieldCheck } from 'lucide-react';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const isLanding = location.pathname === '/';
  const theme = getRouteTheme(location.pathname);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const mainPadding = isLanding ? '' : sidebarCollapsed ? 'md:pl-20' : 'md:pl-64';

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-300 ${theme.shellBg}`}>
      <Navbar theme={theme} />

      <div className="flex-1 flex pt-16">
        {!isLanding && (
          <Sidebar
            theme={theme}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          />
        )}
        <main className={`flex-1 min-w-0 transition-all duration-300 ${mainPadding}`}>
          {children}
        </main>
      </div>

      <footer className={`py-6 transition-colors duration-300 print:hidden ${theme.footerClass} ${mainPadding}`}>
        <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-3 text-xs font-mono ${theme.footerTextClass}`}>
          <div className="flex items-center gap-2">
            <Leaf className="w-4 h-4" style={{ color: theme.accentColorHex }} />
            <span className="font-semibold">GreenCampus Platform</span>
            <span>—</span>
            <span>Auditable Environmental Intelligence</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: theme.accentColorHex }} />
              <span>EPA / GHG Protocol Verified</span>
            </span>
            <span>•</span>
            <span>MySQL 8.0 & Google Gemini</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
