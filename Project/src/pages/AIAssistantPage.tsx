import React, { useEffect, useRef, useState, lazy } from 'react';
import {
  Send,
  Sparkles,
  Bot,
  User,
  Database,
  CheckCircle2,
  Cpu,
  Lightbulb,
  Loader2,
  Wrench,
} from 'lucide-react';
import { api } from '../utils/api';
import { AIRecommendation, AIStatus, CampusSummary, ChatMessage } from '../types';
import CanvasContainer from '../components/3d/CanvasContainer';

const AIOrb3D = lazy(() => import('../components/3d/AIOrb3D'));

interface MessageMeta {
  provider?: string;
  tools?: string[];
}

export default function AIAssistantPage() {
  const [sessionId] = useState(() => `gc_session_${Date.now()}`);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'GreenCampus Intelligence Core online. Ask me to audit building energy loads, explain recent emission spikes, simulate decarbonization savings, or query live campus MySQL telemetry.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [messageMeta, setMessageMeta] = useState<Record<string, MessageMeta>>({
    welcome: { provider: 'Gemini Grounded Core', tools: [] },
  });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [campusData, setCampusData] = useState<CampusSummary | null>(null);
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);

  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([
      api.getSuggestions().catch(() => ({ suggestions: [] })),
      api.getCampusSummary().catch(() => null),
      api.getAiStatus().catch(() => null),
      api.getRecommendations().catch(() => []),
    ]).then(([suggRes, summaryRes, statusRes, recRes]) => {
      const list = Array.isArray(suggRes) ? suggRes : suggRes?.suggestions || [];
      setSuggestions(
        list.length > 0
          ? list
          : [
              'Which campus building has the highest electricity intensity right now?',
              'Summarize active carbon alerts and top mitigation priorities.',
              'Compare solar rooftop ROI against fleet electrification.',
            ]
      );
      if (summaryRes && 'latest' in summaryRes && summaryRes.latest) {
        setCampusData(summaryRes.latest);
      } else if (summaryRes && 'total_emissions_kg_co2' in summaryRes) {
        setCampusData(summaryRes as unknown as CampusSummary);
      }
      if (statusRes) setAiStatus(statusRes);
      if (Array.isArray(recRes)) setRecommendations(recRes.slice(0, 4));
    });
  }, []);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!promptText) setInput('');
    setIsLoading(true);

    try {
      const res = await api.chat(text, sessionId);
      const assistantId = `a_${Date.now()}`;
      const replyContent =
        res?.response || res?.reply || res?.message || 'Analysis completed with live campus data.';
      const toolsExecuted: string[] = Array.isArray(res?.tool_calls_executed)
        ? res.tool_calls_executed
        : [];

      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: 'assistant',
          content: replyContent,
          timestamp: new Date().toISOString(),
        },
      ]);
      setMessageMeta((prev) => ({
        ...prev,
        [assistantId]: {
          provider: res?.provider || aiStatus?.model || 'Gemini AI',
          tools: toolsExecuted,
        },
      }));
    } catch (err: any) {
      const errId = `err_${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: errId,
          role: 'assistant',
          content: `Connection note: ${err?.message || 'Unable to complete Gemini inference right now.'}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 text-slate-100">
      {/* ── AI INTELLIGENCE HEADER ───────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6 pb-5 border-b border-teal-500/15">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-400/25 text-teal-300 text-xs font-mono mb-2">
            <Cpu className="w-3.5 h-3.5" />
            AI INTELLIGENCE WORKSPACE
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white font-space">
            GreenCampus Decarbonization Advisor
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Tool-grounded conversational intelligence linked directly to MySQL campus telemetry and emission factors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-[#0a1628] border border-teal-500/20 flex items-center gap-2 text-xs font-mono">
            <span
              className={`w-2 h-2 rounded-full ${
                aiStatus?.connected ? 'bg-teal-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            <span className="text-slate-300">{aiStatus?.model || 'gemini-flash-lite-latest'}</span>
            {aiStatus?.latency_ms ? (
              <span className="text-teal-400">· {aiStatus.latency_ms}ms</span>
            ) : null}
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-[#0a1628] border border-teal-500/20 flex items-center gap-2 text-xs font-mono text-teal-300">
            <Database className="w-3.5 h-3.5" />
            <span>{aiStatus?.approved_tools?.length || 0} Grounding Tools</span>
          </div>
        </div>
      </div>

      {/* ── MAIN WORKSPACE: CONVERSATIONAL STUDIO + CONTEXT DRAWER ───── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Conversational Thread (8 cols) */}
        <div className="lg:col-span-8 bg-[#081326] border border-teal-500/20 rounded-3xl flex flex-col h-[700px] shadow-2xl overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const meta = messageMeta[msg.id];
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center shrink-0 mt-1">
                      <Bot className="w-4 h-4 text-teal-300" />
                    </div>
                  )}

                  <div
                    className={`max-w-[84%] rounded-2xl px-4 py-3.5 ${
                      isUser
                        ? 'bg-teal-400 text-[#050e1c] font-medium shadow-md'
                        : 'bg-[#0e1f3a] border border-teal-500/15 text-slate-100'
                    }`}
                  >
                    <div className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</div>

                    {!isUser && meta && (
                      <div className="mt-3 pt-2.5 border-t border-teal-500/15 flex flex-wrap items-center gap-2 text-[11px] font-mono">
                        <span className="text-teal-300/90 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          {meta.provider || 'Gemini Core'}
                        </span>
                        {meta.tools && meta.tools.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            {meta.tools.map((toolName, i) => (
                              <span
                                key={`${toolName}-${i}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-950/80 border border-teal-400/25 text-teal-300"
                              >
                                <Wrench className="w-2.5 h-2.5" />
                                {toolName}()
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 mt-1">
                      <User className="w-4 h-4 text-slate-200" />
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-3.5 justify-start">
                <div className="w-8 h-8 rounded-xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center shrink-0">
                  <Loader2 className="w-4 h-4 text-teal-300 animate-spin" />
                </div>
                <div className="px-4 py-3 rounded-2xl bg-[#0e1f3a] border border-teal-500/20 text-xs font-mono text-teal-300">
                  Querying campus MySQL telemetry & running Gemini synthesis...
                </div>
              </div>
            )}
            <div ref={threadEndRef} />
          </div>

          {/* Starter Prompt Bar + Sticky Input */}
          <div className="border-t border-teal-500/15 bg-[#061020] p-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {suggestions.slice(0, 3).map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(prompt)}
                  disabled={isLoading}
                  className="text-left text-xs px-3 py-1.5 rounded-full bg-[#0d1d36] hover:bg-teal-500/15 border border-teal-500/20 text-teal-200 transition-colors truncate max-w-full"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask GreenCampus AI about buildings, emission anomalies, targets, or scenarios..."
                className="flex-1 px-4 py-3 rounded-xl bg-[#0b182e] border border-teal-500/25 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-teal-400"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-400 hover:bg-teal-300 disabled:opacity-40 text-[#050e1c] font-bold text-sm transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </form>
          </div>
        </div>

        {/* Right Context Drawer (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* 3D AI Core Orb */}
          <div className="bg-[#081326] border border-teal-500/20 rounded-3xl p-4 shadow-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Neural Telemetry Core
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                {isLoading ? 'Processing...' : 'Standby'}
              </span>
            </div>
            <div className="h-[220px] w-full rounded-2xl overflow-hidden bg-[#040a15] border border-teal-500/15">
              <CanvasContainer camera={{ position: [0, 0, 4.6], fov: 45 }}>
                <AIOrb3D isProcessing={isLoading} interactive />
              </CanvasContainer>
            </div>
          </div>

          {/* Grounded Campus Context Card */}
          <div className="bg-[#081326] border border-teal-500/20 rounded-3xl p-5 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-teal-300">
              Live Grounding Context
            </h2>
            {campusData ? (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#0e1f3a] border border-teal-500/10">
                  <span className="text-slate-400 block">Campus Output</span>
                  <span className="text-base font-bold font-mono text-white mt-0.5 block">
                    {Math.round(campusData.total_emissions_kg_co2).toLocaleString()} kg
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#0e1f3a] border border-teal-500/10">
                  <span className="text-slate-400 block">Grid Load</span>
                  <span className="text-base font-bold font-mono text-teal-300 mt-0.5 block">
                    {Math.round(campusData.total_electricity_kwh).toLocaleString()} kWh
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#0e1f3a] border border-teal-500/10">
                  <span className="text-slate-400 block">Renewables</span>
                  <span className="text-base font-bold font-mono text-white mt-0.5 block">
                    {campusData.renewable_percentage}%
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#0e1f3a] border border-teal-500/10">
                  <span className="text-slate-400 block">Green Score</span>
                  <span className="text-base font-bold font-mono text-teal-300 mt-0.5 block">
                    {campusData.campus_sustainability_score}/100
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Syncing live MySQL campus summary...</p>
            )}
          </div>

          {/* Top Priority Recommendations */}
          <div className="bg-[#081326] border border-teal-500/20 rounded-3xl p-5 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5" />
              Active AI Directives
            </h2>
            <div className="space-y-2.5">
              {recommendations.length > 0 ? (
                recommendations.map((rec) => (
                  <button
                    key={rec.id}
                    onClick={() =>
                      handleSend(`Explain implementation plan and ROI for: ${rec.title}`)
                    }
                    className="w-full text-left p-3 rounded-xl bg-[#0e1f3a] hover:bg-[#13294b] border border-teal-500/15 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white line-clamp-1">
                        {rec.title}
                      </span>
                      <span className="text-[10px] font-mono text-teal-300 shrink-0">
                        {rec.estimated_savings_percent ? `-${rec.estimated_savings_percent}%` : rec.priority}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                      {rec.description}
                    </p>
                  </button>
                ))
              ) : (
                <p className="text-xs text-slate-400">No recommendations logged yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
