import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CanvasErrorBoundary, CanvasLoadingFallback } from '../components/3d/CanvasContainer';
import { api } from '../utils/api';
import { Building, ImpactCalculation, Scenario } from '../types';
import {
  Sliders,
  RotateCcw,
  Save,
  Zap,
  Truck,
  Trash2,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

const CampusViewport3D = lazy(() => import('../components/3d/CampusViewport3D'));

export default function ImpactLabPage() {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [currentElecKwh, setCurrentElecKwh] = useState<number>(12500);
  const [currentTransKm, setCurrentTransKm] = useState<number>(4200);
  const [currentFoodKg, setCurrentFoodKg] = useState<number>(450);
  const [currentPlasticKg, setCurrentPlasticKg] = useState<number>(280);
  const [currentPaperKg, setCurrentPaperKg] = useState<number>(320);

  const [simElecKwh, setSimElecKwh] = useState<number>(9375);
  const [simTransKm, setSimTransKm] = useState<number>(2940);
  const [simFoodKg, setSimFoodKg] = useState<number>(225);
  const [simPlasticKg, setSimPlasticKg] = useState<number>(140);
  const [simPaperKg, setSimPaperKg] = useState<number>(160);

  const [estimatedCostUsd, setEstimatedCostUsd] = useState<number>(28000);
  const [scenarioName, setScenarioName] = useState('Midnight Lab Clean Grid Simulation');
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [simulationResult, setSimulationResult] = useState<any>(null);
  const [savedScenarios, setSavedScenarios] = useState<Scenario[]>([]);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [selectedBuildingId, setSelectedBuildingId] = useState<number>(1);
  const [preview3DMode, setPreview3DMode] = useState<'simulated' | 'baseline'>('simulated');

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      api.getBuildings().catch(() => []),
      api.getCalculations().catch(() => []),
      api.getScenarios().catch(() => []),
    ]).then(([bldList, calcList, scenList]: [Building[], ImpactCalculation[], Scenario[]]) => {
      if (!isMounted) return;
      setBuildings(bldList);
      setSavedScenarios(scenList);
      if (calcList.length > 0) {
        const base = calcList[0];
        const bElec = base.breakdown?.electricity?.consumption_kwh || 12500;
        const bTrans = base.breakdown?.transportation?.distance_km || 4200;
        const bWaste = base.activity_data?.waste;
        setCurrentElecKwh(bElec);
        setCurrentTransKm(bTrans);
        setCurrentFoodKg(bWaste?.food_waste_kg || 450);
        setCurrentPlasticKg(bWaste?.plastic_waste_kg || 280);
        setCurrentPaperKg(bWaste?.paper_waste_kg || 320);

        setSimElecKwh(Math.round(bElec * 0.8));
        setSimTransKm(Math.round(bTrans * 0.8));
        setSimFoodKg(Math.round((bWaste?.food_waste_kg || 450) * 0.7));
        setSimPlasticKg(Math.round((bWaste?.plastic_waste_kg || 280) * 0.7));
        setSimPaperKg(Math.round((bWaste?.paper_waste_kg || 320) * 0.7));
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const elecFactor = 0.417;
    const transFactor = 0.89;
    const foodFactor = 1.15;
    const plasticFactor = 0.04;
    const paperFactor = 1.28;
    const generalFactor = 0.587;
    const baseGeneralKg = 1100;

    const baseElec = currentElecKwh * elecFactor;
    const baseTrans = currentTransKm * transFactor;
    const baseWaste =
      currentFoodKg * foodFactor +
      currentPlasticKg * plasticFactor +
      currentPaperKg * paperFactor +
      baseGeneralKg * generalFactor;
    const baseTotal = baseElec + baseTrans + baseWaste;

    const simElec = simElecKwh * elecFactor;
    const simTrans = simTransKm * transFactor;
    const simWaste =
      simFoodKg * foodFactor +
      simPlasticKg * plasticFactor +
      simPaperKg * paperFactor +
      baseGeneralKg * generalFactor;
    const simTotal = simElec + simTrans + simWaste;

    const carbonSaved = Math.max(0, baseTotal - simTotal);
    const reductionPercent = baseTotal > 0 ? (carbonSaved / baseTotal) * 100 : 0;

    setSimulationResult({
      baseline_emissions_kg: Math.round(baseTotal * 10) / 10,
      simulated_emissions_kg: Math.round(simTotal * 10) / 10,
      carbon_saved_kg: Math.round(carbonSaved * 10) / 10,
      carbon_saved_tonnes: Math.round((carbonSaved / 1000) * 100) / 100,
      reduction_percentage: Math.round(reductionPercent * 10) / 10,
      categories: [
        { name: 'Electricity', baseline: Math.round(baseElec), simulated: Math.round(simElec) },
        { name: 'Transport', baseline: Math.round(baseTrans), simulated: Math.round(simTrans) },
        { name: 'Solid Waste', baseline: Math.round(baseWaste), simulated: Math.round(simWaste) },
      ],
    });
  }, [currentElecKwh, currentTransKm, currentFoodKg, currentPlasticKg, currentPaperKg, simElecKwh, simTransKm, simFoodKg, simPlasticKg, simPaperKg]);

  const calcPercent = (current: number, simulated: number) =>
    current <= 0 ? 0 : Math.round(((current - simulated) / current) * 100);

  const handleSaveScenario = async () => {
    if (!simulationResult) return;
    try {
      const elecRedPct = calcPercent(currentElecKwh, simElecKwh);
      const transRedPct = calcPercent(currentTransKm, simTransKm);
      const foodRedPct = calcPercent(currentFoodKg, simFoodKg);

      const saved = await api.saveScenario({
        name: scenarioName || `Experiment ${Date.now()}`,
        description: `Simulated: -${elecRedPct}% power, -${transRedPct}% transit`,
        adjustments: {
          electricity_percent: elecRedPct,
          transport_percent: transRedPct,
          food_waste_percent: foodRedPct,
        },
        estimated_cost_usd: estimatedCostUsd,
        payback_years: Math.round((estimatedCostUsd / Math.max(1, simulationResult.carbon_saved_kg * 0.15)) * 10) / 10,
        calculated: {
          baseline_emissions_kg: simulationResult.baseline_emissions_kg,
          simulated_emissions_kg: simulationResult.simulated_emissions_kg,
          carbon_saved_kg: simulationResult.carbon_saved_kg,
          reduction_percentage: simulationResult.reduction_percentage,
        },
      });
      setSavedScenarios((prev) => (prev.some((s) => s.id === saved.id) ? prev.map((s) => (s.id === saved.id ? saved : s)) : [...prev, saved]));
      setActiveScenarioId(saved.id);
      setSaveSuccessMessage(`Saved hypothetical scenario "${scenarioName}" without altering historical MySQL audits.`);
      setTimeout(() => setSaveSuccessMessage(null), 4000);
    } catch (err) {
      console.error('Failed to save scenario:', err);
    }
  };

  const handleRenameActiveScenario = async () => {
    if (!activeScenarioId || !scenarioName.trim()) return;
    try {
      const updated = await api.updateScenario(activeScenarioId, { name: scenarioName.trim() });
      setSavedScenarios((prev) => prev.map((s) => (s.id === activeScenarioId ? { ...s, name: updated.name || scenarioName.trim() } : s)));
      setSaveSuccessMessage(`Renamed scenario to "${scenarioName.trim()}".`);
      setTimeout(() => setSaveSuccessMessage(null), 3000);
    } catch (err) {
      console.warn('Rename notice:', err);
    }
  };

  const handleDeleteScenario = async (id: string) => {
    try {
      await api.deleteScenario(id);
      setSavedScenarios((prev) => prev.filter((s) => s.id !== id));
      if (activeScenarioId === id) setActiveScenarioId(null);
    } catch (err) {
      console.warn('Delete scenario notice:', err);
    }
  };

  const handleReset = () => {
    setSimElecKwh(currentElecKwh);
    setSimTransKm(currentTransKm);
    setSimFoodKg(currentFoodKg);
    setSimPlasticKg(currentPlasticKg);
    setSimPaperKg(currentPaperKg);
  };

  return (
    <div className="min-h-screen bg-[#080518] text-indigo-50">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
        {/* ── INDIGO / CYAN EXPERIMENT BAY HEADER ───────────────────── */}
        <div className="rounded-2xl p-6 bg-gradient-to-r from-[#130d35] via-[#0e0927] to-[#08172b] border border-cyan-400/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono text-cyan-300 uppercase tracking-widest">
              <FlaskConical className="w-4 h-4 text-fuchsia-400" />
              <span>Hypothetical Experimentation Chamber • Baseline Protected</span>
            </div>
            <h1 className="font-space text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Impact Lab — 3D Scenario Simulator
            </h1>
            <p className="text-xs sm:text-sm text-indigo-200/75 max-w-2xl">
              Test operational interventions live across electricity, transit, and solid waste. Baseline MySQL records remain untouched.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleReset}
              className="px-4 py-2 rounded-xl bg-indigo-950/80 border border-indigo-400/30 text-indigo-200 text-xs font-mono hover:border-cyan-400 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset to Baseline
            </button>
            <Link
              to="/scenarios"
              className="px-5 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs font-mono hover:bg-cyan-300 shadow-lg shadow-cyan-500/20 flex items-center gap-1.5"
            >
              <span>Compare Strategies</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {saveSuccessMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3.5 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-xs font-mono flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-cyan-400" /> {saveSuccessMessage}
            </span>
            <Link to="/scenarios" className="underline font-bold text-white">
              Open Strategy Comparison →
            </Link>
          </motion.div>
        )}

        {/* ── EXPERIMENT DECK (5 COLS CONTROLS / 7 COLS 3D+OUTPUT) ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Control Sliders Deck */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl p-5 bg-[#110b2e] border border-indigo-500/30 space-y-5">
              <div className="flex items-center justify-between border-b border-indigo-500/20 pb-3">
                <span className="text-sm font-bold text-white flex items-center gap-2 font-space">
                  <Sliders className="w-4 h-4 text-cyan-400" /> Variable Modulators
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-400/15 text-cyan-300 border border-cyan-400/30">
                  Deterministic Engine
                </span>
              </div>

              {/* Electricity Slider */}
              <div className="p-4 rounded-xl bg-[#0a061e] border border-cyan-500/25 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-cyan-300 font-bold flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" /> Electricity (kWh)
                  </span>
                  <span className="text-fuchsia-300 font-bold">-{calcPercent(currentElecKwh, simElecKwh)}%</span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-400">Base: {currentElecKwh.toLocaleString()}</span>
                  <input
                    type="number"
                    min="0"
                    value={simElecKwh}
                    onChange={(e) => setSimElecKwh(Math.max(0, Number(e.target.value)))}
                    className="w-28 text-right bg-indigo-950 border border-cyan-500/40 rounded px-2 py-0.5 text-cyan-300 font-bold"
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max={Math.max(100, currentElecKwh)}
                  step="100"
                  value={simElecKwh}
                  onChange={(e) => setSimElecKwh(Number(e.target.value))}
                  className="w-full h-1.5 bg-indigo-950 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
              </div>

              {/* Transport Slider */}
              <div className="p-4 rounded-xl bg-[#0a061e] border border-violet-500/25 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-violet-300 font-bold flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" /> Fleet Distance (km)
                  </span>
                  <span className="text-cyan-300 font-bold">-{calcPercent(currentTransKm, simTransKm)}%</span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-400">Base: {currentTransKm.toLocaleString()}</span>
                  <input
                    type="number"
                    min="0"
                    value={simTransKm}
                    onChange={(e) => setSimTransKm(Math.max(0, Number(e.target.value)))}
                    className="w-28 text-right bg-indigo-950 border border-violet-500/40 rounded px-2 py-0.5 text-violet-200 font-bold"
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max={Math.max(100, currentTransKm)}
                  step="100"
                  value={simTransKm}
                  onChange={(e) => setSimTransKm(Number(e.target.value))}
                  className="w-full h-1.5 bg-indigo-950 rounded-lg appearance-none cursor-pointer accent-violet-400"
                />
              </div>

              {/* Waste Sliders */}
              <div className="p-4 rounded-xl bg-[#0a061e] border border-fuchsia-500/25 space-y-3 text-xs font-mono">
                <span className="text-fuchsia-300 font-bold flex items-center gap-1.5">
                  <Trash2 className="w-3.5 h-3.5" /> Waste Stream Reduction (kg)
                </span>
                {[
                  { label: 'Food Waste', cur: currentFoodKg, sim: simFoodKg, set: setSimFoodKg },
                  { label: 'Plastic Polymers', cur: currentPlasticKg, sim: simPlasticKg, set: setSimPlasticKg },
                  { label: 'Paper Stream', cur: currentPaperKg, sim: simPaperKg, set: setSimPaperKg },
                ].map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-indigo-200/80">{item.label}</span>
                      <span className="text-cyan-300">
                        {item.sim} kg (-{calcPercent(item.cur, item.sim)}%)
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max={Math.max(10, item.cur)}
                      step="10"
                      value={item.sim}
                      onChange={(e) => item.set(Number(e.target.value))}
                      className="w-full h-1.5 bg-indigo-950 rounded-lg appearance-none cursor-pointer accent-fuchsia-400"
                    />
                  </div>
                ))}
              </div>

              {/* Save Hypothesis */}
              <div className="p-4 rounded-xl bg-[#0a061e] border border-indigo-500/30 space-y-3">
                <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
                  <input
                    type="text"
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    placeholder="Scenario name"
                    className="bg-indigo-950 border border-indigo-500/40 rounded-lg px-2.5 py-2 text-white"
                  />
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={estimatedCostUsd}
                    onChange={(e) => setEstimatedCostUsd(Math.max(0, Number(e.target.value)))}
                    placeholder="Capex USD"
                    className="bg-indigo-950 border border-indigo-500/40 rounded-lg px-2.5 py-2 text-cyan-300"
                  />
                </div>
                <button
                  onClick={handleSaveScenario}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-400 text-slate-950 font-bold text-xs font-mono uppercase tracking-wider hover:brightness-110 flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" /> Save Experiment to MySQL
                </button>

                {savedScenarios.length > 0 && (
                  <div className="pt-2 border-t border-indigo-500/20 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono text-indigo-300/80">
                      <span>Saved Scenarios ({savedScenarios.length})</span>
                      {activeScenarioId && (
                        <button onClick={handleRenameActiveScenario} className="text-cyan-300 underline">
                          Rename Active
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {savedScenarios.map((s) => (
                        <div
                          key={s.id}
                          className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-mono ${
                            activeScenarioId === s.id
                              ? 'bg-cyan-400/20 border-cyan-400 text-cyan-200'
                              : 'bg-indigo-950/70 border-indigo-500/30 text-indigo-200'
                          }`}
                        >
                          <button
                            onClick={() => {
                              setActiveScenarioId(s.id);
                              setScenarioName(s.name);
                              if (s.estimated_cost_usd) setEstimatedCostUsd(s.estimated_cost_usd);
                              if (s.adjustments) {
                                setSimElecKwh(Math.round(currentElecKwh * (1 - (s.adjustments.electricity_percent || 0) / 100)));
                                setSimTransKm(Math.round(currentTransKm * (1 - (s.adjustments.transport_percent || 0) / 100)));
                                setSimFoodKg(Math.round(currentFoodKg * (1 - (s.adjustments.food_waste_percent || 0) / 100)));
                              }
                            }}
                            className="truncate max-w-[130px]"
                          >
                            {s.name}
                          </button>
                          {!s.is_template && (
                            <button onClick={() => handleDeleteScenario(s.id)} className="text-rose-300 hover:text-rose-200">
                              ×
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right 7 Cols: 3D Cyber Simulation Chamber + Baseline vs Simulated Differential */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl h-80 relative overflow-hidden border border-cyan-400/30 bg-[#09051d] shadow-2xl">
              <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-lg bg-[#09051d]/90 border border-cyan-400/40 text-[10px] font-mono text-cyan-300 font-bold">
                  {preview3DMode === 'simulated'
                    ? `SIMULATED PROJECTION (-${simulationResult?.reduction_percentage ?? 0}%)`
                    : 'ACTUAL MEASURED BASELINE'}
                </span>
                <div className="flex bg-[#09051d]/90 border border-indigo-500/40 rounded-lg p-0.5 text-[10px] font-mono">
                  <button
                    onClick={() => setPreview3DMode('simulated')}
                    className={`px-2.5 py-0.5 rounded ${preview3DMode === 'simulated' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-indigo-200'}`}
                  >
                    Simulated
                  </button>
                  <button
                    onClick={() => setPreview3DMode('baseline')}
                    className={`px-2.5 py-0.5 rounded ${preview3DMode === 'baseline' ? 'bg-slate-600 text-white font-bold' : 'text-indigo-200'}`}
                  >
                    Baseline
                  </button>
                </div>
              </div>

              <div className="absolute top-3 right-3 z-10">
                <select
                  value={selectedBuildingId}
                  onChange={(e) => setSelectedBuildingId(Number(e.target.value))}
                  className="bg-[#09051d]/90 border border-indigo-400/40 text-cyan-300 text-[11px] font-mono rounded-lg px-2.5 py-1"
                >
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>

              <CanvasErrorBoundary>
                <Suspense fallback={<CanvasLoadingFallback text="Rendering Cyber Simulation 3D..." />}>
                  <CampusViewport3D
                    buildings={buildings}
                    selectedBuildingId={selectedBuildingId}
                    onBuildingClick={(id) => setSelectedBuildingId(id)}
                    isSimulationMode={preview3DMode === 'simulated'}
                    sceneTheme="cyber"
                    particleCount={55}
                    enableStars={true}
                    simulationImprovements={{
                      electricity_reduction: preview3DMode === 'simulated' ? calcPercent(currentElecKwh, simElecKwh) : 0,
                      transport_reduction: preview3DMode === 'simulated' ? calcPercent(currentTransKm, simTransKm) : 0,
                      waste_reduction: preview3DMode === 'simulated' ? calcPercent(currentFoodKg, simFoodKg) : 0,
                    }}
                  />
                </Suspense>
              </CanvasErrorBoundary>
            </div>

            {simulationResult && (
              <>
                {/* Strong Visual Distinction: Baseline vs Simulated */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl p-5 bg-[#121024] border border-slate-700/80 space-y-2">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 block">
                      ACTUAL MEASURED BASELINE (PROTECTED)
                    </span>
                    <div className="font-space text-3xl font-bold text-slate-200">
                      {simulationResult.baseline_emissions_kg.toLocaleString()} <span className="text-xs font-mono text-slate-400">kg CO₂e</span>
                    </div>
                    <div className="text-xs font-mono text-slate-400">
                      {currentElecKwh.toLocaleString()} kWh • {currentTransKm.toLocaleString()} km
                    </div>
                  </div>

                  <div className="rounded-2xl p-5 bg-gradient-to-br from-[#0d2240] to-[#170f3b] border-2 border-cyan-400/50 space-y-2">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300 font-bold block">
                      SIMULATED TARGET PROJECTION (-{simulationResult.reduction_percentage}%)
                    </span>
                    <div className="font-space text-3xl font-bold text-cyan-300">
                      {simulationResult.simulated_emissions_kg.toLocaleString()} <span className="text-xs font-mono text-white">kg CO₂e</span>
                    </div>
                    <div className="text-xs font-mono text-cyan-200 font-semibold">
                      Saved: -{simulationResult.carbon_saved_kg.toLocaleString()} kg ({simulationResult.carbon_saved_tonnes} tonnes)
                    </div>
                  </div>
                </div>

                {/* Equivalents + Category Chart */}
                <div className="rounded-2xl p-5 bg-[#110b2e] border border-indigo-500/30 space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-center font-mono">
                    <div className="p-3 rounded-xl bg-[#0a061e] border border-cyan-500/20">
                      <span className="text-[10px] text-indigo-300 block uppercase">Trees Equiv.</span>
                      <span className="text-lg font-bold text-cyan-300">
                        {Math.round(simulationResult.carbon_saved_kg / 21.77).toLocaleString()}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0a061e] border border-violet-500/20">
                      <span className="text-[10px] text-indigo-300 block uppercase">Cars Off Road</span>
                      <span className="text-lg font-bold text-violet-300">
                        {Math.round((simulationResult.carbon_saved_kg / 383) * 10) / 10}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0a061e] border border-fuchsia-500/20">
                      <span className="text-[10px] text-indigo-300 block uppercase">Est. Savings</span>
                      <span className="text-lg font-bold text-fuchsia-300">
                        ${Math.round(simulationResult.carbon_saved_kg * 0.16).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={simulationResult.categories} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(165, 180, 252, 0.12)" />
                        <XAxis dataKey="name" stroke="#818cf8" tick={{ fontSize: 11, fill: '#c7d2fe' }} />
                        <YAxis stroke="#818cf8" tick={{ fontSize: 11, fill: '#c7d2fe' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#080518',
                            border: '1px solid #22d3ee',
                            borderRadius: '8px',
                            fontSize: '12px',
                            color: '#f8fafc',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
                        <Bar dataKey="baseline" name="Baseline (kg)" fill="#475569" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="simulated" name="Simulated (kg)" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
