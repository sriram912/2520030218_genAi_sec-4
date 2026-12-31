import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CanvasErrorBoundary, CanvasLoadingFallback } from '../components/3d/CanvasContainer';
import type { LandingViewMode } from '../components/3d/LandingHero3D';
import { api } from '../utils/api';
import { CampusSummary, Building } from '../types';
import {
  Globe,
  Compass,
  ArrowRight,
  Zap,
  TrendingDown,
  ShieldCheck,
  Cpu,
  Sliders,
  Sparkles,
  BarChart3,
  Layers,
  ChevronDown,
} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const LandingHero3D = lazy(() => import('../components/3d/LandingHero3D'));

export default function LandingPage() {
  const navigate = useNavigate();
  const pageRef = useRef<HTMLDivElement>(null);
  const [active3DView, setActive3DView] = useState<LandingViewMode>('hybrid');
  const [summaryData, setSummaryData] = useState<CampusSummary | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [storageMode, setStorageMode] = useState<string>('checking');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const [sumRes, bldRes, healthRes] = await Promise.all([
          api.getCampusSummary().catch(() => null),
          api.getBuildings().catch(() => []),
          api.getDatabaseHealth().catch(() => null),
        ]);
        if (!isMounted) return;

        if (sumRes?.latest) setSummaryData(sumRes.latest);
        if (Array.isArray(bldRes) && bldRes.length > 0) setBuildings(bldRes);
        if (healthRes?.storage_mode) setStorageMode(healthRes.storage_mode);
      } catch (err) {
        console.warn('Landing telemetry check notice:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.from('.cinema-reveal', {
        y: 34,
        opacity: 0,
        duration: 0.85,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '.cinema-bento',
          start: 'top 85%',
          once: true,
        },
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  const buildingCount = buildings.length;

  return (
    <div ref={pageRef} className="relative w-full bg-[#03120c] text-emerald-50 overflow-hidden">
      {/* ── LAYERED ATMOSPHERIC CINEMA HERO ──────────────────────────── */}
      <section className="relative w-full min-h-[92vh] flex items-center">
        {/* Background Atmospheric Lighting */}
        <div
          className="absolute -top-32 -left-32 w-[620px] h-[620px] rounded-full pointer-events-none blur-[140px] opacity-30"
          style={{ background: 'radial-gradient(circle, #84cc16 0%, #059669 45%, transparent 75%)' }}
        />

        {/* Full-bleed 3D Earth + Sustainable Campus Canvas */}
        <div className="absolute inset-0 z-0">
          <CanvasErrorBoundary>
            <Suspense fallback={<CanvasLoadingFallback text="Rendering Planetary Twin..." />}>
              <LandingHero3D
                viewMode={active3DView}
                buildings={buildings}
                onBuildingClick={(id) => navigate(`/campus?building=${id}`)}
              />
            </Suspense>
          </CanvasErrorBoundary>
          <div className="absolute inset-0 bg-gradient-to-r from-[#020c08]/95 via-[#03120c]/65 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#03120c] to-transparent pointer-events-none" />
        </div>

        {/* 3D Camera Mode Floating Pill (Top Right) */}
        <div className="absolute top-6 right-6 z-20 flex items-center bg-[#041a11]/90 border border-lime-400/30 rounded-full p-1 backdrop-blur-md shadow-xl">
          {[
            { id: 'hybrid' as LandingViewMode, label: 'Orbit + Campus', icon: Layers },
            { id: 'earth' as LandingViewMode, label: 'Planet', icon: Globe },
            { id: 'campus' as LandingViewMode, label: 'Campus', icon: Compass },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActive3DView(id)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono transition-all ${
                active3DView === id
                  ? 'bg-lime-400 text-slate-950 font-bold shadow-md shadow-lime-400/20'
                  : 'text-emerald-200/75 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Left-Aligned Cinematic Editorial Copy */}
        <div className="relative z-10 max-w-7xl mx-auto w-full px-6 sm:px-10 lg:px-12 py-16 pointer-events-none">
          <div className="max-w-2xl space-y-7">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-lime-400/10 border border-lime-400/30 text-lime-300 text-xs font-mono pointer-events-auto"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  storageMode === 'mysql_connected' ? 'bg-lime-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span>PLANETARY & INSTITUTIONAL CARBON INTELLIGENCE</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.08 }}
              className="font-space text-5xl sm:text-7xl lg:text-[5.2rem] font-bold tracking-[-0.04em] leading-[0.95] text-white"
            >
              Decarbonize <br />
              Every Campus <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-lime-300 via-emerald-300 to-teal-300">
                Kilowatt.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.16 }}
              className="text-base sm:text-lg text-emerald-100/75 leading-relaxed max-w-xl"
            >
              A spatial 3D digital twin uniting real-time electricity metering, verified EPA Scope 1–3
              arithmetic, persistent MySQL telemetry, and tool-grounded Gemini engineering intelligence.
            </motion.p>

            {/* Cinematic CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.24 }}
              className="flex flex-wrap items-center gap-4 pt-2 pointer-events-auto"
            >
              <Link
                to="/dashboard"
                className="px-7 py-4 rounded-full font-bold text-sm bg-lime-400 text-slate-950 hover:bg-lime-300 shadow-lg shadow-lime-400/20 hover:scale-[1.03] active:scale-95 transition-all flex items-center gap-2.5 group"
              >
                <span>Explore Command Centre</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>

              <Link
                to="/campus"
                className="px-7 py-4 rounded-full font-semibold text-sm bg-white/5 hover:bg-white/10 text-emerald-100 border border-emerald-400/30 backdrop-blur-md transition-all flex items-center gap-2"
              >
                <Compass className="w-4 h-4 text-lime-400" />
                <span>Open 3D Campus Map</span>
              </Link>
            </motion.div>

            {/* Minimal Live Telemetry Ribbon */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45, duration: 0.8 }}
              className="pt-6 border-t border-emerald-400/15 grid grid-cols-3 gap-6 max-w-lg pointer-events-auto"
            >
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-emerald-300/60">
                  Net Footprint
                </div>
                <div className="text-xl sm:text-2xl font-bold font-space text-white mt-0.5">
                  {summaryData ? `${summaryData.total_emissions_kg_co2.toLocaleString()} kg` : loading ? '...' : '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-emerald-300/60">
                  Solar Share
                </div>
                <div className="text-xl sm:text-2xl font-bold font-space text-lime-300 mt-0.5">
                  {summaryData ? `${summaryData.renewable_percentage}%` : loading ? '...' : '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-emerald-300/60">
                  Facilities Live
                </div>
                <div className="text-xl sm:text-2xl font-bold font-space text-white mt-0.5">
                  {buildingCount > 0 ? buildingCount : loading ? '...' : '—'}
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 text-[11px] font-mono text-emerald-300/60">
          <span>Scroll to explore architecture</span>
          <ChevronDown className="w-4 h-4 text-lime-400 animate-bounce" />
        </div>
      </section>

      {/* ── ASYMMETRIC BENTO SHOWCASE (NO GENERIC 3-CARD ROW) ─────────── */}
      <section className="cinema-bento relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 py-24 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-emerald-500/20 pb-8">
          <div>
            <span className="text-xs font-mono uppercase tracking-[0.25em] text-lime-400 block mb-2">
              System Architecture
            </span>
            <h2 className="font-space text-3xl sm:text-5xl font-bold tracking-tight text-white">
              Four Pillars. One Auditable Twin.
            </h2>
          </div>
          <p className="text-sm text-emerald-100/70 max-w-md">
            Every visualization links directly to deterministic emission factor tables and MySQL 8.0 records—zero fabricated AI math.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Wide Spotlight Block (7 Cols) */}
          <div className="cinema-reveal lg:col-span-7 rounded-3xl p-8 sm:p-10 bg-gradient-to-br from-[#082419] via-[#051a12] to-[#03120c] border border-lime-400/20 flex flex-col justify-between min-h-[320px] relative overflow-hidden">
            <div className="max-w-lg space-y-4 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime-400/15 text-lime-300 text-xs font-mono">
                <Compass className="w-3.5 h-3.5" />
                <span>Spatial Digital Twin</span>
              </div>
              <h3 className="font-space text-2xl sm:text-3xl font-bold text-white">
                Interactive 3D Campus Cartography & Heatmaps
              </h3>
              <p className="text-sm text-emerald-100/75 leading-relaxed">
                Orbit 10 campus facilities in real time, toggle Scope 2 carbon intensity and kWh overlays,
                benchmark EUI intensity, and review targeted Gemini engineering retrofits per building.
              </p>
            </div>
            <div className="pt-6 relative z-10">
              <Link
                to="/campus"
                className="inline-flex items-center gap-2 text-xs font-mono font-bold text-lime-300 hover:text-lime-200"
              >
                <span>Open 3D Campus Map</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Right Stacked Modules (5 Cols) */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="cinema-reveal flex-1 rounded-3xl p-7 bg-[#061c14] border border-emerald-400/20 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-lime-300 flex items-center gap-2">
                    <Cpu className="w-4 h-4" /> Gemini AI Advisor
                  </span>
                  <span className="text-[10px] font-mono text-emerald-300/70">9 Approved Tools</span>
                </div>
                <h4 className="font-space text-xl font-bold text-white">
                  Tool-Grounded Carbon Intelligence
                </h4>
                <p className="text-xs text-emerald-100/70 leading-relaxed">
                  Conversational queries call backend SQL and EPA calculators directly—citing ASHRAE 90.1, ISO 50001, and WARM v15.
                </p>
              </div>
              <Link to="/ai" className="mt-4 inline-flex items-center gap-1.5 text-xs font-mono text-lime-300 hover:underline">
                <span>Open AI Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="cinema-reveal flex-1 rounded-3xl p-7 bg-[#061c14] border border-emerald-400/20 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-2">
                    <Sliders className="w-4 h-4" /> Impact Lab Simulator
                  </span>
                  <span className="text-[10px] font-mono text-emerald-300/70">Zero Baseline Mutation</span>
                </div>
                <h4 className="font-space text-xl font-bold text-white">
                  Hypothetical What-If Abatement Models
                </h4>
                <p className="text-xs text-emerald-100/70 leading-relaxed">
                  Simulate HVAC reductions, EV fleet transitions, and organics diversion in 3D before committing institutional capital.
                </p>
              </div>
              <Link to="/simulator" className="mt-4 inline-flex items-center gap-1.5 text-xs font-mono text-emerald-300 hover:underline">
                <span>Launch Impact Lab</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Atmospheric Horizon Action Bar */}
        <div className="cinema-reveal rounded-3xl p-8 sm:p-10 bg-gradient-to-r from-[#092a1d] via-[#061b13] to-[#0b2914] border border-lime-400/25 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-lime-300">
              <ShieldCheck className="w-4 h-4" />
              <span>Auditable to EPA eGRID, DEFRA & CEA Baselines</span>
            </div>
            <h3 className="font-space text-2xl sm:text-3xl font-bold text-white">
              Ready to audit your next reporting period?
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/calculator"
              className="px-6 py-3.5 rounded-full bg-white text-slate-950 font-bold text-xs font-mono uppercase tracking-wider hover:bg-lime-300 transition-colors flex items-center gap-2"
            >
              <Zap className="w-4 h-4" />
              <span>Start Carbon Audit</span>
            </Link>
            <Link
              to="/reports"
              className="px-6 py-3.5 rounded-full border border-lime-400/35 text-lime-300 font-semibold text-xs font-mono uppercase tracking-wider hover:bg-lime-400/10 transition-colors flex items-center gap-2"
            >
              <BarChart3 className="w-4 h-4" />
              <span>View Dossier</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
