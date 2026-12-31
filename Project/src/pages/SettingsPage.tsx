import React, { useEffect, useState } from 'react';
import {
  Database,
  Globe,
  Cpu,
  RefreshCw,
  CheckCircle2,
  Sliders,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../utils/api';
import { AIStatus, DatabaseHealth, RegionEmissionFactor } from '../types';

export default function SettingsPage() {
  const [regions, setRegions] = useState<RegionEmissionFactor[]>([]);
  const [selectedRegion, setSelectedRegion] = useState<string>(() => {
    return localStorage.getItem('greencampus_default_region') || 'IN-SOUTH';
  });
  const [dbHealth, setDbHealth] = useState<DatabaseHealth | null>(null);
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [isProbingDb, setIsProbingDb] = useState(false);
  const [isProbingAi, setIsProbingAi] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string>('');

  const probeDatabase = async () => {
    setIsProbingDb(true);
    try {
      const res = await api.getDatabaseHealth();
      setDbHealth(res);
    } catch (err: any) {
      setDbHealth({
        status: 'unhealthy',
        connected: false,
        database: 'greencampus_db',
        latency_ms: 0,
        error: err?.message || 'Unable to query backend health endpoint.',
      });
    } finally {
      setIsProbingDb(false);
    }
  };

  const probeAi = async () => {
    setIsProbingAi(true);
    try {
      const res = await api.getAiStatus();
      setAiStatus(res);
    } catch (err: any) {
      setAiStatus({
        connected: false,
        configured: false,
        model: 'gemini-flash-lite-latest',
        latency_ms: 0,
        error: err?.message || 'Unable to reach Gemini diagnostic endpoint.',
        approved_tools: [],
      });
    } finally {
      setIsProbingAi(false);
    }
  };

  useEffect(() => {
    api
      .getRegionalEmissionFactors()
      .then((res) => {
        if (Array.isArray(res?.regions)) {
          setRegions(res.regions);
          if (!localStorage.getItem('greencampus_default_region') && res.default_region) {
            setSelectedRegion(res.default_region);
          }
        }
      })
      .catch(() => {});

    probeDatabase();
    probeAi();
  }, []);

  const handleSaveProfile = () => {
    localStorage.setItem('greencampus_default_region', selectedRegion);
    setSaveNotice(`Default regional carbon factor profile saved (${selectedRegion}).`);
    setTimeout(() => setSaveNotice(''), 4000);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 text-slate-800">
      {/* ── CLEAN SETTINGS HEADER ────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700 mb-1.5">
            <Sliders className="w-3.5 h-3.5" />
            Platform Preferences & System Health
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Settings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure regional emission calibration and inspect live MySQL and Gemini diagnostics.
          </p>
        </div>

        <button
          onClick={handleSaveProfile}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm transition-colors self-start sm:self-auto"
        >
          Save Default Profile
        </button>
      </div>

      {saveNotice && (
        <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* ── GROUPED SECTION 1: REGIONAL EMISSION FACTOR PROFILE ──────── */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-teal-600" />
              Regional Electrical Grid Emission Factors
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Used as the default interconnect calibration when running new Impact Calculator audits.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-mono font-medium">
            {selectedRegion}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {regions.map((reg) => {
            const isSelected = selectedRegion === reg.code;
            return (
              <button
                type="button"
                key={reg.code}
                onClick={() => setSelectedRegion(reg.code)}
                className={`text-left p-4 rounded-xl border transition-all ${
                  isSelected
                    ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-600'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-mono font-semibold text-slate-900">{reg.code}</span>
                  {isSelected && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                      Default
                    </span>
                  )}
                </div>
                <div className="text-sm font-medium text-slate-800">{reg.name}</div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Electricity Factor</span>
                    <span className="font-mono font-semibold text-teal-700">{reg.electricity} kg/kWh</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Authority</span>
                    <span className="text-slate-700">{reg.source}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── GROUPED SECTION 2: INFRASTRUCTURE & AI DIAGNOSTICS ───────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* MySQL 8.0 Diagnostics */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-teal-600" />
              MySQL 8.0 Storage Connection
            </h2>
            <button
              onClick={probeDatabase}
              disabled={isProbingDb}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isProbingDb ? 'animate-spin' : ''}`} />
              Test
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <span className="inline-flex items-center gap-2 font-medium text-slate-900">
                <span
                  className={`w-2 h-2 rounded-full ${
                    dbHealth?.connected ? 'bg-teal-600' : 'bg-amber-500'
                  }`}
                />
                {dbHealth?.connected
                  ? 'Active (mysql_connected)'
                  : dbHealth?.storage_mode || 'Checking...'}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">Schema & Tables</span>
              <span className="font-mono text-xs font-semibold text-slate-900">
                {dbHealth?.database_name || dbHealth?.database || 'greencampus_db'} ({dbHealth?.tables_count ?? 0}/13 tables)
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">Query Latency</span>
              <span className="font-mono text-xs font-semibold text-teal-700">
                {dbHealth?.latency_ms ?? 0} ms
              </span>
            </div>
          </div>

          {dbHealth?.error && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Diagnostic note: {dbHealth.error}
            </div>
          )}
        </section>

        {/* Gemini Grounding Diagnostics */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-teal-600" />
              Google Gemini AI Grounding
            </h2>
            <button
              onClick={probeAi}
              disabled={isProbingAi}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isProbingAi ? 'animate-spin' : ''}`} />
              Ping
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">Connection</span>
              <span className="inline-flex items-center gap-2 font-medium text-slate-900">
                <span
                  className={`w-2 h-2 rounded-full ${
                    aiStatus?.connected ? 'bg-teal-600' : 'bg-amber-500'
                  }`}
                />
                {aiStatus?.connected ? 'Connected' : 'Fallback / Offline'}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">Model</span>
              <span className="font-mono text-xs font-semibold text-slate-900">
                {aiStatus?.model || 'gemini-flash-lite-latest'}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">Inference Latency</span>
              <span className="font-mono text-xs font-semibold text-teal-700">
                {aiStatus?.connected ? `${aiStatus.latency_ms} ms` : 'Unavailable'}
              </span>
            </div>
          </div>

          <div className="pt-1">
            <div className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
              Approved Function Calling Tools ({aiStatus?.approved_tools?.length || 0})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(aiStatus?.approved_tools || []).map((tool) => (
                <span
                  key={tool}
                  className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200"
                >
                  {tool}()
                </span>
              ))}
            </div>
          </div>

          {aiStatus?.error && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Diagnostic note: {aiStatus.error}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
