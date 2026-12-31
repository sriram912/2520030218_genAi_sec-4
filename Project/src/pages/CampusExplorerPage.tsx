import React, { useState, useEffect, lazy, Suspense } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CanvasErrorBoundary, CanvasLoadingFallback } from '../components/3d/CanvasContainer';
import { api } from '../utils/api';
import { Building, EnergyReading, EmissionResult, AIRecommendation } from '../types';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Compass,
  Zap,
  Flame,
  Droplets,
  Leaf,
  Sparkles,
  Building2,
  Sliders,
  RotateCcw,
  MapPin,
} from 'lucide-react';

const CampusViewport3D = lazy(() => import('../components/3d/CampusViewport3D'));

export default function CampusExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialBuilding = searchParams.get('building') ? Number(searchParams.get('building')) : 1;

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialBuilding);
  const [buildingDetail, setBuildingDetail] = useState<{
    building: Building;
    readings: EnergyReading[];
    emissions: EmissionResult | null;
  } | null>(null);
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [cameraKey, setCameraKey] = useState(0);

  const [isSimMode, setIsSimMode] = useState(false);
  const [simReductionPct, setSimReductionPct] = useState(25);
  const [overlayMode, setOverlayMode] = useState<'default' | 'emissions' | 'energy' | 'score' | 'stale'>('default');
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');

  useEffect(() => {
    let isMounted = true;
    api.getBuildings()
      .then((list) => {
        if (isMounted) setBuildings(list);
      })
      .catch((err) => console.warn('Could not load buildings list:', err));
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const q = searchParams.get('building');
    if (q) setSelectedId(Number(q));
  }, [searchParams]);

  useEffect(() => {
    if (!selectedId) return;
    let isMounted = true;
    setLoadingDetail(true);

    Promise.all([
      api.getBuilding(selectedId),
      api.getBuildingRecommendations(selectedId).catch(() => ({ recommendations: [] })),
    ])
      .then(([detailRes, recRes]) => {
        if (!isMounted) return;
        setBuildingDetail(detailRes);
        const recList = Array.isArray(recRes) ? recRes : recRes?.recommendations || [];
        setRecommendations(recList);
      })
      .catch((err) => console.warn('Error loading building details:', err))
      .finally(() => {
        if (isMounted) setLoadingDetail(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedId]);

  const handleSelectBuilding = (id: number) => {
    setSelectedId(id);
    setSearchParams({ building: id.toString() });
  };

  const selectedBuildingMeta = buildings.find((b) => b.id === selectedId);
  const latestReading = buildingDetail?.readings?.[buildingDetail.readings.length - 1];

  const meteredBuildings = buildings.filter(
    (b) => b.latest_electricity !== null && b.latest_electricity !== undefined
  );
  const avgElectricity = meteredBuildings.length
    ? Math.round(
        meteredBuildings.reduce((sum, b) => sum + Number(b.latest_electricity || 0), 0) /
          meteredBuildings.length
      )
    : null;

  const rawElec =
    latestReading?.electricity_kwh ??
    (selectedBuildingMeta?.latest_electricity !== null && selectedBuildingMeta?.latest_electricity !== undefined
      ? Number(selectedBuildingMeta.latest_electricity)
      : null);

  const simulatedElec =
    rawElec !== null && isSimMode ? Math.round(rawElec * (1 - simReductionPct / 100)) : rawElec;
  const auditedEmissionsKg =
    buildingDetail?.emissions?.total_emissions_kg_co2 ??
    (rawElec !== null ? Math.round(rawElec * 0.417 * 10) / 10 : null);
  const simulatedEmissionsKg =
    auditedEmissionsKg !== null && isSimMode
      ? Math.round(auditedEmissionsKg * (1 - simReductionPct / 100) * 10) / 10
      : auditedEmissionsKg;
  const comparisonPercent =
    rawElec !== null && avgElectricity && avgElectricity > 0
      ? Math.round(((rawElec - avgElectricity) / avgElectricity) * 100)
      : null;

  return (
    <div className="w-full h-[calc(100vh-4.5rem)] flex flex-col overflow-hidden bg-[#ebe6d8] text-[#1d3126]">
      {/* ── CARTOGRAPHIC MAP TOOLBAR ─────────────────────────────────── */}
      <div className="py-2.5 px-4 sm:px-6 border-b border-[#cfc5af] bg-[#f4f0e6] flex flex-wrap items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-mono text-[#1b3a2b] font-bold">
            <Compass className="w-4 h-4 text-[#2c553f]" />
            <span className="uppercase tracking-wider">Campus Spatial Map</span>
          </div>
          <span className="text-[#b8ad96] hidden sm:inline">|</span>
          <span className="text-xs text-[#4b6050] font-mono hidden md:inline">
            {buildings.length} Mapped Facilities • Natural Cartographic View
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#e6dfd0] border border-[#c7bca4] rounded-lg px-2.5 py-1 text-xs font-mono">
            <span className="text-[10px] text-[#4b6050] uppercase hidden sm:inline">Layer:</span>
            <select
              value={overlayMode}
              onChange={(e) => setOverlayMode(e.target.value as any)}
              className="bg-transparent text-[#1b3a2b] font-bold focus:outline-none"
            >
              <option value="default">Architectural Twin</option>
              <option value="emissions">Carbon Intensity Heatmap</option>
              <option value="energy">Electricity Load</option>
              <option value="score">Sustainability Score</option>
              <option value="stale">Telemetry Audit Flag</option>
            </select>
          </div>

          <div className="flex items-center bg-[#e6dfd0] rounded-lg border border-[#c7bca4] p-0.5 text-xs font-mono">
            <button
              onClick={() => setViewMode('3d')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === '3d' ? 'bg-[#2c553f] text-white font-bold' : 'text-[#44594a]'
              }`}
            >
              3D Map
            </button>
            <button
              onClick={() => setViewMode('2d')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === '2d' ? 'bg-[#2c553f] text-white font-bold' : 'text-[#44594a]'
              }`}
            >
              2D Grid
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsSimMode(!isSimMode)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono transition-all ${
                isSimMode
                  ? 'bg-[#b45309] text-white font-bold shadow-sm'
                  : 'bg-[#e6dfd0] border border-[#c7bca4] text-[#1b3a2b] hover:bg-[#dbd2bf]'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              {isSimMode ? `Sim: -${simReductionPct}%` : 'Simulate Overlay'}
            </button>
            {isSimMode && (
              <input
                type="range"
                min={5}
                max={60}
                step={5}
                value={simReductionPct}
                onChange={(e) => setSimReductionPct(Number(e.target.value))}
                className="w-20 h-1.5 bg-[#cfc5af] rounded-lg appearance-none cursor-pointer accent-[#b45309]"
              />
            )}
          </div>

          {viewMode === '3d' && (
            <button
              onClick={() => setCameraKey((k) => k + 1)}
              className="p-1.5 rounded-lg bg-[#e6dfd0] border border-[#c7bca4] text-[#1b3a2b] hover:bg-[#dbd2bf]"
              title="Reset Map Camera"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <Link
            to="/simulator"
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono bg-[#2c553f] text-white font-semibold hover:bg-[#234533]"
          >
            <Sliders className="w-3 h-3" />
            <span className="hidden sm:inline">Impact Lab</span>
          </Link>
        </div>
      </div>

      {/* ── MAP CANVAS (LEFT 62%) + ARCHIVAL BEIGE DOSSIER (RIGHT 38%) ── */}
      <div className="flex-1 relative flex flex-col lg:flex-row overflow-hidden">
        {/* Map Canvas */}
        <div className="w-full lg:w-[62%] h-[48vh] lg:h-full relative bg-[#d8e4ec]">
          {viewMode === '3d' ? (
            <CanvasErrorBoundary>
              <Suspense fallback={<CanvasLoadingFallback text="Loading Cartographic 3D Twin..." />}>
                <CampusViewport3D
                  key={cameraKey}
                  buildings={buildings}
                  selectedBuildingId={selectedId}
                  onBuildingClick={handleSelectBuilding}
                  isSimulationMode={isSimMode}
                  overlayMode={overlayMode}
                  sceneTheme="cartographic"
                  particleCount={45}
                  enableStars={false}
                  simulationImprovements={{
                    electricity_reduction: isSimMode ? simReductionPct : 0,
                    solar_increase: isSimMode ? 20 : 0,
                    greening_factor: isSimMode ? 1.15 : 1.0,
                  }}
                />
              </Suspense>
            </CanvasErrorBoundary>
          ) : (
            <div className="w-full h-full p-6 overflow-y-auto bg-[#e3dccb] text-[#1d3126] space-y-4">
              <div className="flex items-center justify-between border-b border-[#c5baa2] pb-2 text-xs font-mono">
                <span className="uppercase font-bold text-[#2c553f]">2D Cartographic Facility Grid</span>
                <span className="text-[#566958]">Click a facility card to inspect</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {buildings.map((b) => {
                  const isSelected = selectedId === b.id;
                  const hasElec = b.latest_electricity !== null && b.latest_electricity !== undefined;
                  return (
                    <button
                      key={b.id}
                      onClick={() => handleSelectBuilding(b.id)}
                      className={`text-left p-3.5 rounded-xl border transition-all text-xs font-mono space-y-1.5 ${
                        isSelected
                          ? 'bg-[#2c553f] text-white border-[#1b3a2b] shadow-md'
                          : 'bg-[#f7f3ea] text-[#1d3126] border-[#c8beaa] hover:border-[#2c553f]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold truncate">{b.name}</span>
                        <MapPin className="w-3.5 h-3.5 shrink-0 opacity-75" />
                      </div>
                      <div className="flex items-center justify-between text-[11px] opacity-85">
                        <span>{hasElec ? `${Number(b.latest_electricity).toLocaleString()} kWh` : 'Meter Pending'}</span>
                        <span className="font-bold">{b.sustainability_score}/100</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Map Legend Bar */}
          <div className="absolute bottom-4 left-4 right-4 sm:right-auto bg-[#faf7f0]/95 border border-[#c7bca4] text-[#24392d] px-3.5 py-2 rounded-xl text-[11px] font-mono shadow-lg backdrop-blur-md pointer-events-none">
            {overlayMode === 'default' && 'Drag: Orbit • Right-Drag: Pan • Scroll: Zoom • Click Building Pin to Inspect'}
            {overlayMode === 'emissions' && 'Red >13k kWh • Amber 9k–13k • Green <9k • Slate = Meter Pending'}
            {overlayMode === 'energy' && 'Blue >10k kWh • Teal 6.5k–10k • Green <6.5k • Slate = Meter Pending'}
            {overlayMode === 'score' && 'Green >=75 • Blue 68–74 • Amber <68'}
            {overlayMode === 'stale' && 'Dark Slate = Metered Telemetry Active • Crimson = Awaiting Meter'}
          </div>
        </div>

        {/* Right: Archival Beige Building Field Dossier */}
        <div className="w-full lg:w-[38%] h-[52vh] lg:h-full border-t lg:border-t-0 lg:border-l border-[#cfc5af] bg-[#faf7f0] overflow-y-auto">
          {loadingDetail ? (
            <div className="h-full flex flex-col items-center justify-center p-8">
              <div className="w-8 h-8 border-2 border-[#c8beaa] border-t-[#2c553f] rounded-full animate-spin mb-3" />
              <span className="text-xs font-mono text-[#4b6050]">Loading Facility Dossier...</span>
            </div>
          ) : buildingDetail ? (
            <motion.div
              key={buildingDetail.building.id}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
              className="p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#e0d8c7] pb-4">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#e3ecdf] text-[#2c553f] text-[10px] font-mono font-bold uppercase mb-1.5">
                    {buildingDetail.building.type}
                  </span>
                  <h2 className="font-space text-2xl font-bold text-[#14261c]">
                    {buildingDetail.building.name}
                  </h2>
                  <p className="text-xs text-[#546657] font-mono mt-0.5">
                    {buildingDetail.building.floors} Floors • {Number(buildingDetail.building.area_sqft).toLocaleString()} sq ft • {buildingDetail.building.solar_panels} Solar Modules
                  </p>
                </div>

                <div className="flex flex-col items-center shrink-0">
                  <div className="w-14 h-14 rounded-full bg-[#2c553f] text-white flex items-center justify-center font-space font-bold text-lg shadow-sm">
                    {buildingDetail.building.sustainability_score}
                  </div>
                  <span className="text-[10px] font-mono text-[#546657] mt-1">Eco-Score</span>
                </div>
              </div>

              {/* Metered Readings */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-white border border-[#dfd7c5] text-center">
                  <Zap className="w-4 h-4 text-[#2c553f] mx-auto mb-1" />
                  <span className="text-[10px] font-mono text-[#5b6d5e] uppercase block">Electricity</span>
                  <span className="text-sm font-bold text-[#14261c]">
                    {simulatedElec !== null ? simulatedElec.toLocaleString() : 'Pending'}
                  </span>
                  <span className="text-[9px] font-mono text-[#4c7159] block">
                    {simulatedElec !== null ? (isSimMode ? `kWh (-${simReductionPct}%)` : 'kWh') : 'No Log'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-white border border-[#dfd7c5] text-center">
                  <Flame className="w-4 h-4 text-[#b45309] mx-auto mb-1" />
                  <span className="text-[10px] font-mono text-[#5b6d5e] uppercase block">Natural Gas</span>
                  <span className="text-sm font-bold text-[#14261c]">
                    {latestReading?.natural_gas_therms?.toLocaleString() ?? '0'}
                  </span>
                  <span className="text-[9px] font-mono text-[#6a5c4a] block">therms</span>
                </div>

                <div className="p-3 rounded-xl bg-white border border-[#dfd7c5] text-center">
                  <Droplets className="w-4 h-4 text-[#0369a1] mx-auto mb-1" />
                  <span className="text-[10px] font-mono text-[#5b6d5e] uppercase block">Water</span>
                  <span className="text-sm font-bold text-[#14261c]">
                    {latestReading?.water_gallons?.toLocaleString() ?? '0'}
                  </span>
                  <span className="text-[9px] font-mono text-[#5b6d5e] block">gal</span>
                </div>
              </div>

              {/* Scope 2 Carbon & Average Delta */}
              <div className="p-4 rounded-xl bg-[#f1ecdf] border border-[#d6ccb6] space-y-2.5 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-[#3e5243] flex items-center gap-1.5 font-semibold">
                    <Leaf className="w-3.5 h-3.5 text-[#2c553f]" />
                    {isSimMode ? 'Simulated Scope 2' : 'Audited Scope 2'}
                  </span>
                  <span className="font-bold text-sm text-[#1b3a2b]">
                    {simulatedEmissionsKg !== null ? `${simulatedEmissionsKg.toLocaleString()} kg CO₂e` : 'No Meter Data'}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#d6ccb6]">
                  <span className="text-[#566958]">Vs Metered Campus Avg:</span>
                  {comparisonPercent !== null ? (
                    <span className={comparisonPercent > 0 ? 'text-[#b45309] font-bold' : 'text-[#2c553f] font-bold'}>
                      {comparisonPercent > 0
                        ? `+${comparisonPercent}% higher`
                        : comparisonPercent === 0
                        ? 'At Campus Avg'
                        : `${Math.abs(comparisonPercent)}% lower`}
                    </span>
                  ) : (
                    <span className="text-[#728273]">Awaiting Meter Reading</span>
                  )}
                </div>
              </div>

              {/* Consumption Chart */}
              {buildingDetail.readings.length > 0 && (
                <div className="p-4 rounded-xl bg-white border border-[#dfd7c5] space-y-2">
                  <div className="text-[11px] font-mono text-[#566958] flex justify-between">
                    <span>Telemetry History (kWh)</span>
                    <span className="text-[#2c553f] font-bold">{latestReading?.month}</span>
                  </div>
                  <div className="h-28 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={buildingDetail.readings} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                        <XAxis dataKey="month" stroke="#8b816e" tick={{ fontSize: 9, fill: '#5b6d5e' }} />
                        <YAxis stroke="#8b816e" tick={{ fontSize: 9, fill: '#5b6d5e' }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="electricity_kwh" stroke="#2c553f" strokeWidth={2} dot={{ r: 2 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Gemini AI Retrofits */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-[#2c553f] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Facility Recommendations
                </h3>
                {recommendations.length > 0 ? (
                  recommendations.map((rec, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white border border-[#dfd7c5] space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#14261c]">{rec.title}</span>
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-[#e3ecdf] text-[#2c553f] font-bold uppercase shrink-0">
                          {rec.priority}
                        </span>
                      </div>
                      <p className="text-xs text-[#4b6050] leading-relaxed">{rec.description}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs font-mono text-[#6a7a6c] p-3 rounded-xl bg-white border border-[#dfd7c5]">
                    No facility-specific retrofits saved yet.
                  </p>
                )}
              </div>
            </motion.div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center text-[#566958]">
              <Building2 className="w-10 h-10 mb-2 opacity-50" />
              <p className="text-sm font-semibold">Select a Campus Facility</p>
            </div>
          )}
        </div>
      </div>

      {/* ── BOTTOM ARCHIVAL DIRECTORY STRIP ──────────────────────────── */}
      <div className="h-14 border-t border-[#cfc5af] bg-[#f4f0e6] px-4 flex items-center overflow-x-auto gap-2 z-20">
        <span className="text-[10px] font-mono uppercase text-[#5b6d5e] px-1 shrink-0 font-bold">
          Directory:
        </span>
        {buildings.map((b) => (
          <button
            key={b.id}
            onClick={() => handleSelectBuilding(b.id)}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-mono transition-all flex items-center gap-1.5 border ${
              selectedId === b.id
                ? 'bg-[#2c553f] text-white border-[#2c553f] font-bold shadow-xs'
                : 'bg-white text-[#24392d] border-[#cfc5af] hover:border-[#2c553f]'
            }`}
          >
            <span>{b.name}</span>
            <span className="opacity-75 text-[10px]">{b.sustainability_score}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
