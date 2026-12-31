export interface RouteTheme {
  id: string;
  isDark: boolean;
  shellBg: string;
  shellText: string;
  navClass: string;
  navBrandPrimary: string;
  navBrandAccent: string;
  navSubText: string;
  navPillContainer: string;
  navLinkActive: string;
  navLinkInactive: string;
  sidebarClass: string;
  sidebarActiveClass: string;
  sidebarInactiveClass: string;
  sidebarIndicatorClass: string;
  footerClass: string;
  footerTextClass: string;
  accentColorHex: string;
}

export const ROUTE_THEMES: Record<string, RouteTheme> = {
  landing: {
    id: 'landing',
    isDark: true,
    shellBg: 'bg-[#03120c] text-emerald-50 selection:bg-lime-400 selection:text-slate-950',
    shellText: 'text-emerald-50',
    navClass: 'bg-[#03120c]/75 backdrop-blur-xl border-b border-lime-400/15',
    navBrandPrimary: 'text-white',
    navBrandAccent: 'text-lime-400',
    navSubText: 'text-emerald-300/70',
    navPillContainer: 'bg-[#061e15]/90 border-lime-400/20',
    navLinkActive: 'text-lime-300 bg-lime-400/15 border border-lime-400/35',
    navLinkInactive: 'text-emerald-100/70 hover:text-white hover:bg-emerald-900/40',
    sidebarClass: 'bg-[#04160f]/95 border-r border-lime-400/15 text-emerald-100',
    sidebarActiveClass: 'text-lime-300 bg-lime-400/10 border border-lime-400/30',
    sidebarInactiveClass: 'text-emerald-200/70 hover:text-white hover:bg-emerald-900/30 border border-transparent',
    sidebarIndicatorClass: 'bg-lime-400',
    footerClass: 'bg-[#020c08] border-t border-lime-400/15',
    footerTextClass: 'text-emerald-200/60',
    accentColorHex: '#84cc16',
  },
  dashboard: {
    id: 'dashboard',
    isDark: true,
    shellBg: 'bg-[#0c0f14] text-slate-100 selection:bg-cyan-400 selection:text-slate-950',
    shellText: 'text-slate-100',
    navClass: 'bg-[#10141c]/95 backdrop-blur-md border-b border-cyan-500/20',
    navBrandPrimary: 'text-white',
    navBrandAccent: 'text-cyan-400',
    navSubText: 'text-slate-400',
    navPillContainer: 'bg-[#161c26] border-slate-700/80',
    navLinkActive: 'text-cyan-300 bg-cyan-500/15 border border-cyan-400/40',
    navLinkInactive: 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70',
    sidebarClass: 'bg-[#10141c] border-r border-slate-800 text-slate-200',
    sidebarActiveClass: 'text-cyan-300 bg-cyan-500/10 border border-cyan-500/35',
    sidebarInactiveClass: 'text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent',
    sidebarIndicatorClass: 'bg-cyan-400',
    footerClass: 'bg-[#0a0d12] border-t border-slate-800',
    footerTextClass: 'text-slate-500',
    accentColorHex: '#22d3ee',
  },
  campus: {
    id: 'campus',
    isDark: false,
    shellBg: 'bg-[#ebe6d8] text-[#1d3126] selection:bg-[#2d5a42] selection:text-white',
    shellText: 'text-[#1d3126]',
    navClass: 'bg-[#f4f0e6]/95 backdrop-blur-md border-b border-[#c9bfa8]',
    navBrandPrimary: 'text-[#1b3326]',
    navBrandAccent: 'text-[#3d6b4f]',
    navSubText: 'text-[#5b6d5e]',
    navPillContainer: 'bg-[#e5decb] border-[#c8beaa]',
    navLinkActive: 'text-white bg-[#2c553f] border border-[#2c553f]',
    navLinkInactive: 'text-[#3b4f41] hover:text-[#1b3326] hover:bg-[#dad1bc]',
    sidebarClass: 'bg-[#f3efe4] border-r border-[#cfc5af] text-[#1d3126]',
    sidebarActiveClass: 'text-white bg-[#2c553f] border border-[#2c553f] shadow-sm',
    sidebarInactiveClass: 'text-[#44594a] hover:text-[#1b3326] hover:bg-[#e5decb] border border-transparent',
    sidebarIndicatorClass: 'bg-[#6b8e6e]',
    footerClass: 'bg-[#e6e0d0] border-t border-[#cfc5af]',
    footerTextClass: 'text-[#4f6152]',
    accentColorHex: '#2c553f',
  },
  calculator: {
    id: 'calculator',
    isDark: false,
    shellBg: 'bg-[#faf7ef] text-[#162920] selection:bg-[#14452f] selection:text-white',
    shellText: 'text-[#162920]',
    navClass: 'bg-white/95 backdrop-blur-md border-b border-[#e5dfd0]',
    navBrandPrimary: 'text-[#14452f]',
    navBrandAccent: 'text-[#d97706]',
    navSubText: 'text-[#5c6b62]',
    navPillContainer: 'bg-[#f2ede0] border-[#e2dac8]',
    navLinkActive: 'text-white bg-[#14452f] border border-[#14452f]',
    navLinkInactive: 'text-[#41574a] hover:text-[#14452f] hover:bg-[#e9e2d2]',
    sidebarClass: 'bg-[#fffdf8] border-r border-[#e5dfd0] text-[#162920]',
    sidebarActiveClass: 'text-[#14452f] font-bold bg-[#eaf3ed] border border-[#b7d6c2]',
    sidebarInactiveClass: 'text-[#536459] hover:text-[#14452f] hover:bg-[#f4efe2] border border-transparent',
    sidebarIndicatorClass: 'bg-[#d97706]',
    footerClass: 'bg-[#f4efe3] border-t border-[#e5dfd0]',
    footerTextClass: 'text-[#5c6b62]',
    accentColorHex: '#14452f',
  },
  simulator: {
    id: 'simulator',
    isDark: true,
    shellBg: 'bg-[#080518] text-indigo-50 selection:bg-cyan-400 selection:text-slate-950',
    shellText: 'text-indigo-50',
    navClass: 'bg-[#0d0826]/95 backdrop-blur-xl border-b border-indigo-500/30',
    navBrandPrimary: 'text-white',
    navBrandAccent: 'text-cyan-400',
    navSubText: 'text-indigo-300/75',
    navPillContainer: 'bg-[#150f3a] border-indigo-500/30',
    navLinkActive: 'text-slate-950 bg-cyan-400 border border-cyan-300',
    navLinkInactive: 'text-indigo-200/75 hover:text-white hover:bg-indigo-900/50',
    sidebarClass: 'bg-[#0c0722] border-r border-indigo-500/25 text-indigo-100',
    sidebarActiveClass: 'text-cyan-300 bg-indigo-900/60 border border-cyan-400/40',
    sidebarInactiveClass: 'text-indigo-200/70 hover:text-white hover:bg-indigo-950/80 border border-transparent',
    sidebarIndicatorClass: 'bg-cyan-400',
    footerClass: 'bg-[#060312] border-t border-indigo-500/25',
    footerTextClass: 'text-indigo-300/60',
    accentColorHex: '#22d3ee',
  },
  scenarios: {
    id: 'scenarios',
    isDark: false,
    shellBg: 'bg-[#eef4fb] text-[#0f2942] selection:bg-[#f97316] selection:text-white',
    shellText: 'text-[#0f2942]',
    navClass: 'bg-white/95 backdrop-blur-md border-b border-[#d5e3f3]',
    navBrandPrimary: 'text-[#0f2942]',
    navBrandAccent: 'text-[#ea580c]',
    navSubText: 'text-[#526f8f]',
    navPillContainer: 'bg-[#e6effa] border-[#cde0f5]',
    navLinkActive: 'text-white bg-[#1d4ed8] border border-[#1d4ed8]',
    navLinkInactive: 'text-[#395575] hover:text-[#0f2942] hover:bg-[#dce8f7]',
    sidebarClass: 'bg-white border-r border-[#d5e3f3] text-[#0f2942]',
    sidebarActiveClass: 'text-[#1d4ed8] font-bold bg-[#eff6ff] border border-[#bfdbfe]',
    sidebarInactiveClass: 'text-[#486581] hover:text-[#0f2942] hover:bg-[#f1f6fc] border border-transparent',
    sidebarIndicatorClass: 'bg-[#f97316]',
    footerClass: 'bg-[#e4edf8] border-t border-[#d5e3f3]',
    footerTextClass: 'text-[#486581]',
    accentColorHex: '#f97316',
  },
  ai: {
    id: 'ai',
    isDark: true,
    shellBg: 'bg-[#050e1c] text-slate-100 selection:bg-teal-400 selection:text-slate-950',
    shellText: 'text-slate-100',
    navClass: 'bg-[#071324]/95 backdrop-blur-xl border-b border-teal-400/20',
    navBrandPrimary: 'text-white',
    navBrandAccent: 'text-teal-300',
    navSubText: 'text-teal-200/70',
    navPillContainer: 'bg-[#0c1d34] border-teal-500/25',
    navLinkActive: 'text-slate-950 bg-teal-400 border border-teal-300',
    navLinkInactive: 'text-slate-300 hover:text-white hover:bg-teal-950/60',
    sidebarClass: 'bg-[#071222] border-r border-teal-500/20 text-slate-200',
    sidebarActiveClass: 'text-teal-300 bg-teal-950/70 border border-teal-400/35',
    sidebarInactiveClass: 'text-slate-400 hover:text-white hover:bg-slate-900/70 border border-transparent',
    sidebarIndicatorClass: 'bg-teal-400',
    footerClass: 'bg-[#040a14] border-t border-teal-500/15',
    footerTextClass: 'text-slate-500',
    accentColorHex: '#2dd4bf',
  },
  reports: {
    id: 'reports',
    isDark: false,
    shellBg: 'bg-[#f6f1e7] text-[#222522] selection:bg-[#1b4d3e] selection:text-white',
    shellText: 'text-[#222522]',
    navClass: 'bg-[#fbf8f2]/95 backdrop-blur-md border-b border-[#dfd4c1]',
    navBrandPrimary: 'text-[#1b4d3e]',
    navBrandAccent: 'text-[#9a6b3b]',
    navSubText: 'text-[#6c6458]',
    navPillContainer: 'bg-[#efe8da] border-[#dcd0bc]',
    navLinkActive: 'text-white bg-[#1b4d3e] border border-[#1b4d3e]',
    navLinkInactive: 'text-[#4d4a42] hover:text-[#1b4d3e] hover:bg-[#e5dccb]',
    sidebarClass: 'bg-[#faf6ee] border-r border-[#dfd4c1] text-[#222522]',
    sidebarActiveClass: 'text-[#1b4d3e] font-bold bg-[#edf3ef] border border-[#bfd3c6]',
    sidebarInactiveClass: 'text-[#5c574d] hover:text-[#1b4d3e] hover:bg-[#f0e9db] border border-transparent',
    sidebarIndicatorClass: 'bg-[#9a6b3b]',
    footerClass: 'bg-[#efe9dc] border-t border-[#dfd4c1]',
    footerTextClass: 'text-[#6c6458]',
    accentColorHex: '#9a6b3b',
  },
  settings: {
    id: 'settings',
    isDark: false,
    shellBg: 'bg-[#f4f5f7] text-[#1e293b] selection:bg-[#0d9488] selection:text-white',
    shellText: 'text-[#1e293b]',
    navClass: 'bg-white/95 backdrop-blur-md border-b border-slate-200',
    navBrandPrimary: 'text-slate-900',
    navBrandAccent: 'text-teal-600',
    navSubText: 'text-slate-500',
    navPillContainer: 'bg-slate-100 border-slate-200',
    navLinkActive: 'text-white bg-teal-600 border border-teal-600',
    navLinkInactive: 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70',
    sidebarClass: 'bg-white border-r border-slate-200 text-slate-700',
    sidebarActiveClass: 'text-teal-700 font-bold bg-teal-50 border border-teal-200',
    sidebarInactiveClass: 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent',
    sidebarIndicatorClass: 'bg-teal-600',
    footerClass: 'bg-slate-100 border-t border-slate-200',
    footerTextClass: 'text-slate-500',
    accentColorHex: '#0d9488',
  },
};

export function getRouteTheme(pathname: string): RouteTheme {
  if (pathname === '/') return ROUTE_THEMES.landing;
  if (pathname.startsWith('/dashboard')) return ROUTE_THEMES.dashboard;
  if (pathname.startsWith('/campus')) return ROUTE_THEMES.campus;
  if (pathname.startsWith('/calculator')) return ROUTE_THEMES.calculator;
  if (pathname.startsWith('/simulator') || pathname.startsWith('/impact-lab')) return ROUTE_THEMES.simulator;
  if (pathname.startsWith('/scenarios')) return ROUTE_THEMES.scenarios;
  if (pathname.startsWith('/ai')) return ROUTE_THEMES.ai;
  if (pathname.startsWith('/reports')) return ROUTE_THEMES.reports;
  if (pathname.startsWith('/settings')) return ROUTE_THEMES.settings;
  return ROUTE_THEMES.dashboard;
}
