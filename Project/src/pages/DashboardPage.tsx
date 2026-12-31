import React, { useState, useEffect, lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import CanvasContainer, { CanvasLoadingFallback } from '../components/3d/CanvasContainer';
import { api } from '../utils/api';
import {
  CampusDashboardData,
  BriefingResponse,
  AnomalyAlert,
  AIRecommendation,
  BuildingRanking,
  SustainabilityTarget,
  ImpactCalculation,
} from '../types';
import {
  TrendingDown,
  Zap,
  Building2,
  Leaf,
  ChevronRight,
  Activity,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Recycle,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

const DashboardTwin3D = lazy(() => import('../components/3d/DashboardTwin3D'));
const Earth3D = lazy(() => import('../components/3d/Earth3D'));

export default function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<CampusDashboardData | null>(null);
  const [latestCalc, setLatestCalc] = useState<ImpactCalculation | null>(null);
  const [briefing, setBriefing] = useState<BriefingResponse | null>(null);
  const [anomalies, setAnomalies] = useState<AnomalyAlert[]>([]);
  const [actions, setActions] = useState<AIRecommendation[]>([]);
  const [rankings, setRankings] = useState<BuildingRanking[]>([]);
  const [targets, setTargets] = useState<SustainabilityTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshingBriefing, setIsRefreshingBriefing] = useState(false);

  const [showTargetForm, setShowTargetForm] = useState(false);
  const [newTargetDesc, setNewTargetDesc] = useState('');
  const [newTargetPct, setNewTargetPct] = useState(30);
  const [newTargetDeadline, setNewTargetDeadline] = useState('2030-12-31');

  const [followupAnalysis, setFollowupAnalysis] = useState<{ provider: string; analysis: string } | null>(null);
  const [isAnalyzingFollowup, setIsAnalyzingFollowup] = useState(false);
  const [hero3DMode, setHero3DMode] = useState<'twin' | 'earth'>('twin');

  useEffect(() => {
    let isMounted = true;
    async function loadAllDashboardData() {
      try {
        const [summaryRes, calcsRes, briefingRes, anomaliesRes, actionsRes, rankingsRes, targetsRes] =
          await Promise.allSettled([
            api.getCampusSummary(),
            api.getCalculations(),
            api.getCampusBriefing(),
            api.getAnomalies(),
            api.getActions(),
            api.getBuildingRankings(),
            api.getTargets(),
          ]);

        if (!isMounted) return;
        if (summaryRes.status === 'fulfilled') setData(summaryRes.value);
        if (calcsRes.status === 'fulfilled' && calcsRes.value.length > 0) setLatestCalc(calcsRes.value[0]);
        if (briefingRes.status === 'fulfilled') setBriefing(briefingRes.value);
        if (anomaliesRes.status === 'fulfilled') setAnomalies(anomaliesRes.value);
        if (actionsRes.status === 'fulfilled') setActions(actionsRes.value);
        if (rankingsRes.status === 'fulfilled') setRankings(rankingsRes.value);
        if (targetsRes.status === 'fulfilled') setTargets(targetsRes.value);
      } catch (err) {
        console.warn('Dashboard telemetry load notice:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadAllDashboardData();
    return () => {
      isMounted = false;
    };
  }, []);

  const refreshBriefing = async () => {
    setIsRefreshingBriefing(true);
    try {
      const fresh = await api.getCampusBriefing();
      setBriefing(fresh);
    } catch (e) {
      console.warn('Failed to refresh briefing', e);
    } finally {
      setIsRefreshingBriefing(false);
    }
  };

  const handleActionStatusChange = async (id: number, currentStatus?: string) => {
    const nextStatus =
      currentStatus === 'Planned'
        ? 'In Progress'
        : currentStatus === 'In Progress'
        ? 'Completed'
        : 'Planned';
    try {
      const updated = await api.updateRecommendationStatus(id, nextStatus as any);
      setActions((prev) => prev.map((a) => (a.id === id ? { ...a, status: updated.status } : a)));
    } catch (e) {
      console.warn('Failed to update action status', e);
    }
  };

  const handleAssignDept = async (id: number, dept: string) => {
    try {
      await api.assignAction(id, { responsible_department: dept });
      setActions((prev) => prev.map((a) => (a.id === id ? { ...a, responsible_department: dept } : a)));
    } catch (e) {
      console.warn('Department assign failed', e);
    }
  };

  const handleCreateTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTargetDesc.trim()) return;
    try {
      const baseKg = latestCalc?.total_kg_co2e || data?.latest?.total_emissions_kg_co2 || 10261;
      const created = await api.createTarget({
        target_description: newTargetDesc.trim(),
        baseline_emissions_kg: baseKg,
        target_reduction_percentage: newTargetPct,
        deadline: newTargetDeadline,
        current_progress_percentage: 0,
      });
      setTargets((prev) => [...prev, created]);
      setNewTargetDesc('');
      setShowTargetForm(false);
    } catch (err) {
      console.warn('Create target error:', err);
    }
  };

  const handleRunFollowupAnalysis = async () => {
    setIsAnalyzingFollowup(true);
    try {
      const res = await api.analyzeActionFollowup();
      setFollowupAnalysis(res);
    } catch (err) {
      console.warn('Followup analysis failed', err);
    } finally {
      setIsAnalyzingFollowup(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto px-6 py-20 flex flex-col items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin mb-4" />
        <p className="text-xs font-mono text-cyan-400 uppercase tracking-widest">
          Synchronizing Command Centre Telemetry...
        </p>
      </div>
    );
  }

  const latest = data?.latest;
  const history = data?.history || [];
  const buildings = data?.buildings || [];

  const grossKg = latestCalc?.gross_emissions_kg ?? latest?.total_emissions_kg_co2 ?? 0;
  const avoidedKg = latestCalc?.avoided_emissions_kg ?? 0;
  const netKg = latestCalc?.total_kg_co2e ?? Math.max(0, grossKg - avoidedKg);
  const netTonnes = Math.round((netKg / 1000) * 100) / 100;
  const totalElecKwh = latest?.total_electricity_kwh ?? 0;
  const renewablePct = latest?.renewable_percentage ?? 0;
  const greenScore = latest?.campus_sustainability_score ?? 0;
  const auditMonth = latestCalc?.reporting_period || latest?.month || 'Current';

  return (
    <div className="min-h-screen bg-[#0c0f14] text-slate-100">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* ── COMMAND CENTRE TOP TICKER BAR ────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-1 bg-cyan-400 rounded-full" />
            <div>
              <div className="flex items-center gap-2 text-[11px] font-mono text-cyan-400 uppercase tracking-widest">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Environmental Command Centre • Period {auditMonth}</span>
              </div>
              <h1 className="font-space text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Live Operations & Emissions Monitor
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/calculator"
              className="px-3.5 py-2 rounded-md bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-semibold hover:bg-cyan-500/25 transition-colors"
            >
              + New Audit Entry
            </Link>
            <Link
              to="/campus"
              className="px-3.5 py-2 rounded-md bg-[#161b24] border border-slate-700 text-slate-300 text-xs font-mono hover:text-white transition-colors"
            >
              Full 3D Map
            </Link>
          </div>
        </div>

        {/* ── TOP KPI STRIP (SHARP CHARCOAL COMMAND TILES) ─────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#131820] border border-slate-800 border-l-4 border-l-cyan-400 rounded-lg p-4">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 uppercase">
              <span>Net Audited Footprint</span>
              <Leaf className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <div className="mt-2 font-space text-2xl sm:text-3xl font-bold text-white">
              {netKg.toLocaleString()} <span className="text-xs font-mono text-cyan-400">kg CO₂e</span>
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              {netTonnes} metric tonnes net
            </div>
          </div>

          <div className="bg-[#131820] border border-slate-800 border-l-4 border-l-emerald-400 rounded-lg p-4">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 uppercase">
              <span>Gross / Avoided Credits</span>
              <Recycle className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="mt-2 font-space text-2xl sm:text-3xl font-bold text-emerald-300">
              -{avoidedKg.toLocaleString()} <span className="text-xs font-mono text-slate-400">kg offset</span>
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Gross total: {grossKg.toLocaleString()} kg
            </div>
          </div>

          <div className="bg-[#131820] border border-slate-800 border-l-4 border-l-sky-400 rounded-lg p-4">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 uppercase">
              <span>Metered Electricity</span>
              <Zap className="w-3.5 h-3.5 text-sky-400" />
            </div>
            <div className="mt-2 font-space text-2xl sm:text-3xl font-bold text-white">
              {totalElecKwh.toLocaleString()} <span className="text-xs font-mono text-sky-400">kWh</span>
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Solar generation offset: {renewablePct}%
            </div>
          </div>

          <div className="bg-[#131820] border border-slate-800 border-l-4 border-l-teal-400 rounded-lg p-4">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 uppercase">
              <span>Campus Green Index</span>
              <Sparkles className="w-3.5 h-3.5 text-teal-400" />
            </div>
            <div className="mt-2 font-space text-2xl sm:text-3xl font-bold text-teal-300">
              {greenScore} <span className="text-xs font-mono text-slate-500">/ 100</span>
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Target 1 progress: {targets[0]?.current_progress_percentage ?? 0}%
            </div>
          </div>
        </div>

        {/* ── ASYMMETRIC MONITORING GRID (8 COLS ANALYTICS / 4 COLS 3D+TARGETS) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 8 Cols: Trajectory + Fair Building EUI */}
          <div className="lg:col-span-8 space-y-6">
            {/* Emissions Trajectory */}
            <div className="bg-[#131820] border border-slate-800 rounded-lg p-5">
              <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2 font-space">
                    <Activity className="w-4 h-4 text-cyan-400" />
                    Audited Emissions Trajectory (kg CO₂e)
                  </h2>
                  <p className="text-[11px] text-slate-400 font-mono">Saved calculation_history timeline</p>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
                  MYSQL TELEMETRY
                </span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={history} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="cmdCyanGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" />
                    <XAxis dataKey="month" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0c0f14',
                        border: '1px solid #22d3ee',
                        borderRadius: '6px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="total_emissions_kg_co2"
                      stroke="#22d3ee"
                      strokeWidth={2.2}
                      fillOpacity={1}
                      fill="url(#cmdCyanGrad)"
                      name="Net Emissions (kg CO₂e)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Facility Energy Intensity + Executive Briefing Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-[#131820] border border-slate-800 rounded-lg p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold text-white flex items-center gap-2 font-space">
                    <Building2 className="w-4 h-4 text-emerald-400" />
                    Building Green Scores
                  </h2>
                  <Link to="/campus" className="text-[11px] font-mono text-cyan-400 hover:underline flex items-center gap-0.5">
                    3D Map <ChevronRight className="w-3 h-3" />
                  </Link>
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={(rankings.length > 0 ? rankings : buildings).slice(0, 6) as any}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" />
                      <XAxis type="number" domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                      <YAxis type="category" dataKey="name" stroke="#64748b" tick={{ fontSize: 10, fill: '#cbd5e1' }} width={95} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0c0f14',
                          border: '1px solid #34d399',
                          borderRadius: '6px',
                          fontSize: '11px',
                          color: '#f8fafc',
                        }}
                      />
                      <Bar dataKey="sustainability_score" fill="#34d399" radius={[0, 3, 3, 0]} name="Green Score" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Gemini Briefing Console */}
              <div className="bg-[#131820] border border-slate-800 border-t-2 border-t-cyan-400 rounded-lg p-5 flex flex-col justify-between space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white font-space flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-cyan-400" />
                      Gemini Executive Briefing
                    </h3>
                    <span className="text-[10px] font-mono text-slate-400">
                      Model: {briefing?.provider || 'gemini-flash-lite-latest'}
                    </span>
                  </div>
                  <button
                    onClick={refreshBriefing}
                    disabled={isRefreshingBriefing}
                    className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700"
                    title="Refresh Briefing"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingBriefing ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-line flex-1 overflow-y-auto max-h-48 pr-1">
                  {briefing?.briefing || 'Synthesizing campus executive briefing from MySQL audits...'}
                </div>
              </div>
            </div>
          </div>

          {/* Right 4 Cols: 3D Telemetry Monitor + Anomalies + Targets */}
          <div className="lg:col-span-4 space-y-6">
            {/* 3D Monitor Console */}
            <div className="bg-[#131820] border border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-[#0f131a] border-b border-slate-800 flex items-center justify-between">
                <span className="text-[11px] font-mono text-cyan-300 uppercase font-semibold">
                  3D Telemetry Nexus
                </span>
                <div className="flex bg-slate-900 border border-slate-700 rounded p-0.5 text-[10px] font-mono">
                  <button
                    onClick={() => setHero3DMode('twin')}
                    className={`px-2 py-0.5 rounded ${hero3DMode === 'twin' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400'}`}
                  >
                    Buildings
                  </button>
                  <button
                    onClick={() => setHero3DMode('earth')}
                    className={`px-2 py-0.5 rounded ${hero3DMode === 'earth' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400'}`}
                  >
                    Earth
                  </button>
                </div>
              </div>

              <div className="h-56 relative bg-[#080b10]">
                <Suspense fallback={<CanvasLoadingFallback text="Loading Telemetry 3D..." />}>
                  <CanvasContainer
                    camera={hero3DMode === 'earth' ? { position: [0, 0.2, 3.2], fov: 44 } : { position: [0, 2.5, 4.2], fov: 48 }}
                  >
                    {hero3DMode === 'twin' ? (
                      <DashboardTwin3D
                        buildings={buildings}
                        totalEmissions={grossKg}
                        totalEnergy={totalElecKwh}
                        onBuildingSelect={(bId) => navigate(`/campus?building=${bId}`)}
                      />
                    ) : (
                      <>
                        <ambientLight intensity={0.45} />
                        <directionalLight position={[5, 6, 5]} intensity={1.0} />
                        <Earth3D scale={1.15} rotationSpeed={0.0018} showAtmosphere={true} showTelemetryRings={true} />
                      </>
                    )}
                  </CanvasContainer>
                </Suspense>
              </div>
            </div>

            {/* Active Anomaly Feed */}
            <div className="bg-[#131820] border border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5 font-space">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  Anomaly Feed ({anomalies.length})
                </span>
                <span className="text-[10px] font-mono text-amber-400">STATISTICAL</span>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {anomalies.length > 0 ? (
                  anomalies.map((a) => (
                    <div key={a.id} className="p-2.5 rounded bg-[#0c0f14] border border-amber-500/25 text-[11px] space-y-1">
                      <div className="flex items-center justify-between font-mono">
                        <span className="text-white font-semibold">{a.building_name || 'Campus Facility'}</span>
                        <span className="text-amber-300 font-bold">+{a.percentage_change || a.percentage_deviation || 0}%</span>
                      </div>
                      <p className="text-slate-400 leading-snug">{a.alert_description || a.description}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] font-mono text-slate-500 text-center py-3">
                    All metered baselines within statistical bounds.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── ACTION TRACKER & SUSTAINABILITY TARGETS ──────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Action Tracker */}
          <div className="bg-[#131820] border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2 font-space">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Decarbonization Action Queue
              </h3>
              <button
                onClick={handleRunFollowupAnalysis}
                disabled={isAnalyzingFollowup}
                className="px-2.5 py-1 rounded bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-[10px] font-mono hover:bg-cyan-500/25"
              >
                {isAnalyzingFollowup ? 'Comparing...' : 'AI Follow-Up'}
              </button>
            </div>

            {followupAnalysis && (
              <div className="p-3 rounded bg-[#0c0f14] border border-cyan-500/30 text-[11px] text-slate-200 whitespace-pre-line">
                <span className="text-[10px] font-mono text-cyan-400 block mb-1 uppercase">
                  Longitudinal Comparison ({followupAnalysis.provider})
                </span>
                {followupAnalysis.analysis}
              </div>
            )}

            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {actions.slice(0, 6).map((action) => (
                <div
                  key={action.id}
                  className="p-3 rounded bg-[#0c0f14] border border-slate-800 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 flex-1">
                    <div className="font-semibold text-white">{action.title}</div>
                    <select
                      value={action.responsible_department || 'Facilities & Energy Management'}
                      onChange={(e) => handleAssignDept(action.id, e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-[10px] text-slate-300 font-mono"
                    >
                      <option value="Facilities & Energy Management">Facilities & Energy</option>
                      <option value="Campus Fleet Operations">Campus Fleet Ops</option>
                      <option value="Dining Services & Auxiliary Operations">Dining & Organics</option>
                      <option value="Campus IT & Smart Grid Operations">Smart Grid Ops</option>
                    </select>
                  </div>
                  <button
                    onClick={() => handleActionStatusChange(action.id, action.status)}
                    className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold border shrink-0 ${
                      action.status === 'Completed'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : action.status === 'In Progress'
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {action.status || 'Planned'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Sustainability Targets */}
          <div className="bg-[#131820] border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2 font-space">
                <TrendingDown className="w-4 h-4 text-emerald-400" />
                Institutional Targets ({targets.length})
              </h3>
              <button
                onClick={() => setShowTargetForm(!showTargetForm)}
                className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-mono"
              >
                {showTargetForm ? 'Close' : '+ Add Target'}
              </button>
            </div>

            {showTargetForm && (
              <form onSubmit={handleCreateTarget} className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 rounded bg-[#0c0f14] border border-slate-700 text-xs font-mono">
                <input
                  type="text"
                  required
                  placeholder="Target milestone..."
                  value={newTargetDesc}
                  onChange={(e) => setNewTargetDesc(e.target.value)}
                  className="sm:col-span-2 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-white"
                />
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={newTargetPct}
                  onChange={(e) => setNewTargetPct(Number(e.target.value))}
                  className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-white"
                />
                <div className="flex gap-1.5">
                  <input
                    type="date"
                    value={newTargetDeadline}
                    onChange={(e) => setNewTargetDeadline(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-white text-[10px]"
                  />
                  <button type="submit" className="px-2.5 py-1.5 rounded bg-emerald-500 text-slate-950 font-bold">
                    Save
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {targets.map((t) => (
                <div key={t.id} className="p-3 rounded bg-[#0c0f14] border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{t.target_description}</span>
                    <span className="text-[10px] font-mono text-emerald-300 font-bold shrink-0">
                      {t.current_progress_percentage}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, Math.max(0, t.current_progress_percentage || 0))}%` }}
                      transition={{ duration: 0.7 }}
                      className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-500">
                    <span>Goal: {Number(t.target_emissions_kg).toLocaleString()} kg (-{t.target_reduction_percentage}%)</span>
                    <span>Due {String(t.deadline).slice(0, 10)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── COMPACT FACILITIES TELEMETRY TABLE ───────────────────── */}
        <div className="bg-[#131820] border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-white font-space">Monitored Campus Facilities ({buildings.length})</h2>
            <span className="text-[10px] font-mono text-slate-400">Click any row to inspect in 3D Map</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="text-slate-400 border-b border-slate-800 bg-[#0c0f14]">
                <tr>
                  <th className="py-2.5 px-3">Facility</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Area (sq ft)</th>
                  <th className="py-2.5 px-3">Latest Meter</th>
                  <th className="py-2.5 px-3 text-right">Green Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {buildings.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => navigate(`/campus?building=${b.id}`)}
                    className="hover:bg-cyan-500/5 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 font-semibold text-white">{b.name}</td>
                    <td className="py-2.5 px-3 capitalize text-slate-400">{b.type}</td>
                    <td className="py-2.5 px-3 text-slate-300">{Number(b.area_sqft || 0).toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-cyan-300">
                      {b.latest_electricity !== null && b.latest_electricity !== undefined
                        ? `${Number(b.latest_electricity).toLocaleString()} kWh`
                        : 'Meter Pending'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-400">{b.sustainability_score}/100</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
