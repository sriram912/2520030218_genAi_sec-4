import React, { useEffect, useMemo, useState, lazy } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  Sparkles,
  Check,
  Edit3,
  Trash2,
  X,
  TrendingDown,
  DollarSign,
  Clock,
  Layers,
  ArrowUpRight,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../utils/api';
import { ImpactCalculation, Scenario } from '../types';
import CanvasContainer from '../components/3d/CanvasContainer';

const ScenarioComparison3D = lazy(() => import('../components/3d/ScenarioComparison3D'));

export default function ScenarioComparisonPage() {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [calculations, setCalculations] = useState<ImpactCalculation[]>([]);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('');
  const [analysisText, setAnalysisText] = useState<string>('');
  const [analysisMeta, setAnalysisMeta] = useState<{ provider?: string; time?: string }>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Inline rename state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [scenList, calcList] = await Promise.all([
        api.getScenarios().catch(() => []),
        api.getCalculations().catch(() => []),
      ]);
      const validScenarios = Array.isArray(scenList) ? scenList : [];
      setScenarios(validScenarios);
      setCalculations(Array.isArray(calcList) ? calcList : []);
      if (validScenarios.length > 0 && !selectedScenarioId) {
        setSelectedScenarioId(validScenarios[0].id);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const latestCalc = calculations[0] || null;
  const baselineKg = useMemo(() => {
    if (latestCalc?.total_kg_co2e) return Number(latestCalc.total_kg_co2e);
    const firstWithCalc = scenarios.find((s) => s.calculated?.baseline_emissions_kg);
    return Number(firstWithCalc?.calculated?.baseline_emissions_kg || 0);
  }, [latestCalc, scenarios]);

  const activeScenario = useMemo(
    () => scenarios.find((s) => s.id === selectedScenarioId) || scenarios[0] || null,
    [scenarios, selectedScenarioId]
  );

  const chartData = useMemo(() => {
    return scenarios.map((s) => {
      const base = Number(s.calculated?.baseline_emissions_kg || baselineKg || 0);
      const sim = Number(
        s.calculated?.simulated_emissions_kg ??
          Math.max(0, base * (1 - (s.calculated?.reduction_percentage || 0) / 100))
      );
      return {
        id: s.id,
        name: s.name.length > 22 ? `${s.name.slice(0, 20)}...` : s.name,
        fullName: s.name,
        baseline: Math.round(base),
        simulated: Math.round(sim),
        reduction: Number(s.calculated?.reduction_percentage || 0),
        saved: Math.round(Number(s.calculated?.carbon_saved_kg || Math.max(0, base - sim))),
      };
    });
  }, [scenarios, baselineKg]);

  const bestScenario = useMemo(() => {
    if (scenarios.length === 0) return null;
    return [...scenarios].sort(
      (a, b) => (b.calculated?.reduction_percentage || 0) - (a.calculated?.reduction_percentage || 0)
    )[0];
  }, [scenarios]);

  const handleAnalyzeScenarios = async () => {
    if (scenarios.length === 0) return;
    setIsAnalyzing(true);
    try {
      const baselinePayload = latestCalc
        ? {
            total_kg_co2e: latestCalc.total_kg_co2e,
            breakdown: latestCalc.breakdown,
            reporting_period: latestCalc.reporting_period,
          }
        : { total_kg_co2e: baselineKg };
      const res = await api.analyzeScenariosWithGemini(baselinePayload, scenarios);
      setAnalysisText(res.analysis || 'No strategic synthesis returned.');
      setAnalysisMeta({
        provider: res.provider,
        time: res.last_analysis_time,
      });
    } catch (err: any) {
      setAnalysisText(`Analysis failed: ${err?.message || 'Unable to reach Gemini endpoint.'}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleStartRename = (s: Scenario) => {
    setEditingId(s.id);
    setEditName(s.name);
  };

  const handleSaveRename = async (id: string) => {
    if (!editName.trim()) return;
    setSavingId(id);
    try {
      const updated = await api.updateScenario(id, { name: editName.trim() });
      setScenarios((prev) => prev.map((item) => (item.id === id ? { ...item, name: updated.name } : item)));
      setEditingId(null);
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteScenario = async (id: string) => {
    try {
      await api.deleteScenario(id);
      setScenarios((prev) => {
        const next = prev.filter((item) => item.id !== id);
        if (selectedScenarioId === id) {
          setSelectedScenarioId(next[0]?.id || '');
        }
        return next;
      });
    } catch {
      // Keep UI responsive on error
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 text-[#0f2942]">
      {/* ── EXECUTIVE STRATEGY HEADER ────────────────────────────────── */}
      <div className="bg-white border border-[#cde0f5] rounded-2xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e3effd] text-[#1d4ed8] text-xs font-semibold tracking-wide uppercase">
            <Layers className="w-3.5 h-3.5" />
            Decision Strategy Workspace
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f2942] font-space">
            Decarbonization Scenario Comparison
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Evaluate competing capital pathways side-by-side against your verified campus baseline
            {latestCalc?.reporting_period ? ` (${latestCalc.reporting_period})` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2.5 rounded-xl bg-[#eef4fb] border border-[#cde0f5]">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Baseline
            </span>
            <span className="text-lg font-bold font-mono text-[#0f2942]">
              {baselineKg > 0 ? `${baselineKg.toLocaleString()} kg` : 'No audit saved'}
            </span>
          </div>

          <button
            onClick={handleAnalyzeScenarios}
            disabled={isAnalyzing || scenarios.length === 0}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#f97316] hover:bg-[#ea580c] disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-colors"
          >
            {isAnalyzing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {isAnalyzing ? 'Synthesizing Strategy...' : 'Run Gemini Executive Review'}
          </button>
        </div>
      </div>

      {/* ── SUMMARY RIBBON ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#cde0f5] rounded-2xl p-5 shadow-sm border-l-4 border-l-[#0f2942]">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active Scenarios Compared
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold font-mono text-[#0f2942]">{scenarios.length}</span>
            <span className="text-xs text-slate-500 font-medium">Persisted in MySQL</span>
          </div>
        </div>

        <div className="bg-white border border-[#cde0f5] rounded-2xl p-5 shadow-sm border-l-4 border-l-[#f97316]">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Highest Impact Strategy
          </span>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-base font-bold text-[#0f2942] truncate">
              {bestScenario ? bestScenario.name : '—'}
            </span>
            <span className="text-lg font-bold font-mono text-[#ea580c] shrink-0">
              {bestScenario?.calculated ? `-${bestScenario.calculated.reduction_percentage.toFixed(1)}%` : '0%'}
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#cde0f5] rounded-2xl p-5 shadow-sm border-l-4 border-l-[#2563eb]">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Peak Potential Abatement
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold font-mono text-[#1d4ed8]">
              {bestScenario?.calculated?.carbon_saved_kg
                ? `${Math.round(bestScenario.calculated.carbon_saved_kg).toLocaleString()} kg`
                : '0 kg'}
            </span>
            <span className="text-xs text-slate-500 font-medium">CO₂e / period</span>
          </div>
        </div>
      </div>

      {/* ── VISUAL COMPARISON: 3D MODEL + BAR BENCHMARK ──────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#cde0f5] rounded-2xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-[#0f2942]">Selected Pathway Preview</h2>
              <p className="text-xs text-slate-500">
                {activeScenario ? activeScenario.name : 'Select a scenario column below'}
              </p>
            </div>
            {activeScenario?.calculated && (
              <span className="px-2.5 py-1 rounded-lg bg-orange-50 border border-orange-200 text-[#ea580c] text-xs font-mono font-bold">
                -{activeScenario.calculated.reduction_percentage.toFixed(1)}%
              </span>
            )}
          </div>

          <div className="h-[290px] w-full rounded-xl overflow-hidden bg-[#0c223a] border border-[#1d3b5c] relative">
            <CanvasContainer camera={{ position: [4.2, 3.2, 4.2], fov: 44 }}>
              <ScenarioComparison3D
                activeScenarioId={activeScenario?.id || 'A'}
                reductionPercentage={activeScenario?.calculated?.reduction_percentage || 0}
                interactive
              />
            </CanvasContainer>
            <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/75 text-white text-[11px] font-mono">
              Drag to orbit · Scroll to zoom
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {scenarios.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedScenarioId(s.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  selectedScenarioId === s.id
                    ? 'bg-[#0f2942] text-white border-[#0f2942]'
                    : 'bg-[#eef4fb] text-[#0f2942] border-[#cde0f5] hover:bg-[#dce9f8]'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#cde0f5] rounded-2xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0f2942]">
                Baseline vs. Projected Footprint (kg CO₂e)
              </h2>
              <p className="text-xs text-slate-500">
                Navy indicates post-intervention emissions; Coral highlights highest-abatement selection
              </p>
            </div>
          </div>

          <div className="flex-1 min-h-[300px]">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf7" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#334155', fontSize: 11 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#334155', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#cde0f5',
                      borderRadius: '12px',
                      color: '#0f2942',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="baseline" name="Baseline kg CO₂e" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="simulated" name="Projected kg CO₂e" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={entry.id === selectedScenarioId ? '#f97316' : '#0f2942'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-sm text-slate-500">
                {isLoading ? 'Loading scenarios...' : 'Save scenarios from Impact Lab to compare them here.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── SIDE-BY-SIDE STRATEGY COMPARISON COLUMNS ─────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#0f2942]">Side-by-Side Strategy Columns</h2>
          <span className="text-xs text-slate-500">Click any column to inspect in 3D</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {scenarios.map((scen) => {
            const isActive = scen.id === selectedScenarioId;
            const redPct = Number(scen.calculated?.reduction_percentage || 0);
            const savedKg = Number(scen.calculated?.carbon_saved_kg || 0);

            return (
              <div
                key={scen.id}
                onClick={() => setSelectedScenarioId(scen.id)}
                className={`bg-white rounded-2xl border p-5 transition-all cursor-pointer flex flex-col justify-between ${
                  isActive
                    ? 'border-[#f97316] ring-2 ring-orange-500/20 shadow-md'
                    : 'border-[#cde0f5] hover:border-[#93bce8] shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                    {editingId === scen.id ? (
                      <div
                        className="flex items-center gap-1.5 w-full"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-2.5 py-1 text-sm border border-[#93bce8] rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                          autoFocus
                        />
                        <button
                          onClick={() => handleSaveRename(scen.id)}
                          disabled={savingId === scen.id}
                          className="p-1.5 rounded-lg bg-[#0f2942] text-white"
                          title="Save name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-600"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                            {scen.is_template ? 'Benchmark Template' : 'Custom Model'}
                          </span>
                          <h3 className="text-base font-bold text-[#0f2942] leading-snug mt-0.5">
                            {scen.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleStartRename(scen)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0f2942] hover:bg-slate-100"
                            title="Rename scenario"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {!scen.is_template && (
                            <button
                              onClick={() => handleDeleteScenario(scen.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                              title="Delete scenario"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 mt-3 min-h-[36px]">
                    {scen.description || 'Multi-lever campus emission abatement model.'}
                  </p>

                  <div className="mt-4 p-3 rounded-xl bg-[#eef4fb] border border-[#dce9f8] flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-600 flex items-center gap-1">
                      <TrendingDown className="w-3.5 h-3.5 text-[#f97316]" />
                      Net Reduction
                    </span>
                    <span className="text-lg font-bold font-mono text-[#ea580c]">
                      -{redPct.toFixed(1)}%
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Carbon Saved</span>
                      <span className="font-mono font-semibold text-[#0f2942]">
                        {Math.round(savedKg).toLocaleString()} kg
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500 flex items-center gap-1">
                        <DollarSign className="w-3 h-3" /> Est. CAPEX
                      </span>
                      <span className="font-mono font-semibold text-[#0f2942]">
                        ${Number(scen.estimated_cost_usd || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Payback Window
                      </span>
                      <span className="font-mono font-semibold text-[#0f2942]">
                        {scen.payback_years ? `${scen.payback_years} yrs` : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span>Elec -{scen.adjustments?.electricity_percent || 0}%</span>
                  <span>Fleet -{scen.adjustments?.transport_percent || 0}%</span>
                  <span className="text-[#f97316] font-semibold inline-flex items-center gap-0.5">
                    Inspect <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── GEMINI EXECUTIVE SYNTHESIS BRIEF ─────────────────────────── */}
      {analysisText && (
        <div className="bg-white border border-[#cde0f5] border-l-4 border-l-[#f97316] rounded-2xl p-6 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#f97316]" />
              <h2 className="text-base font-bold text-[#0f2942]">
                Gemini Capital Allocation & Strategy Review
              </h2>
            </div>
            <div className="text-xs font-mono text-slate-500">
              {analysisMeta.provider || 'Gemini AI'}
              {analysisMeta.time ? ` · ${new Date(analysisMeta.time).toLocaleTimeString()}` : ''}
            </div>
          </div>
          <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
            {analysisText}
          </div>
        </div>
      )}

      {/* ── COMPARISON DECISION MATRIX ───────────────────────────────── */}
      <div className="bg-white border border-[#cde0f5] rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-[#e5eef9] bg-[#f8fbff]">
          <h2 className="text-base font-bold text-[#0f2942]">Decision Matrix Ledger</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#eef4fb] text-xs uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-3 font-semibold">Scenario</th>
                <th className="px-4 py-3 font-semibold">Electricity Cut</th>
                <th className="px-4 py-3 font-semibold">Transport Cut</th>
                <th className="px-4 py-3 font-semibold">Waste Diversion</th>
                <th className="px-4 py-3 font-semibold">Projected Output</th>
                <th className="px-6 py-3 font-semibold text-right">Reduction</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scenarios.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => setSelectedScenarioId(s.id)}
                  className={`cursor-pointer transition-colors ${
                    s.id === selectedScenarioId ? 'bg-orange-50/60' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="px-6 py-3.5 font-semibold text-[#0f2942]">{s.name}</td>
                  <td className="px-4 py-3.5 font-mono text-slate-600">
                    -{s.adjustments?.electricity_percent ?? 0}%
                  </td>
                  <td className="px-4 py-3.5 font-mono text-slate-600">
                    -{s.adjustments?.transport_percent ?? 0}%
                  </td>
                  <td className="px-4 py-3.5 font-mono text-slate-600">
                    -{Math.round(
                      ((s.adjustments?.food_waste_percent ?? 0) +
                        (s.adjustments?.plastic_waste_percent ?? 0) +
                        (s.adjustments?.paper_waste_percent ?? 0)) /
                        3
                    )}% avg
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[#0f2942]">
                    {Math.round(s.calculated?.simulated_emissions_kg ?? 0).toLocaleString()} kg
                  </td>
                  <td className="px-6 py-3.5 font-mono font-bold text-right text-[#ea580c]">
                    -{(s.calculated?.reduction_percentage ?? 0).toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
