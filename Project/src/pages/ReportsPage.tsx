import React, { useEffect, useMemo, useState, lazy } from 'react';
import {
  Download,
  Printer,
  FileText,
  Building2,
  CheckCircle2,
  Target,
  Calendar,
  BookOpen,
} from 'lucide-react';
import { api } from '../utils/api';
import {
  AIRecommendation,
  Building,
  CampusSummary,
  ImpactCalculation,
  Scenario,
  SustainabilityTarget,
} from '../types';
import CanvasContainer from '../components/3d/CanvasContainer';

const ReportBinder3D = lazy(() => import('../components/3d/ReportBinder3D'));

export default function ReportsPage() {
  const [calculations, setCalculations] = useState<ImpactCalculation[]>([]);
  const [selectedCalcId, setSelectedCalcId] = useState<number | null>(null);
  const [summary, setSummary] = useState<CampusSummary | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [targets, setTargets] = useState<SustainabilityTarget[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getCalculations().catch(() => []),
      api.getCampusSummary().catch(() => null),
      api.getBuildings().catch(() => []),
      api.getRecommendations().catch(() => []),
      api.getScenarios().catch(() => []),
      api.getTargets().catch(() => []),
    ])
      .then(([calcList, sumRes, bldList, recList, scenList, tgtList]) => {
        const validCalcs = Array.isArray(calcList) ? calcList : [];
        setCalculations(validCalcs);
        if (validCalcs.length > 0 && validCalcs[0].id != null) {
          setSelectedCalcId(validCalcs[0].id);
        }
        if (sumRes && 'latest' in sumRes && sumRes.latest) {
          setSummary(sumRes.latest);
        } else if (sumRes && 'total_emissions_kg_co2' in sumRes) {
          setSummary(sumRes as unknown as CampusSummary);
        }
        setBuildings(Array.isArray(bldList) ? bldList : []);
        setRecommendations(Array.isArray(recList) ? recList : []);
        setScenarios(Array.isArray(scenList) ? scenList : []);
        setTargets(Array.isArray(tgtList) ? tgtList : []);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const selectedCalc = useMemo(() => {
    if (selectedCalcId != null) {
      return calculations.find((c) => c.id === selectedCalcId) || calculations[0] || null;
    }
    return calculations[0] || null;
  }, [calculations, selectedCalcId]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportJSON = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      standard: 'GHG Protocol Corporate Accounting & Reporting Standard',
      selected_inventory: selectedCalc,
      campus_summary: summary,
      facilities: buildings,
      decarbonization_scenarios: scenarios,
      mitigation_recommendations: recommendations,
      targets,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `greencampus-esg-dossier-${selectedCalc?.reporting_period || 'audit'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 text-[#1f2421]">
      {/* ── DOCUMENT CONTROL BAR (Hidden on Print) ───────────────────── */}
      <div className="print:hidden bg-[#fffdf9] border border-[#d9cbb8] rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#f1e9db] border border-[#d9cbb8] flex items-center justify-center text-[#9a6b3b]">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7c6a56]">
              Audit Reporting Period
            </label>
            <select
              value={selectedCalcId ?? ''}
              onChange={(e) => setSelectedCalcId(Number(e.target.value))}
              className="mt-0.5 bg-transparent font-semibold text-sm text-[#1f2421] focus:outline-none cursor-pointer"
            >
              {calculations.length > 0 ? (
                calculations.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.reporting_period || 'Period'})
                  </option>
                ))
              ) : (
                <option value="">No persisted audit records yet</option>
              )}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExportJSON}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#cbb99e] bg-[#f8f3ea] hover:bg-[#efe6d6] text-xs font-semibold text-[#1f2421] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#9a6b3b]" />
            Export JSON Ledger
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1b4d3e] hover:bg-[#153d31] text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Official PDF
          </button>
        </div>
      </div>

      {/* ── FORMAL EDITORIAL MASTHEAD SHEET ──────────────────────────── */}
      <article className="bg-[#fffdf9] border border-[#d9cbb8] rounded-3xl p-7 sm:p-10 shadow-sm space-y-8 print:border-0 print:shadow-none print:p-0">
        <header className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-8 border-b border-[#e5dac9] items-center">
          <div className="md:col-span-8 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#9a6b3b]">
              <FileText className="w-3.5 h-3.5" />
              Institutional Sustainability & GHG Inventory Report
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold text-[#1b4d3e] font-editorial leading-tight">
              {selectedCalc?.title || 'Campus Carbon Accounting & Decarbonization Dossier'}
            </h1>
            <p className="text-sm text-[#4a524d] leading-relaxed max-w-2xl">
              Prepared in accordance with GHG Protocol boundary standards using verified MySQL facility
              metering, transit fleet logs, and circular waste stream ledgers.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#6d6051]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#9a6b3b]" />
                Period: <strong className="text-[#1f2421]">{selectedCalc?.reporting_period || summary?.month || 'Active Cycle'}</strong>
              </span>
              <span>
                Grid Profile: <strong className="text-[#1f2421]">{selectedCalc?.region_name || selectedCalc?.region_code || 'Regional Standard'}</strong>
              </span>
              {selectedCalc?.uncertainty_rating && (
                <span>
                  Uncertainty: <strong className="text-[#1b4d3e]">{selectedCalc.uncertainty_rating}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="md:col-span-4 h-[190px] rounded-2xl overflow-hidden bg-[#f3ede2] border border-[#dfd2be] print:hidden">
            <CanvasContainer camera={{ position: [0, 0.3, 4.4], fov: 42 }}>
              <ReportBinder3D certified auditsCount={calculations.length || 1} interactive />
            </CanvasContainer>
          </div>
        </header>

        {/* Executive Metric Trio */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="p-5 rounded-2xl bg-[#f8f4ec] border border-[#e3d7c5]">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#8c643b]">
              Net Verified Inventory
            </span>
            <div className="mt-2 text-3xl font-editorial font-semibold text-[#1b4d3e]">
              {selectedCalc
                ? `${Number(selectedCalc.total_kg_co2e).toLocaleString()} kg`
                : summary
                ? `${Math.round(summary.total_emissions_kg_co2).toLocaleString()} kg`
                : isLoading
                ? 'Loading...'
                : '0 kg'}
            </div>
            <p className="text-xs text-[#5d554b] mt-1">
              {selectedCalc ? `${selectedCalc.total_tonnes_co2e.toFixed(2)} metric tonnes CO₂e` : 'Combined Scope 1, 2 & 3'}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#f8f4ec] border border-[#e3d7c5]">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#8c643b]">
              Primary Source Driver
            </span>
            <div className="mt-2 text-2xl font-editorial font-semibold text-[#1f2421] capitalize">
              {selectedCalc?.highest_contributor?.category || 'Electricity'}
            </div>
            <p className="text-xs text-[#5d554b] mt-1">
              {selectedCalc?.highest_contributor?.percentage
                ? `${selectedCalc.highest_contributor.percentage.toFixed(1)}% of total footprint`
                : 'Stationary & grid power demand'}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#f8f4ec] border border-[#e3d7c5]">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#8c643b]">
              Sustainability Benchmark
            </span>
            <div className="mt-2 text-3xl font-editorial font-semibold text-[#1b4d3e]">
              {summary?.campus_sustainability_score ?? '--'}/100
            </div>
            <p className="text-xs text-[#5d554b] mt-1">
              {targets.length} active institutional net-zero targets
            </p>
          </div>
        </section>

        {/* Section 1: Emissions Breakdown Table */}
        <section className="space-y-3">
          <h2 className="text-xl font-editorial font-semibold text-[#1b4d3e] border-b border-[#e5dac9] pb-2">
            1. Activity Sector & Emissions Ledger
          </h2>
          {selectedCalc ? (
            <div className="overflow-x-auto border border-[#e2d6c3] rounded-2xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#f4eee3] text-[11px] uppercase tracking-wider text-[#6e5e4b]">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Emission Stream</th>
                    <th className="px-4 py-3 font-semibold">Activity Volume</th>
                    <th className="px-4 py-3 font-semibold">Emission Factor</th>
                    <th className="px-4 py-3 font-semibold">Net Emissions</th>
                    <th className="px-5 py-3 font-semibold text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ece2d2]">
                  <tr>
                    <td className="px-5 py-3.5 font-semibold text-[#1f2421]">Campus Electricity Grid</td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      {Number(selectedCalc.breakdown.electricity.consumption_kwh || 0).toLocaleString()} kWh
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#6d6051]">
                      {selectedCalc.breakdown.electricity.factor ?? '—'} {selectedCalc.breakdown.electricity.factor_unit || 'kg/kWh'}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#1b4d3e]">
                      {Math.round(selectedCalc.breakdown.electricity.emissions_kg_co2e).toLocaleString()} kg
                    </td>
                    <td className="px-5 py-3.5 font-mono text-right">
                      {selectedCalc.breakdown.electricity.percentage.toFixed(1)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 font-semibold text-[#1f2421]">Campus Fleet & Transit</td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      {Number(selectedCalc.breakdown.transportation.distance_km || 0).toLocaleString()} km
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#6d6051]">
                      {selectedCalc.breakdown.transportation.factor ?? '—'} {selectedCalc.breakdown.transportation.factor_unit || 'kg/km'}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#1b4d3e]">
                      {Math.round(selectedCalc.breakdown.transportation.emissions_kg_co2e).toLocaleString()} kg
                    </td>
                    <td className="px-5 py-3.5 font-mono text-right">
                      {selectedCalc.breakdown.transportation.percentage.toFixed(1)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 font-semibold text-[#1f2421]">
                      Solid Waste ({selectedCalc.breakdown.waste.disposal_method || 'Mixed'})
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      {Number(selectedCalc.breakdown.waste.total_waste_kg || 0).toLocaleString()} kg
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#6d6051]">
                      Avoided: {Math.round(selectedCalc.breakdown.waste.avoided_emissions_kg || 0)} kg
                    </td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#1b4d3e]">
                      {Math.round(selectedCalc.breakdown.waste.emissions_kg_co2e).toLocaleString()} kg
                    </td>
                    <td className="px-5 py-3.5 font-mono text-right">
                      {selectedCalc.breakdown.waste.percentage.toFixed(1)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-[#6d6051]">Submit an audit in Impact Calculator to populate this ledger.</p>
          )}
        </section>

        {/* Section 2: Facility Audit Schedule */}
        <section className="space-y-3">
          <h2 className="text-xl font-editorial font-semibold text-[#1b4d3e] border-b border-[#e5dac9] pb-2 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#9a6b3b]" />
            2. Registered Facility Inventory ({buildings.length} Buildings)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {buildings.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-2xl bg-[#fbf8f2] border border-[#e3d7c5] flex items-center justify-between gap-3"
              >
                <div>
                  <h3 className="font-semibold text-sm text-[#1f2421]">{b.name}</h3>
                  <p className="text-xs text-[#6d6051] capitalize">
                    {b.type} · {b.area_sqft.toLocaleString()} sq ft · {b.solar_panels} solar units
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#e6efe9] text-[#1b4d3e] text-xs font-mono font-semibold">
                    Score {b.sustainability_score}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Mitigation & Targets Appendix */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="space-y-3">
            <h2 className="text-lg font-editorial font-semibold text-[#1b4d3e] border-b border-[#e5dac9] pb-2 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#9a6b3b]" />
              3. Priority Action Directives
            </h2>
            <ul className="space-y-2.5 text-sm">
              {recommendations.slice(0, 4).map((r) => (
                <li key={r.id} className="p-3.5 rounded-xl bg-[#fbf8f2] border border-[#e3d7c5]">
                  <div className="flex justify-between gap-2 font-semibold text-[#1f2421]">
                    <span>{r.title}</span>
                    <span className="text-xs font-mono text-[#1b4d3e]">
                      {r.status || 'Planned'}
                    </span>
                  </div>
                  <p className="text-xs text-[#5d554b] mt-1">{r.description}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-editorial font-semibold text-[#1b4d3e] border-b border-[#e5dac9] pb-2 flex items-center gap-2">
              <Target className="w-4 h-4 text-[#9a6b3b]" />
              4. Institutional Targets & Scenarios
            </h2>
            <ul className="space-y-2.5 text-sm">
              {targets.slice(0, 3).map((t) => (
                <li key={t.id} className="p-3.5 rounded-xl bg-[#fbf8f2] border border-[#e3d7c5]">
                  <div className="flex justify-between gap-2 font-semibold text-[#1f2421]">
                    <span>{t.target_description}</span>
                    <span className="text-xs font-mono text-[#9a6b3b]">
                      -{t.target_reduction_percentage}%
                    </span>
                  </div>
                  <p className="text-xs text-[#5d554b] mt-1">
                    Progress: {t.current_progress_percentage}% · Target Deadline: {t.deadline}
                  </p>
                </li>
              ))}
              {scenarios.slice(0, 2).map((s) => (
                <li key={s.id} className="p-3.5 rounded-xl bg-[#f4eee3] border border-[#dfd2be]">
                  <div className="flex justify-between gap-2 text-xs font-semibold text-[#1f2421]">
                    <span>Modeled Scenario: {s.name}</span>
                    <span className="font-mono text-[#1b4d3e]">
                      -{(s.calculated?.reduction_percentage ?? 0).toFixed(1)}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </article>
    </div>
  );
}
