/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Eye, Trash2, Brain, Key, Plus, Sparkles, Filter, X } from 'lucide-react';
import { Memory } from '../types';

interface MemoryTimelineProps {
  onClose: () => void;
}

export const MemoryTimeline: React.FC<MemoryTimelineProps> = ({ onClose }) => {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(false);
  const [newFact, setNewFact] = useState('');
  const [category, setCategory] = useState<'preference' | 'project' | 'general' | 'technical'>('general');
  const [filter, setFilter] = useState<string>('all');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchMemories = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/memories');
      const data = await res.json();
      setMemories(data);
    } catch (e) {
      console.error('Failed to resolve context:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMemories();
  }, []);

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFact.trim()) return;
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/memories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newFact.trim(), category })
      });

      if (!res.ok) throw new Error('Failed to insert memory block');
      
      setNewFact('');
      setSuccessMsg('Fact added directly to persistent AI context!');
      setTimeout(() => setSuccessMsg(''), 3000);
      fetchMemories();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error inserting memory');
    }
  };

  const handleDeleteMemory = async (id: string) => {
    try {
      const res = await fetch(`/api/memories/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setSuccessMsg('Memory node successfully cleared.');
        setTimeout(() => setSuccessMsg(''), 2000);
        fetchMemories();
      }
    } catch (e) {
      console.error('Could not delete memory:', e);
    }
  };

  const filteredMemories = memories.filter(m => {
    if (filter === 'all') return true;
    return m.category === filter;
  });

  const getCategoryTheme = (cat: string) => {
    switch (cat) {
      case 'technical': 
        return { bg: 'bg-emerald-950/40 border-emerald-500/20 text-emerald-300', dot: 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.7)]' };
      case 'preference': 
        return { bg: 'bg-indigo-950/40 border-indigo-500/20 text-indigo-300', dot: 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.7)]' };
      case 'project': 
        return { bg: 'bg-purple-950/40 border-purple-500/20 text-purple-300', dot: 'bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.7)]' };
      default: 
        return { bg: 'bg-zinc-900 border-zinc-700 text-zinc-300', dot: 'bg-zinc-400' };
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0c0c0e] border-l border-zinc-800 text-zinc-100 font-sans w-full max-w-lg md:max-w-xl">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/60">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="font-semibold text-white text-sm">Persistent Memory Vault</h3>
            <p className="text-[10px] text-zinc-400">Knowledge context auto-extracted during conversations</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 text-xs font-medium rounded bg-indigo-600 hover:bg-indigo-500 text-white transition cursor-pointer"
        >
          Close Vault
        </button>
      </div>

      {/* Manual Memory Injection */}
      <div className="p-4 bg-zinc-900/40 border-b border-zinc-800/50">
        <form onSubmit={handleAddMemory} className="space-y-3">
          <h4 className="text-[11px] font-semibold text-indigo-400 uppercase tracking-wider flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Inject Custom Profile Context
          </h4>
          
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. Prefers PostgreSQL over SQLite for enterprise builds..."
              value={newFact}
              onChange={(e) => setNewFact(e.target.value)}
              className="flex-1 px-3 py-1.5 text-xs rounded bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500 transition placeholder-zinc-500"
            />
            <select
              value={category}
              onChange={(e: any) => setCategory(e.target.value)}
              className="px-2 py-1.5 text-xs rounded bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="general">General</option>
              <option value="technical">Technical</option>
              <option value="preference">Preference</option>
              <option value="project">Project</option>
            </select>
            <button
              type="submit"
              disabled={!newFact.trim()}
              className="px-3.5 py-1.5 text-xs font-medium rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white transition shrink-0 cursor-pointer"
            >
              Inject Fact
            </button>
          </div>

          {errorMsg && <p className="text-[10px] text-rose-400 font-medium">{errorMsg}</p>}
          {successMsg && <p className="text-[10px] text-emerald-400 font-medium">{successMsg}</p>}
        </form>
      </div>

      {/* Categories Filtering tabs */}
      <div className="p-3 bg-zinc-900/20 border-b border-zinc-800/50 flex items-center justify-between">
        <div className="flex items-center gap-1 overflow-x-auto text-[10px]">
          <span className="text-zinc-400 text-[9px] mr-1 flex items-center gap-0.5 shrink-0"><Filter className="w-3 h-3" /> Filter:</span>
          {['all', 'technical', 'preference', 'project', 'general'].map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-2 py-0.5 rounded capitalize shrink-0 ${
                filter === cat 
                  ? 'bg-emerald-600/40 border border-emerald-400/50 text-white' 
                  : 'bg-zinc-950 border border-transparent text-zinc-400 hover:text-white hover:bg-zinc-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <span className="text-[9px] text-zinc-500 font-mono shrink-0">Memory Items: {filteredMemories.length}</span>
      </div>

      {/* Memory Timeline Timeline Feed */}
      <div className="flex-1 overflow-y-auto p-5 relative">
        {filteredMemories.length === 0 ? (
          <div className="text-center py-20 text-zinc-500 space-y-2">
            <Brain className="w-8 h-8 mx-auto text-zinc-600" />
            <p className="text-xs">No saved timeline memory found in this filter.</p>
            <p className="text-[10px] text-zinc-600">Interact with Gemini by spelling out preferences, or click "Inject Fact".</p>
          </div>
        ) : (
          <div className="relative border-l border-zinc-800 pl-5 ml-2 space-y-6">
            {filteredMemories.map(mem => {
              const theme = getCategoryTheme(mem.category);
              const formattedDate = new Date(mem.createdAt).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
              });

              return (
                <div key={mem.id} className="relative group">
                  {/* Bullet Node */}
                  <div className={`absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full ${theme.dot}`} />
                  
                  {/* Timeline Info Card */}
                  <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800 hover:border-zinc-700 transition">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono uppercase tracking-wide border ${theme.bg}`}>
                          {mem.category}
                        </span>
                        {mem.isAIGenerated ? (
                          <span className="text-[8px] text-indigo-400 flex items-center gap-0.5 font-sans">
                            <Sparkles className="w-2.5 h-2.5" /> AI Extracted
                          </span>
                        ) : (
                          <span className="text-[8px] text-amber-400 flex items-center gap-0.5 font-sans border border-amber-500/20 rounded bg-amber-500/5 px-1">
                            User Logged
                          </span>
                        )}
                      </div>
                      
                      <button
                        type="button"
                        onClick={() => handleDeleteMemory(mem.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-zinc-500 hover:text-rose-400 hover:bg-white/5 rounded transition"
                        title="Erase context node"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-xs text-zinc-200 mt-1 font-medium select-all leading-normal">
                      {mem.content}
                    </p>

                    <div className="text-[9px] text-zinc-500 mt-2 font-mono flex items-center gap-1">
                      <Eye className="w-3 h-3 text-zinc-600" /> Loaded into system prompt ({formattedDate})
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer warning */}
      <div className="p-3 border-t border-zinc-800 bg-indigo-950/10 flex items-start gap-2">
        <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-[9px] text-zinc-400 leading-normal">
          <strong>How memory affects completions:</strong> These blocks are auto-retrieved and integrated into Gemini's system instructions. To correct the model on any details, edit/delete their corresponding nodes.
        </p>
      </div>
    </div>
  );
};
