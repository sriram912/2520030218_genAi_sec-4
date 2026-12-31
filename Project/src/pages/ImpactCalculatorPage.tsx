import React, { useState, useEffect, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../utils/api';
import CanvasContainer, { CanvasLoadingFallback } from '../components/3d/CanvasContainer';
import {
  Building,
  CampusActivity,
  ImpactCalculation,
  AIRecommendation,
  RegionEmissionFactor,
} from '../types';
import {
  Zap,
  Truck,
  Trash2,
  Calculator,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  FileText,
  BarChart2,
  Upload,
  Globe,
  FileSpreadsheet,
  X,
} from 'lucide-react';

const EnergyGrid3D = lazy(() => import('../components/3d/EnergyGrid3D'));
const TransitFleet3D = lazy(() => import('../components/3d/TransitFleet3D'));
const WasteSegregation3D = lazy(() => import('../components/3d/WasteSegregation3D'));
const CarbonSphere3D = lazy(() => import('../components/3d/CarbonSphere3D'));

export default function ImpactCalculatorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'history' ? 'history' : 'form';

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [activitiesList, setActivitiesList] = useState<CampusActivity[]>([]);
  const [savedCalculations, setSavedCalculations] = useState<ImpactCalculation[]>([]);
  const [regions, setRegions] = useState<RegionEmissionFactor[]>([]);

  const [activeTab, setActiveTab] = useState<'form' | 'history'>(initialTab);
  const [inputMode, setInputMode] = useState<'form' | 'wizard'>('form');
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [selectedActivityId, setSelectedActivityId] = useState<number | null>(null);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvMessage, setCsvMessage] = useState<string | null>(null);

  // Audit Meta
  const [auditTitle, setAuditTitle] = useState('Campus Operations Footprint Audit');
  const [reportingPeriod, setReportingPeriod] = useState('2026-10');
  const [selectedRegion, setSelectedRegion] = useState<string>('US_EGRID');

  // Electricity
  const [buildingId, setBuildingId] = useState<number>(1);
  const [elecMonth, setElecMonth] = useState('2026-10');
  const [elecKwh, setElecKwh] = useState<number>(12500);
  const [elecNotes, setElecNotes] = useState('Laboratory ventilation fans and chiller operation');

  // Transportation
  const [vehicleCategory, setVehicleCategory] = useState<'passenger_car' | 'campus_shuttle' | 'motorcycle' | 'utility_van'>('campus_shuttle');
  const [fuelType, setFuelType] = useState<'petrol' | 'diesel' | 'electric' | 'cng'>('diesel');
  const [transMethod, setTransMethod] = useState<'distance' | 'fuel'>('distance');
  const [distanceKm, setDistanceKm] = useState<number>(4200);
  const [vehicleCount, setVehicleCount] = useState<number>(4);
  const [fuelLiters, setFuelLiters] = useState<number>(850);
  const [transPeriod, setTransPeriod] = useState('Monthly');

  // Waste
  const [foodWasteKg, setFoodWasteKg] = useState<number>(450);
  const [plasticWasteKg, setPlasticWasteKg] = useState<number>(280);
  const [paperWasteKg, setPaperWasteKg] = useState<number>(320);
  const [generalWasteKg, setGeneralWasteKg] = useState<number>(1100);
  const [disposalMethod, setDisposalMethod] = useState<'landfill' | 'compost' | 'recycled' | 'waste_to_energy'>('landfill');

  // Results & Feedback
  const [calculationResult, setCalculationResult] = useState<ImpactCalculation | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [aiRecommendations, setAiRecommendations] = useState<AIRecommendation[]>([]);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [calcSuccess, setCalcSuccess] = useState<string | null>(null);

  useEffect(() => {
    const qTab = searchParams.get('tab');
    setActiveTab(qTab === 'history' ? 'history' : 'form');
  }, [searchParams]);

  const switchTab = (tab: 'form' | 'history') => {
    setActiveTab(tab);
    if (tab === 'history') {
      setSearchParams({ tab: 'history' });
    } else {
      setSearchParams({});
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function loadInitialData() {
      try {
        const [bldRes, actRes, calcRes, regionsRes] = await Promise.all([
          api.getBuildings().catch(() => []),
          api.getActivities().catch(() => []),
          api.getCalculations().catch(() => []),
          api.getRegionalEmissionFactors().catch(() => ({ default_region: 'US_EGRID', regions: [] })),
        ]);
        if (!isMounted) return;
        setBuildings(bldRes);
        setActivitiesList(actRes);
        setSavedCalculations(calcRes);
        if (regionsRes.regions?.length) {
          setRegions(regionsRes.regions);
          const savedDefault = localStorage.getItem('greencampus_default_region');
          setSelectedRegion(savedDefault || regionsRes.default_region || 'US_EGRID');
        }
        if (calcRes.length > 0) {
          setCalculationResult(calcRes[0]);
          const recs = await api.getRecommendations(calcRes[0].id).catch(() => []);
          if (isMounted) setAiRecommendations(recs);
        }
      } catch (err) {
        console.warn('Calculator initialization notice:', err);
      }
    }
    loadInitialData();
    return () => {
      isMounted = false;
    };
  }, []);

  const warnings: string[] = [];
  if (elecKwh > 100000) {
    warnings.push('High electricity volume (>100,000 kWh): confirm utility submeter reading.');
  }
  if (elecKwh < 0 || distanceKm < 0 || fuelLiters < 0 || foodWasteKg < 0 || plasticWasteKg < 0 || paperWasteKg < 0 || generalWasteKg < 0) {
    warnings.push('Negative quantities are invalid for physical activity meters.');
  }

  const handleLoadActivity = (act: any) => {
    setSelectedActivityId(act.id || null);
    setCalcError(null);
    const details =
      typeof act.additional_details === 'string'
        ? (() => {
            try {
              return JSON.parse(act.additional_details);
            } catch {
              return {};
            }
          })()
        : act.additional_details || {};

    const period =
      act.reporting_period ||
      (act.reporting_start_date ? String(act.reporting_start_date).slice(0, 7) : reportingPeriod);
    setReportingPeriod(period);
    setAuditTitle(act.title || `Updated Audit (${period})`);

    if (act.electricity) {
      setBuildingId(act.electricity.building_id || 1);
      setElecMonth(act.electricity.reporting_month || period);
      setElecKwh(act.electricity.consumption_kwh || 0);
      setElecNotes(act.electricity.notes || '');
    } else if (act.activity_category === 'electricity') {
      setBuildingId(act.building_id || 1);
      setElecMonth(period);
      setElecKwh(Number(act.activity_quantity) || 0);
      setElecNotes(details.notes || '');
    }

    if (act.transportation) {
      setVehicleCategory(act.transportation.vehicle_category || 'campus_shuttle');
      setFuelType(act.transportation.fuel_type || 'diesel');
      setTransMethod(act.transportation.calculation_method || 'distance');
      setDistanceKm(act.transportation.distance_km || 0);
      setVehicleCount(act.transportation.vehicle_count || 1);
      setFuelLiters(act.transportation.fuel_liters || 0);
      setTransPeriod(act.transportation.reporting_period || 'Monthly');
    } else if (act.activity_category === 'transportation') {
      setVehicleCategory(details.vehicle_category || 'campus_shuttle');
      setFuelType(details.fuel_type || 'diesel');
      setTransMethod(act.measurement_unit === 'L' ? 'fuel' : 'distance');
      if (act.measurement_unit === 'L') setFuelLiters(Number(act.activity_quantity) || 0);
      else setDistanceKm(Number(act.activity_quantity) || 0);
      setVehicleCount(details.vehicle_count || 1);
    }

    if (act.waste) {
      setFoodWasteKg(act.waste.food_waste_kg || 0);
      setPlasticWasteKg(act.waste.plastic_waste_kg || 0);
      setPaperWasteKg(act.waste.paper_waste_kg || 0);
      setGeneralWasteKg(act.waste.general_waste_kg || 0);
      setDisposalMethod(act.waste.disposal_method || 'landfill');
    } else if (act.activity_category === 'waste') {
      setFoodWasteKg(Number(details.food_waste_kg ?? details.food_kg ?? 0));
      setPlasticWasteKg(Number(details.plastic_waste_kg ?? details.plastic_kg ?? 0));
      setPaperWasteKg(Number(details.paper_waste_kg ?? details.paper_kg ?? 0));
      setGeneralWasteKg(Number(details.general_waste_kg ?? details.general_kg ?? 0));
      setDisposalMethod(details.disposal_method || 'landfill');
    }

    switchTab('form');
  };

  const handleDeleteActivity = async (id: number) => {
    try {
      await api.deleteActivity(id);
      setActivitiesList((prev) => prev.filter((a: any) => a.id !== id));
      if (selectedActivityId === id) setSelectedActivityId(null);
      setCalcSuccess(`Deleted campus activity record #${id} from MySQL.`);
      setTimeout(() => setCalcSuccess(null), 3000);
    } catch (err: any) {
      setCalcError(`Failed to delete activity #${id}: ${err.message}`);
    }
  };

  const getPayload = (): Partial<CampusActivity> => {
    const selectedBld = buildings.find((b) => b.id === Number(buildingId));
    return {
      id: selectedActivityId || undefined,
      title: auditTitle,
      reporting_period: reportingPeriod,
      electricity: {
        building_id: Number(buildingId),
        building_name: selectedBld?.name || 'Science Building',
        reporting_month: elecMonth,
        consumption_kwh: Number(elecKwh) || 0,
        notes: elecNotes,
      },
      transportation: {
        vehicle_category: vehicleCategory,
        fuel_type: fuelType,
        calculation_method: transMethod,
        distance_km: Number(distanceKm) || 0,
        vehicle_count: Number(vehicleCount) || 1,
        fuel_liters: Number(fuelLiters) || 0,
        reporting_period: transPeriod,
      },
      waste: {
        food_waste_kg: Number(foodWasteKg) || 0,
        plastic_waste_kg: Number(plasticWasteKg) || 0,
        paper_waste_kg: Number(paperWasteKg) || 0,
        general_waste_kg: Number(generalWasteKg) || 0,
        disposal_method: disposalMethod,
      },
    };
  };

  const handleCalculateEmissions = async () => {
    setCalcError(null);
    setCalcSuccess(null);
    setAiMessage(null);

    if (elecKwh < 0 || distanceKm < 0 || fuelLiters < 0 || foodWasteKg < 0 || plasticWasteKg < 0 || paperWasteKg < 0 || generalWasteKg < 0) {
      setCalcError('Physical meter inputs cannot be negative. Correct invalid values before calculating.');
      return;
    }

    setIsCalculating(true);
    try {
      const payload = getPayload();
      const res = await api.calculateImpact(payload, true, auditTitle, selectedRegion);
      const savedCalcObj: ImpactCalculation = {
        ...res.results,
        id: res.calculation?.id ?? res.results.id,
        title: res.calculation?.title ?? auditTitle,
        reporting_period: res.calculation?.reporting_period ?? reportingPeriod,
      };
      setCalculationResult(savedCalcObj);
      setAiRecommendations([]);

      const updatedCalcs = await api.getCalculations();
      setSavedCalculations(updatedCalcs);

      if (selectedActivityId) {
        await api.updateActivity(selectedActivityId, payload);
        setCalcSuccess(`Saved Audit #${savedCalcObj.id} and updated activity record #${selectedActivityId} in MySQL.`);
      } else {
        const savedAct = await api.saveActivity(payload as CampusActivity);
        setSelectedActivityId(savedAct.id || null);
        setCalcSuccess(`Saved Audit #${savedCalcObj.id} and new activity record to MySQL.`);
      }
      const updatedActs = await api.getActivities();
      setActivitiesList(updatedActs);
    } catch (err: any) {
      console.error('Calculation error:', err);
      setCalcError(err.message || 'Failed to compute or persist calculation.');
    } finally {
      setIsCalculating(false);
    }
  };

  const handleGenerateAiRecommendations = async () => {
    if (!calculationResult) return;
    setIsGeneratingAi(true);
    setAiMessage(null);
    try {
      const res = await api.generateImpactRecommendations({
        calculation_id: calculationResult.id,
        activity_data: getPayload(),
        calculation_results: calculationResult,
      });
      setAiRecommendations(res.recommendations);
      setAiMessage(`Generated ${res.recommendations.length} recommendations powered by ${res.provider}.`);
    } catch (err: any) {
      setAiMessage(`Notice: ${err.message || 'Could not reach AI router'}`);
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleUpdateStatus = async (recId: number, newStatus: 'Planned' | 'In Progress' | 'Completed') => {
    try {
      const updated = await api.updateRecommendationStatus(recId, newStatus);
      setAiRecommendations((prev) => prev.map((r) => (r.id === recId ? { ...r, status: updated.status } : r)));
    } catch (err) {
      console.error('Failed to update status', err);
    }
  };

  const handleParseCsv = () => {
    try {
      const lines = csvText.trim().split('\n');
      if (lines.length < 2) {
        setCsvMessage('Error: CSV must include header + at least one row.');
        return;
      }
      let parsedKwh = elecKwh;
      let parsedDist = distanceKm;
      let parsedFood = foodWasteKg;
      let parsedPlastic = plasticWasteKg;
      lines.slice(1).forEach((line) => {
        const parts = line.split(',').map((p) => p.trim());
        const cat = (parts[0] || '').toLowerCase();
        const val = Number(parts[2]) || Number(parts[1]) || 0;
        if (cat.includes('elec') || cat.includes('energy') || cat.includes('kwh')) parsedKwh = val;
        else if (cat.includes('trans') || cat.includes('fleet') || cat.includes('km')) parsedDist = val;
        else if (cat.includes('food')) parsedFood = val;
        else if (cat.includes('plastic')) parsedPlastic = val;
      });
      setElecKwh(parsedKwh);
      setDistanceKm(parsedDist);
      setFoodWasteKg(parsedFood);
      setPlasticWasteKg(parsedPlastic);
      setCsvMessage('CSV values loaded into laboratory worksheet.');
      setTimeout(() => {
        setShowCsvModal(false);
        setCsvMessage(null);
      }, 1200);
    } catch (e: any) {
      setCsvMessage(`Parsing failed: ${e.message}`);
    }
  };

  const activeRegionObj = regions.find((r) => r.code === selectedRegion) || {
    code: 'US_EGRID',
    name: 'US Average (EPA eGRID 2024)',
    electricity: 0.417,
    unit: 'kg CO2e/kWh',
    source: 'EPA eGRID 2024',
    uncertainty: '±3.5%',
  };

  return (
    <div className="min-h-screen bg-[#faf7ef] text-[#162920]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* ── IVORY LAB HEADER ──────────────────────────────────────── */}
        <div className="bg-white border border-[#e3dccb] rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#eaf3ed] border border-[#c3decb] text-[#14452f] text-xs font-mono font-semibold">
              <Calculator className="w-3.5 h-3.5 text-[#d97706]" />
              <span>ENVIRONMENTAL ASSESSMENT LABORATORY</span>
            </div>
            <h1 className="font-space text-3xl sm:text-4xl font-bold text-[#14452f] tracking-tight">
              Carbon Footprint Worksheet & Ledger
            </h1>
            <p className="text-sm text-[#4e6155] max-w-2xl">
              Enter metered electricity, campus fleet transit, and solid waste quantities to run deterministic GHG Protocol arithmetic saved directly to MySQL.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => setShowCsvModal(true)}
              className="px-4 py-2 rounded-xl bg-[#faf7ef] border border-[#d6cebc] text-[#14452f] hover:bg-[#f1ece0] text-xs font-mono font-semibold flex items-center gap-2"
            >
              <Upload className="w-3.5 h-3.5 text-[#d97706]" />
              Import CSV
            </button>

            <div className="flex bg-[#f1ece0] border border-[#dcd4c1] p-1 rounded-xl text-xs font-mono">
              <button
                onClick={() => switchTab('form')}
                className={`px-3.5 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
                  activeTab === 'form' ? 'bg-[#14452f] text-white shadow-xs' : 'text-[#4e6155] hover:text-[#14452f]'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                Worksheet
              </button>
              <button
                onClick={() => switchTab('history')}
                className={`px-3.5 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
                  activeTab === 'history' ? 'bg-[#14452f] text-white shadow-xs' : 'text-[#4e6155] hover:text-[#14452f]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Saved Audits ({savedCalculations.length})
              </button>
            </div>
          </div>
        </div>

        {/* ── CSV MODAL ─────────────────────────────────────────────── */}
        <AnimatePresence>
          {showCsvModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
              <motion.div
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                className="bg-white border border-[#d6cebc] rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl text-[#162920]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm flex items-center gap-2 text-[#14452f]">
                    <FileSpreadsheet className="w-4 h-4 text-[#d97706]" />
                    Import Activity Data from CSV
                  </span>
                  <button onClick={() => setShowCsvModal(false)} className="p-1 text-slate-500 hover:text-slate-900">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs font-mono text-[#4e6155]">
                  Format: <code>Category, Subtype, Quantity, Unit, Notes</code>
                </p>
                <textarea
                  rows={5}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="Category,Subtype,Quantity,Unit&#10;Electricity,Science Building,12500,kWh&#10;Transportation,campus_shuttle,4200,km"
                  className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-xl p-3 text-xs font-mono focus:outline-none focus:border-[#14452f]"
                />
                {csvMessage && (
                  <div className="text-xs font-mono p-2 rounded bg-[#eaf3ed] text-[#14452f]">{csvMessage}</div>
                )}
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowCsvModal(false)} className="px-3.5 py-1.5 rounded-lg border border-[#d6cebc] text-xs font-mono">
                    Cancel
                  </button>
                  <button onClick={handleParseCsv} className="px-4 py-1.5 rounded-lg bg-[#14452f] text-white text-xs font-mono font-bold">
                    Load Values
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* ── TAB 1: HISTORY & SAVED MYSQL ACTIVITIES ───────────────── */}
        {activeTab === 'history' ? (
          <div className="bg-white border border-[#e3dccb] rounded-2xl p-6 space-y-8 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#ebe5d6] pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#14452f]">Saved Carbon Calculation Audits</h2>
                <p className="text-xs font-mono text-[#5c6b62]">
                  Select any MySQL audit record to inspect mathematical proof or reload into worksheet.
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedActivityId(null);
                  setAuditTitle('New Campus Operations Audit');
                  switchTab('form');
                }}
                className="px-4 py-2 rounded-xl bg-[#14452f] text-white text-xs font-mono font-bold hover:bg-[#0f3624]"
              >
                + New Audit Entry
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#f4efe3] text-[#4e6155] border-b border-[#dfd7c5]">
                  <tr>
                    <th className="p-3">Audit Title</th>
                    <th className="p-3">Period</th>
                    <th className="p-3">Net Footprint</th>
                    <th className="p-3">Electricity</th>
                    <th className="p-3">Transit</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eee9dc]">
                  {savedCalculations.map((calc) => (
                    <tr key={calc.id} className="hover:bg-[#faf7ef]">
                      <td className="p-3 font-bold text-[#14452f]">{calc.title}</td>
                      <td className="p-3 text-[#d97706] font-semibold">{calc.reporting_period || '2026-10'}</td>
                      <td className="p-3 font-bold">{calc.total_tonnes_co2e} t CO₂e</td>
                      <td className="p-3">
                        {(calc.breakdown?.electricity?.consumption_kwh ?? calc.activity_data?.electricity?.consumption_kwh ?? 0).toLocaleString()} kWh
                      </td>
                      <td className="p-3">
                        {(calc.breakdown?.transportation?.distance_km ?? calc.activity_data?.transportation?.distance_km ?? 0).toLocaleString()} km
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={async () => {
                            setCalculationResult(calc);
                            setAuditTitle(calc.title || auditTitle);
                            setReportingPeriod(calc.reporting_period || reportingPeriod);
                            if (calc.region_code) setSelectedRegion(calc.region_code);
                            const ad: any = calc.activity_data;
                            if (ad?.electricity?.consumption_kwh !== undefined) setElecKwh(Number(ad.electricity.consumption_kwh));
                            if (ad?.transportation?.distance_km !== undefined) setDistanceKm(Number(ad.transportation.distance_km));
                            if (ad?.waste?.food_waste_kg !== undefined) setFoodWasteKg(Number(ad.waste.food_waste_kg));
                            if (calc.id) {
                              const recs = await api.getRecommendations(calc.id).catch(() => []);
                              setAiRecommendations(recs);
                            }
                            switchTab('form');
                          }}
                          className="px-3 py-1 rounded-lg bg-[#eaf3ed] text-[#14452f] border border-[#c3decb] font-bold hover:bg-[#14452f] hover:text-white transition-colors"
                        >
                          Load Audit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-4 border-t border-[#ebe5d6] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#14452f]">
                  Persisted MySQL Campus Activity Logs ({activitiesList.length})
                </h3>
                <span className="text-[11px] font-mono text-[#5c6b62]">Edit or delete individual meter entries</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#f4efe3] text-[#4e6155] border-b border-[#dfd7c5]">
                    <tr>
                      <th className="p-2.5">ID</th>
                      <th className="p-2.5">Category</th>
                      <th className="p-2.5">Building / Subtype</th>
                      <th className="p-2.5">Quantity</th>
                      <th className="p-2.5">Period</th>
                      <th className="p-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eee9dc]">
                    {activitiesList.slice(0, 12).map((act: any) => (
                      <tr key={act.id} className="hover:bg-[#faf7ef]">
                        <td className="p-2.5 text-[#718075]">#{act.id}</td>
                        <td className="p-2.5 capitalize font-semibold text-[#14452f]">{act.activity_category || 'bundle'}</td>
                        <td className="p-2.5">{act.building_name || act.activity_subtype || act.title}</td>
                        <td className="p-2.5 font-bold">
                          {act.activity_quantity !== undefined
                            ? `${Number(act.activity_quantity).toLocaleString()} ${act.measurement_unit || ''}`
                            : `${act.electricity?.consumption_kwh ?? 0} kWh`}
                        </td>
                        <td className="p-2.5 text-[#5c6b62]">
                          {act.reporting_start_date ? String(act.reporting_start_date).slice(0, 7) : act.reporting_period}
                        </td>
                        <td className="p-2.5 text-right space-x-2">
                          <button
                            onClick={() => handleLoadActivity(act)}
                            className="px-2.5 py-1 rounded bg-[#eef4fb] text-[#1d4ed8] border border-[#bfdbfe] font-bold"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteActivity(act.id)}
                            className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 font-semibold"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* ── TAB 2: LABORATORY ASSESSMENT WORKSHEET ───────────────── */
          <div className="space-y-6">
            {/* Control Strip: Region + Mode */}
            <div className="bg-white border border-[#e3dccb] rounded-xl p-4 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
              <div className="flex flex-wrap items-center gap-3">
                <Globe className="w-4 h-4 text-[#14452f]" />
                <span className="text-xs font-mono font-bold text-[#14452f]">Grid Region:</span>
                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-1.5 text-xs font-mono text-[#14452f] font-semibold focus:outline-none focus:border-[#14452f]"
                >
                  {(regions.length > 0
                    ? regions
                    : [
                        { code: 'US_EGRID', name: 'US Average (EPA eGRID 2024)' },
                        { code: 'UK_DEFRA', name: 'United Kingdom (DEFRA / DESNZ 2024)' },
                        { code: 'EU_AVERAGE', name: 'European Union (EEA 2024)' },
                        { code: 'INDIA_CEA', name: 'India National Grid (CEA v19)' },
                        { code: 'GLOBAL_DEFAULT', name: 'Global Average (IEA 2023)' },
                      ]
                  ).map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <span className="text-xs font-mono text-[#d97706] font-semibold">
                  {activeRegionObj.electricity} {activeRegionObj.unit}
                </span>
              </div>

              <div className="flex bg-[#f1ece0] p-1 rounded-lg border border-[#dcd4c1] text-xs font-mono">
                <button
                  onClick={() => setInputMode('form')}
                  className={`px-3 py-1 rounded-md font-semibold ${
                    inputMode === 'form' ? 'bg-white text-[#14452f] shadow-xs' : 'text-[#5c6b62]'
                  }`}
                >
                  Full Worksheet
                </button>
                <button
                  onClick={() => setInputMode('wizard')}
                  className={`px-3 py-1 rounded-md font-semibold ${
                    inputMode === 'wizard' ? 'bg-white text-[#14452f] shadow-xs' : 'text-[#5c6b62]'
                  }`}
                >
                  8-Step Guided
                </button>
              </div>
            </div>

            {calcError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs font-mono text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{calcError}</span>
              </div>
            )}

            {calcSuccess && (
              <div className="p-3.5 rounded-xl bg-[#eaf3ed] border border-[#b7d6c2] text-xs font-mono text-[#14452f] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{calcSuccess}</span>
                </div>
                {selectedActivityId && (
                  <button onClick={() => setSelectedActivityId(null)} className="underline text-[#d97706] font-bold">
                    Switch to New Entry
                  </button>
                )}
              </div>
            )}

            {warnings.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-mono text-amber-900 space-y-1">
                {warnings.map((w, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#d97706]" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Audit Title & Period Row */}
            {inputMode === 'form' && (
              <div className="bg-white border border-[#e3dccb] rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="text-[11px] font-mono font-bold uppercase text-[#4e6155] block mb-1">
                    Assessment Title {selectedActivityId ? `(Editing Activity #${selectedActivityId})` : '(New Record)'}
                  </label>
                  <input
                    type="text"
                    value={auditTitle}
                    onChange={(e) => setAuditTitle(e.target.value)}
                    className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3.5 py-2.5 text-sm font-medium text-[#162920] focus:outline-none focus:border-[#14452f]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono font-bold uppercase text-[#4e6155] block mb-1">
                    Reporting Period
                  </label>
                  <input
                    type="month"
                    value={reportingPeriod}
                    onChange={(e) => {
                      setReportingPeriod(e.target.value);
                      setElecMonth(e.target.value);
                    }}
                    className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3.5 py-2.5 text-sm font-mono text-[#162920] focus:outline-none focus:border-[#14452f]"
                  />
                </div>
              </div>
            )}

            {inputMode === 'wizard' ? (
              <div className="bg-white border border-[#e3dccb] rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-mono text-[#4e6155]">
                    <span className="font-bold text-[#14452f]">Step {wizardStep} of 8</span>
                    <span>Guided Environmental Audit</span>
                  </div>
                  <div className="w-full h-2 bg-[#f1ece0] rounded-full overflow-hidden flex">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <div
                        key={s}
                        className={`flex-1 border-r border-white ${s <= wizardStep ? 'bg-[#14452f]' : 'bg-[#e3dccb]'}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="min-h-[150px] py-2 max-w-lg space-y-4">
                  {wizardStep === 1 && (
                    <>
                      <h3 className="text-lg font-bold text-[#14452f]">1. Assessment Title & Period</h3>
                      <input type="text" value={auditTitle} onChange={(e) => setAuditTitle(e.target.value)} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3.5 py-2.5 text-sm" />
                      <input type="month" value={reportingPeriod} onChange={(e) => setReportingPeriod(e.target.value)} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3.5 py-2.5 text-sm font-mono" />
                    </>
                  )}
                  {wizardStep === 2 && (
                    <>
                      <h3 className="text-lg font-bold text-[#14452f]">2. Target Campus Facility</h3>
                      <select value={buildingId} onChange={(e) => setBuildingId(Number(e.target.value))} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3.5 py-2.5 text-sm">
                        {buildings.map((b) => (
                          <option key={b.id} value={b.id}>{b.name} ({b.type})</option>
                        ))}
                      </select>
                    </>
                  )}
                  {wizardStep === 3 && (
                    <>
                      <h3 className="text-lg font-bold text-[#14452f]">3. Grid Electricity Consumption (kWh)</h3>
                      <input type="number" min="0" value={elecKwh} onChange={(e) => setElecKwh(Number(e.target.value))} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3.5 py-2.5 text-base font-mono font-bold" />
                    </>
                  )}
                  {wizardStep === 4 && (
                    <>
                      <h3 className="text-lg font-bold text-[#14452f]">4. Fleet Vehicle & Fuel</h3>
                      <div className="grid grid-cols-2 gap-3">
                        <select value={vehicleCategory} onChange={(e) => setVehicleCategory(e.target.value as any)} className="bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-sm">
                          <option value="campus_shuttle">Campus Shuttle</option>
                          <option value="passenger_car">Passenger Car</option>
                          <option value="utility_van">Utility Van</option>
                          <option value="motorcycle">Motorcycle</option>
                        </select>
                        <select value={fuelType} onChange={(e) => setFuelType(e.target.value as any)} className="bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-sm">
                          <option value="diesel">Diesel</option>
                          <option value="petrol">Petrol</option>
                          <option value="electric">Electric</option>
                          <option value="cng">CNG</option>
                        </select>
                      </div>
                    </>
                  )}
                  {wizardStep === 5 && (
                    <>
                      <h3 className="text-lg font-bold text-[#14452f]">5. Fleet Operating Distance (km)</h3>
                      <input type="number" min="0" value={distanceKm} onChange={(e) => setDistanceKm(Number(e.target.value))} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3.5 py-2.5 text-base font-mono font-bold" />
                    </>
                  )}
                  {wizardStep === 6 && (
                    <>
                      <h3 className="text-lg font-bold text-[#14452f]">6. Food & General Waste (kg)</h3>
                      <div className="grid grid-cols-2 gap-3">
                        <input type="number" min="0" value={foodWasteKg} onChange={(e) => setFoodWasteKg(Number(e.target.value))} className="bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-sm font-mono" />
                        <input type="number" min="0" value={generalWasteKg} onChange={(e) => setGeneralWasteKg(Number(e.target.value))} className="bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-sm font-mono" />
                      </div>
                    </>
                  )}
                  {wizardStep === 7 && (
                    <>
                      <h3 className="text-lg font-bold text-[#14452f]">7. Recyclable Streams (kg)</h3>
                      <div className="grid grid-cols-2 gap-3">
                        <input type="number" min="0" value={plasticWasteKg} onChange={(e) => setPlasticWasteKg(Number(e.target.value))} className="bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-sm font-mono" />
                        <input type="number" min="0" value={paperWasteKg} onChange={(e) => setPaperWasteKg(Number(e.target.value))} className="bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-sm font-mono" />
                      </div>
                    </>
                  )}
                  {wizardStep === 8 && (
                    <>
                      <h3 className="text-lg font-bold text-[#14452f]">8. Waste Disposal Route</h3>
                      <select value={disposalMethod} onChange={(e) => setDisposalMethod(e.target.value as any)} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3.5 py-2.5 text-sm">
                        <option value="landfill">Municipal Landfill</option>
                        <option value="compost">Managed Composting</option>
                        <option value="recycled">Material Recovery Recycling</option>
                        <option value="waste_to_energy">Waste-to-Energy</option>
                      </select>
                    </>
                  )}
                </div>

                <div className="flex justify-between pt-4 border-t border-[#ebe5d6]">
                  <button
                    disabled={wizardStep === 1}
                    onClick={() => setWizardStep((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 rounded-xl border border-[#d6cebc] text-xs font-mono disabled:opacity-40 flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  {wizardStep < 8 ? (
                    <button
                      onClick={() => setWizardStep((p) => Math.min(8, p + 1))}
                      className="px-5 py-2 rounded-xl bg-[#14452f] text-white text-xs font-mono font-bold flex items-center gap-1"
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      onClick={handleCalculateEmissions}
                      disabled={isCalculating}
                      className="px-6 py-2.5 rounded-xl bg-[#d97706] text-white text-xs font-mono font-bold flex items-center gap-2"
                    >
                      <Calculator className="w-4 h-4" />
                      {isCalculating ? 'Computing...' : 'Compute & Save'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* 3 DISTINCT COLOR-CODED STREAM CARDS */
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Stream A: Electricity (Forest Green) */}
                <div className="bg-white border border-[#e3dccb] border-t-4 border-t-[#14452f] rounded-xl p-5 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-[#eee9dc]">
                    <span className="font-bold text-sm text-[#14452f] flex items-center gap-2">
                      <Zap className="w-4 h-4" /> A. Electricity (Scope 2)
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#eaf3ed] text-[#14452f] font-bold">
                      kWh
                    </span>
                  </div>

                  <div className="w-full h-28 rounded-lg overflow-hidden bg-[#0a1912]">
                    <Suspense fallback={<CanvasLoadingFallback text="3D Grid..." />}>
                      <CanvasContainer camera={{ position: [0, 1.8, 3.8], fov: 46 }}>
                        <EnergyGrid3D kwh={elecKwh} />
                      </CanvasContainer>
                    </Suspense>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Facility</label>
                      <select
                        value={buildingId}
                        onChange={(e) => setBuildingId(Number(e.target.value))}
                        className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-sm text-[#162920]"
                      >
                        {buildings.map((b) => (
                          <option key={b.id} value={b.id}>{b.name} ({b.type})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Electricity (kWh)</label>
                      <input
                        type="number"
                        min="0"
                        value={elecKwh}
                        onChange={(e) => setElecKwh(Number(e.target.value))}
                        className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-base font-mono font-bold text-[#14452f]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Meter Notes</label>
                      <input
                        type="text"
                        value={elecNotes}
                        onChange={(e) => setElecNotes(e.target.value)}
                        className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Stream B: Transportation (Burnt Orange) */}
                <div className="bg-white border border-[#e3dccb] border-t-4 border-t-[#d97706] rounded-xl p-5 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-[#eee9dc]">
                    <span className="font-bold text-sm text-[#b45309] flex items-center gap-2">
                      <Truck className="w-4 h-4" /> B. Transit Fleet (Scope 1)
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-50 text-[#b45309] font-bold">
                      {transMethod === 'fuel' ? 'Liters' : 'km'}
                    </span>
                  </div>

                  <div className="w-full h-28 rounded-lg overflow-hidden bg-[#16120c]">
                    <Suspense fallback={<CanvasLoadingFallback text="3D Fleet..." />}>
                      <CanvasContainer camera={{ position: [0, 2.2, 3.8], fov: 46 }}>
                        <TransitFleet3D
                          vehicleCategory={vehicleCategory}
                          fuelType={fuelType}
                          distanceKm={distanceKm}
                          vehicleCount={vehicleCount}
                        />
                      </CanvasContainer>
                    </Suspense>
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Vehicle</label>
                        <select value={vehicleCategory} onChange={(e) => setVehicleCategory(e.target.value as any)} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-2.5 py-2 text-xs">
                          <option value="campus_shuttle">Shuttle</option>
                          <option value="passenger_car">Car</option>
                          <option value="utility_van">Van</option>
                          <option value="motorcycle">Motorcycle</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Fuel</label>
                        <select value={fuelType} onChange={(e) => setFuelType(e.target.value as any)} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-2.5 py-2 text-xs">
                          <option value="diesel">Diesel</option>
                          <option value="petrol">Petrol</option>
                          <option value="electric">Electric</option>
                          <option value="cng">CNG</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[#4e6155]">Method:</span>
                      <div className="flex bg-[#f1ece0] rounded p-0.5 border border-[#d6cebc]">
                        <button
                          type="button"
                          onClick={() => setTransMethod('distance')}
                          className={`px-2 py-0.5 rounded ${transMethod === 'distance' ? 'bg-[#d97706] text-white font-bold' : 'text-[#5c6b62]'}`}
                        >
                          Distance
                        </button>
                        <button
                          type="button"
                          onClick={() => setTransMethod('fuel')}
                          disabled={fuelType === 'electric'}
                          className={`px-2 py-0.5 rounded disabled:opacity-40 ${transMethod === 'fuel' ? 'bg-[#d97706] text-white font-bold' : 'text-[#5c6b62]'}`}
                        >
                          Fuel (L)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {transMethod === 'fuel' && fuelType !== 'electric' ? (
                        <div>
                          <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Fuel (Liters)</label>
                          <input type="number" min="0" value={fuelLiters} onChange={(e) => setFuelLiters(Number(e.target.value))} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-sm font-mono font-bold text-[#b45309]" />
                        </div>
                      ) : (
                        <div>
                          <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Distance (km)</label>
                          <input type="number" min="0" value={distanceKm} onChange={(e) => setDistanceKm(Number(e.target.value))} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-sm font-mono font-bold text-[#b45309]" />
                        </div>
                      )}
                      <div>
                        <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Vehicles</label>
                        <input type="number" min="1" value={vehicleCount} onChange={(e) => setVehicleCount(Number(e.target.value))} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-sm font-mono font-bold" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stream C: Solid Waste (Slate) */}
                <div className="bg-white border border-[#e3dccb] border-t-4 border-t-slate-600 rounded-xl p-5 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-[#eee9dc]">
                    <span className="font-bold text-sm text-slate-800 flex items-center gap-2">
                      <Trash2 className="w-4 h-4" /> C. Solid Waste (Scope 3)
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                      kg
                    </span>
                  </div>

                  <div className="w-full h-28 rounded-lg overflow-hidden bg-[#11151a]">
                    <Suspense fallback={<CanvasLoadingFallback text="3D Waste..." />}>
                      <CanvasContainer camera={{ position: [0, 2.0, 3.8], fov: 46 }}>
                        <WasteSegregation3D
                          foodWasteKg={foodWasteKg}
                          plasticWasteKg={plasticWasteKg}
                          paperWasteKg={paperWasteKg}
                          generalWasteKg={generalWasteKg}
                          disposalMethod={disposalMethod}
                        />
                      </CanvasContainer>
                    </Suspense>
                  </div>

                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Food (kg)</label>
                        <input type="number" min="0" value={foodWasteKg} onChange={(e) => setFoodWasteKg(Number(e.target.value))} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-1.5 text-sm font-mono font-bold" />
                      </div>
                      <div>
                        <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Plastic (kg)</label>
                        <input type="number" min="0" value={plasticWasteKg} onChange={(e) => setPlasticWasteKg(Number(e.target.value))} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-1.5 text-sm font-mono font-bold" />
                      </div>
                      <div>
                        <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Paper (kg)</label>
                        <input type="number" min="0" value={paperWasteKg} onChange={(e) => setPaperWasteKg(Number(e.target.value))} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-1.5 text-sm font-mono font-bold" />
                      </div>
                      <div>
                        <label className="text-[11px] font-mono text-[#4e6155] block mb-1">General (kg)</label>
                        <input type="number" min="0" value={generalWasteKg} onChange={(e) => setGeneralWasteKg(Number(e.target.value))} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-1.5 text-sm font-mono font-bold" />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-mono text-[#4e6155] block mb-1">Disposal Method</label>
                      <select value={disposalMethod} onChange={(e) => setDisposalMethod(e.target.value as any)} className="w-full bg-[#faf7ef] border border-[#d6cebc] rounded-lg px-3 py-2 text-xs">
                        <option value="landfill">Municipal Landfill</option>
                        <option value="compost">Compost Program</option>
                        <option value="recycled">Recycling Diversion</option>
                        <option value="waste_to_energy">Waste to Energy</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Calculate Bar */}
            {inputMode === 'form' && (
              <div className="bg-white border border-[#e3dccb] rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-mono text-[#4e6155]">
                  <ShieldCheck className="w-4 h-4 text-[#14452f]" />
                  <span>Deterministic Factor Source: {activeRegionObj.source}</span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setSelectedActivityId(null);
                      setElecKwh(10000);
                      setDistanceKm(3000);
                      setFoodWasteKg(300);
                      setCalcError(null);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-[#d6cebc] text-xs font-mono text-[#4e6155] hover:bg-[#f4efe3] flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                  <button
                    onClick={handleCalculateEmissions}
                    disabled={isCalculating}
                    className="px-7 py-2.5 rounded-xl bg-[#14452f] hover:bg-[#0f3624] text-white font-bold text-xs font-mono uppercase tracking-wider shadow-md flex items-center gap-2 disabled:opacity-50"
                  >
                    <Calculator className="w-4 h-4 text-[#fbbf24]" />
                    {isCalculating ? 'Computing...' : 'Calculate & Persist to MySQL'}
                  </button>
                </div>
              </div>
            )}

            {/* ── FORMAL ASSESSMENT REPORT CARD ──────────────────────── */}
            {calculationResult && (
              <div className="bg-white border-2 border-[#14452f]/25 rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#ebe5d6] pb-4">
                  <div className="flex items-center gap-2">
                    <BarChart2 className="w-5 h-5 text-[#14452f]" />
                    <h2 className="font-space text-xl font-bold text-[#14452f]">
                      Environmental Assessment Report
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="px-2.5 py-1 rounded bg-[#faf7ef] border border-[#d6cebc] text-[#4e6155]">
                      {calculationResult.uncertainty_rating || '±3.5% Tier 1'}
                    </span>
                    <span className="px-2.5 py-1 rounded bg-[#eaf3ed] text-[#14452f] font-bold">
                      {calculationResult.region_name || activeRegionObj.name}
                    </span>
                  </div>
                </div>

                {/* Numbers + 3D Carbon Sphere */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-8 space-y-4">
                    <div className="p-6 rounded-xl bg-[#14452f] text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-200 block">
                          Net Audited Carbon Footprint
                        </span>
                        <div className="font-space text-4xl sm:text-5xl font-bold mt-1">
                          {calculationResult.total_kg_co2e.toLocaleString()}{' '}
                          <span className="text-lg font-normal text-amber-300">kg CO₂e</span>
                        </div>
                        <span className="text-xs font-mono text-emerald-100/80 block mt-1">
                          = {calculationResult.total_tonnes_co2e} Metric Tonnes CO₂e
                        </span>
                      </div>
                      <div className="text-xs font-mono space-y-1 text-right">
                        <div>Gross: {(calculationResult.gross_emissions_kg ?? calculationResult.total_kg_co2e).toLocaleString()} kg</div>
                        <div className="text-amber-300">Avoided Offset: -{(calculationResult.avoided_emissions_kg ?? 0).toLocaleString()} kg</div>
                      </div>
                    </div>

                    {/* Mathematical Formulas */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                      <div className="p-3.5 rounded-xl bg-[#faf7ef] border border-[#dfd7c5] space-y-1">
                        <span className="font-bold text-[#14452f] block">
                          Scope 2 ({calculationResult.breakdown.electricity.percentage}%)
                        </span>
                        <div className="text-[#162920]">{calculationResult.breakdown.electricity.formula}</div>
                        <div className="text-[10px] text-[#5c6b62]">{calculationResult.breakdown.electricity.source_description}</div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#faf7ef] border border-[#dfd7c5] space-y-1">
                        <span className="font-bold text-[#b45309] block">
                          Scope 1 ({calculationResult.breakdown.transportation.percentage}%)
                        </span>
                        <div className="text-[#162920]">{calculationResult.breakdown.transportation.formula}</div>
                        <div className="text-[10px] text-[#5c6b62]">{calculationResult.breakdown.transportation.source_description}</div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#faf7ef] border border-[#dfd7c5] space-y-1">
                        <span className="font-bold text-slate-700 block">
                          Scope 3 ({calculationResult.breakdown.waste.percentage}%)
                        </span>
                        <div className="text-[#162920]">
                          Gross: {calculationResult.breakdown.waste.gross_emissions_kg ?? calculationResult.breakdown.waste.emissions_kg_co2e} kg
                        </div>
                        <div className="text-[10px] text-[#5c6b62]">{calculationResult.breakdown.waste.source_description}</div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-4 h-56 rounded-xl overflow-hidden bg-[#0c1a13] border border-[#14452f]/30 relative">
                    <Suspense fallback={<CanvasLoadingFallback text="Carbon Vortex..." />}>
                      <CanvasContainer camera={{ position: [0, 0, 4.2], fov: 46 }}>
                        <CarbonSphere3D
                          totalKgCo2e={calculationResult.total_kg_co2e}
                          grossKg={calculationResult.gross_emissions_kg}
                          avoidedKg={calculationResult.avoided_emissions_kg}
                          scope1Ratio={calculationResult.breakdown.transportation.percentage / 100}
                          scope2Ratio={calculationResult.breakdown.electricity.percentage / 100}
                          scope3Ratio={calculationResult.breakdown.waste.percentage / 100}
                        />
                      </CanvasContainer>
                    </Suspense>
                    <span className="absolute bottom-2 right-2 text-[10px] font-mono text-emerald-300 bg-black/70 px-2 py-0.5 rounded">
                      3D Carbon Matrix
                    </span>
                  </div>
                </div>

                {/* Gemini AI Interventions */}
                <div className="pt-4 border-t border-[#ebe5d6] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-base text-[#14452f] flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#d97706]" />
                        Gemini AI Decarbonization Recommendations
                      </h3>
                      <p className="text-xs font-mono text-[#5c6b62]">
                        Audited interventions referencing ASHRAE 90.1, EPA WARM v15, and ISO 50001
                      </p>
                    </div>
                    <button
                      onClick={handleGenerateAiRecommendations}
                      disabled={isGeneratingAi}
                      className="px-5 py-2.5 rounded-xl bg-[#d97706] hover:bg-[#b45309] text-white font-bold text-xs font-mono flex items-center gap-2 disabled:opacity-50"
                    >
                      <Sparkles className="w-4 h-4" />
                      {isGeneratingAi ? 'Generating...' : 'Generate Recommendations'}
                    </button>
                  </div>

                  {aiMessage && (
                    <div className="text-xs font-mono p-3 rounded-lg bg-[#eaf3ed] text-[#14452f]">{aiMessage}</div>
                  )}

                  {aiRecommendations.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {aiRecommendations.map((rec) => (
                        <div key={rec.id} className="p-4 rounded-xl bg-[#faf7ef] border border-[#dfd7c5] space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#14452f]">{rec.title}</span>
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-[#b45309] font-mono text-[10px] font-bold">
                              {rec.priority}
                            </span>
                          </div>
                          <p className="text-[#4e6155] leading-relaxed">{rec.description}</p>
                          <div className="flex items-center justify-between pt-1 text-[10px] font-mono text-[#5c6b62]">
                            <span>Ref: {rec.references?.join(', ') || 'ASHRAE 90.1'}</span>
                            <button
                              onClick={() => handleUpdateStatus(rec.id, rec.status === 'Completed' ? 'Planned' : 'Completed')}
                              className="text-[#14452f] font-bold underline"
                            >
                              {rec.status || 'Planned'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
