/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Sparkles, Cpu, Clock, Send, BarChart3, TrendingUp, RefreshCw, Layers } from 'lucide-react';
import { AnalyticsSummary } from '../types';

interface AnalyticsPanelProps {
  onClose: () => void;
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({ onClose }) => {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/analytics');
      const stats = await res.json();
      setData(stats);
    } catch (e) {
      console.error('Failed to resolve database analytics:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (!data) {
    return (
      <div className="flex flex-col h-full bg-[#0c0c0e] border-l border-zinc-800 text-zinc-100 font-sans w-full max-w-lg md:max-w-xl justify-center items-center">
        <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin" />
        <p className="text-xs text-zinc-400 mt-2 font-mono">Compiling stats repositories...</p>
      </div>
    );
  }

  // Calculate coordinates for a 100x100 SVG chart representation
  const maxTokenVal = Math.max(...data.tokensByDay.map(d => d.prompt + d.completion, 1000));
  const maxLatencyVal = Math.max(...data.responseTimes.map(r => r.ms, 2000));

  return (
    <div className="flex flex-col h-full bg-[#0c0c0e] border-l border-zinc-800 text-zinc-100 font-sans w-full max-w-lg md:max-w-xl">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/60">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-indigo-400" />
          <div>
            <h3 className="font-semibold text-white text-sm">AI Usage & Telemetry</h3>
            <p className="text-[10px] text-zinc-400 font-mono">Live token streams & latency counters</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchAnalytics}
            disabled={loading}
            className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs font-medium rounded bg-indigo-600 hover:bg-indigo-500 text-white transition"
          >
            Close Dashboard
          </button>
        </div>
      </div>

      {/* Analytics Content View */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        
        {/* KPI Grid */}
        <div className="grid grid-cols-2 gap-3">
          
          {/* Chats count */}
          <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/60 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-zinc-400 font-medium uppercase font-sans">Chat Records</span>
              <Cpu className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-mono text-white select-all">{data.totalChats}</h2>
              <p className="text-[9px] text-green-400 flex items-center gap-0.5 mt-0.5">
                <TrendingUp className="w-3 h-3" /> Active session profiles
              </p>
            </div>
          </div>

          {/* Tokens sum */}
          <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/60 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-zinc-400 font-medium uppercase font-sans">Token Exhaustion</span>
              <Sparkles className="w-4 h-4 text-pink-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-mono text-white select-all">
                {data.totalTokens >= 1000 ? `${(data.totalTokens / 1000).toFixed(1)}k` : data.totalTokens}
              </h2>
              <p className="text-[9px] text-zinc-400 mt-0.5">Estimated from prompts</p>
            </div>
          </div>

          {/* Average response time */}
          <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/60 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-zinc-400 font-medium uppercase font-sans">Avg Engine Latency</span>
              <Clock className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-mono text-white select-all">{(data.avgResponseTimeMs / 1000).toFixed(2)}s</h2>
              <p className="text-[9px] text-emerald-400 mt-0.5">{data.avgResponseTimeMs} milliseconds response</p>
            </div>
          </div>

          {/* Message counts */}
          <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/60 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-zinc-400 font-medium uppercase font-sans">Total Exchange turns</span>
              <Send className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-mono text-white select-all">{data.totalMessages}</h2>
              <p className="text-[9px] text-zinc-400 mt-0.5">Prompt + response nodes</p>
            </div>
          </div>
        </div>

        {/* Dynamic Area SVG Chart: Tokens Exhaustion over 5 Days */}
        <div className="p-4 rounded-lg bg-zinc-950/70 border border-zinc-800/60 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-xs font-semibold text-white">Daily Token Transactions</h4>
              <p className="text-[9px] text-zinc-400 font-sans">Summarizing input vs completion weightings</p>
            </div>
            {/* Legend */}
            <div className="flex items-center gap-3 text-[9px] font-mono font-sans">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 bg-indigo-500 rounded-sm" />
                <span className="text-indigo-300">Prompt</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 bg-pink-500 rounded-sm" />
                <span className="text-pink-300">Completion</span>
              </div>
            </div>
          </div>

          {/* SVG Line / Bar Composite */}
          <div className="relative h-44 w-full bg-zinc-900/30 rounded border border-zinc-800/80 p-2 py-4 flex flex-col justify-end">
            {data.tokensByDay.length === 0 ? (
              <span className="text-zinc-500 text-xs font-mono text-center w-full block py-10">
                ~ Buffering statistics records...
              </span>
            ) : (
                <div className="h-full w-full flex items-end justify-between relative pl-8 pb-4">
                {/* SVG Y-axis indicators */}
                <div className="absolute left-0 bottom-4 top-0 flex flex-col justify-between text-[8px] font-mono text-zinc-500 text-right pr-2 select-none">
                  <span>{maxTokenVal}</span>
                  <span>{Math.round(maxTokenVal / 2)}</span>
                  <span>0</span>
                </div>

                {/* Bars Chart container */}
                {data.tokensByDay.map((day, idx) => {
                  const promptHeightPercent = (day.prompt / maxTokenVal) * 80;
                  const completionHeightPercent = (day.completion / maxTokenVal) * 80;

                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center group relative h-full justify-end">
                      
                      {/* Bar columns */}
                      <div className="w-6 flex items-end gap-0.5">
                        <div 
                          className="w-2.5 rounded-t bg-indigo-500/80 group-hover:bg-indigo-400 transition-all" 
                          style={{ height: `${Math.max(4, promptHeightPercent)}%` }} 
                        />
                        <div 
                          className="w-2.5 rounded-t bg-pink-500/80 group-hover:bg-pink-400 transition-all" 
                          style={{ height: `${Math.max(4, completionHeightPercent)}%` }} 
                        />
                      </div>

                      {/* Tooltip on hover */}
                      <div className="opacity-0 group-hover:opacity-100 absolute bottom-12 z-10 transition-all bg-zinc-950 border border-zinc-700 p-2 rounded text-[9px] font-mono text-slate-100 flex flex-col shadow-xl pointer-events-none min-w-[110px]">
                        <span className="text-zinc-400">{day.date}</span>
                        <span className="text-indigo-400 font-sans">Prompt: {day.prompt}</span>
                        <span className="text-pink-400 font-sans">Response: {day.completion}</span>
                        <span className="font-semibold text-white font-sans">Total: {day.prompt + day.completion}</span>
                      </div>

                      {/* X-axis date labels */}
                      <span className="absolute bottom-[-16px] text-[8px] font-mono text-zinc-500 transform scale-90">
                        {day.date.substring(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* SVG Latency Bar Indicator */}
        <div className="p-4 rounded-lg bg-zinc-950/70 border border-zinc-800/60 shadow-sm">
          <div>
            <h4 className="text-xs font-semibold text-white">Endpoint Performance Trails (Recent Threads)</h4>
            <p className="text-[9px] text-zinc-400 font-sans mb-3">Average response loop timings inside server router</p>
          </div>

          <div className="space-y-2">
            {data.responseTimes.map((r, idx) => {
              const fillPercent = (r.ms / maxLatencyVal) * 100;
              
              return (
                <div key={idx} className="space-y-1 font-sans">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-zinc-300 truncate w-32">{r.label}</span>
                    <span className="text-zinc-400">{r.ms}ms</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-zinc-900 border border-zinc-800/40 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 to-indigo-400 rounded-full shadow" 
                      style={{ width: `${Math.max(5, fillPercent)}%` }} 
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Model Distribution visual panel */}
        <div className="p-4 rounded-lg bg-zinc-950/70 border border-zinc-800/60 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            <h4 className="text-xs font-semibold text-white">Model Routing Matrix</h4>
          </div>
          <div className="space-y-2">
            {data.modelDistribution.map((el, i) => (
              <div key={i} className="flex items-center justify-between p-2 rounded bg-zinc-900/40 border border-zinc-800/40 font-sans">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded bg-indigo-400" />
                  <span className="text-xs font-mono text-zinc-300">{el.name}</span>
                </div>
                <span className="text-xs font-mono font-bold text-white px-2 py-0.5 rounded bg-zinc-950">
                  {el.count} {el.count === 1 ? 'thread' : 'threads'}
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Footer warning */}
      <div className="p-3 border-t border-zinc-800 bg-indigo-950/10 font-mono text-[9px] text-zinc-500 text-center select-none">
        DEPLOYMENT STATUS: STABLE WORKLOAD
      </div>
    </div>
  );
};
