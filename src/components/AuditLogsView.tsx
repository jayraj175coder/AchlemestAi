/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Terminal, Shield, RefreshCw, Search, ShieldCheck, AlertTriangle, AlertCircle } from 'lucide-react';
import { AuditLog } from '../types';

interface AuditLogsViewProps {
  onClose: () => void;
}

export const AuditLogsView: React.FC<AuditLogsViewProps> = ({ onClose }) => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/audit-logs');
      const data = await res.json();
      setLogs(data);
    } catch (e) {
      console.error('Failed to load audit trail:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const filteredLogs = logs.filter(log => {
    const matchesSearch = log.action.toLowerCase().includes(search.toLowerCase()) || 
      log.details.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = statusFilter === 'all' || log.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="flex flex-col h-full bg-[#0c0c0e] border-l border-zinc-800 text-zinc-100 font-sans w-full max-w-lg md:max-w-xl">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/60">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-indigo-400" />
          <div>
            <h3 className="font-semibold text-white text-sm">Security Audit Trails</h3>
            <p className="text-[10px] text-zinc-400 font-mono">Enterprise immutable transaction loggers</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition cursor-pointer disabled:opacity-50"
            title="Reload logs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs font-medium rounded bg-indigo-600 hover:bg-indigo-500 text-white transition font-sans cursor-pointer"
          >
            Dismiss Console
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="p-3 bg-zinc-900/40 border-b border-zinc-800/50 space-y-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-zinc-400" />
          <input
            type="text"
            placeholder="Search action logs (e.g. MEM_EXTRACTED)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[10px]">
          <span className="text-zinc-500 shrink-0 select-none">Filter priority:</span>
          {['all', 'success', 'info', 'warn', 'error'].map(lvl => (
            <button
              key={lvl}
              type="button"
              onClick={() => setStatusFilter(lvl)}
              className={`px-2 py-0.5 rounded capitalize shrink-0 ${
                statusFilter === lvl 
                  ? 'bg-indigo-600/45 border border-indigo-400/50 text-white' 
                  : 'bg-zinc-950 border border-transparent text-zinc-400 hover:text-white hover:bg-zinc-900'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Terminal Display */}
      <div className="flex-1 overflow-y-auto p-4 bg-zinc-950 font-mono text-[11px] leading-relaxed space-y-3">
        <div className="text-zinc-500 border-b border-zinc-800 pb-2">
          [SYSTEM CORE INITIALIZATION OK] BOUNDS MONITORED PORT 3000
        </div>

        {filteredLogs.length === 0 ? (
          <div className="text-center py-10 text-zinc-500">
            ~ No matching audit transactions found.
          </div>
        ) : (
          filteredLogs.map(log => {
            const dateStr = new Date(log.createdAt).toLocaleTimeString();
            
            return (
              <div key={log.id} className="flex gap-2.5 text-zinc-300 select-all hover:bg-zinc-900/50 p-1 rounded transition">
                <span className="text-zinc-500 shrink-0">[{dateStr}]</span>
                <span className="shrink-0 font-semibold uppercase">
                  {log.status === 'success' && <span className="text-emerald-400">● OK</span>}
                  {log.status === 'info' && <span className="text-indigo-400">● SYS</span>}
                  {log.status === 'warn' && <span className="text-amber-400">▲ WRN</span>}
                  {log.status === 'error' && <span className="text-rose-400">✖ ERR</span>}
                </span>
                <div>
                  <span className="text-indigo-300 font-semibold">{log.action}</span>
                  <p className="text-zinc-400 mt-0.5 whitespace-pre-wrap">{log.details}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer statistics */}
      <div className="p-3 border-t border-zinc-800 bg-zinc-900/60 font-mono text-[10px] text-zinc-400 flex justify-between items-center">
        <div className="flex items-center gap-1.5">
          <Terminal className="w-3.5 h-3.5 text-indigo-400" />
          <span>Active Log Buffer: {filteredLogs.length} / {logs.length} entries</span>
        </div>
        <span>IP Host: 127.0.0.1</span>
      </div>
    </div>
  );
};
