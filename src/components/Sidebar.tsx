/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Plus, Search, FolderClosed, Trash2, Edit2, Check, X,
  Brain, BarChart3, ShieldAlert, BadgeInfo, Keyboard, Download, Sparkles, AlertCircle
} from 'lucide-react';
import { Chat, User } from '../types';

interface SidebarProps {
  chats: Chat[];
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  onCreateChat: (title?: string) => void;
  onDeleteChat: (id: string) => void;
  onRenameChat: (id: string, newTitle: string) => void;
  activeModel: string;
  onModelChange: (model: string) => void;
  
  onToggleMemory: () => void;
  onToggleAnalytics: () => void;
  onToggleAuditLogs: () => void;
  onToggleKeyboard: () => void;
  onExportAll: () => void;
  
  user: User | null;
  geminiActive: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  chats,
  activeChatId,
  onSelectChat,
  onCreateChat,
  onDeleteChat,
  onRenameChat,
  activeModel,
  onModelChange,
  
  onToggleMemory,
  onToggleAnalytics,
  onToggleAuditLogs,
  onToggleKeyboard,
  onExportAll,
  
  user,
  geminiActive
}) => {
  const [search, setSearch] = useState('');
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const filteredChats = chats.filter(c => 
    c.title.toLowerCase().includes(search.toLowerCase()) ||
    (c.summary && c.summary.toLowerCase().includes(search.toLowerCase()))
  );

  const startRename = (chat: Chat, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(chat.id);
    setEditTitle(chat.title);
  };

  const cancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(null);
  };

  const saveRename = (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (editTitle.trim()) {
      onRenameChat(chatId, editTitle.trim());
    }
    setEditingChatId(null);
  };

  return (
    <div className="w-80 border-r border-zinc-800 flex flex-col h-full bg-[#0c0c0e] text-zinc-200 select-none">
      
      {/* SaaS Logo block */}
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/20">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white shadow-md border border-indigo-400">
            A
          </div>
          <div>
            <span className="font-bold text-zinc-100 text-sm tracking-tight flex items-center gap-1">
              Alchemyst <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-1.5 py-0.5 rounded border border-indigo-500/20 font-light">Copilot</span>
            </span>
            <p className="text-[9px] text-zinc-500 font-mono">STAFF AI ASSISTANT HUB</p>
          </div>
        </div>
      </div>

      {/* Model Slider/Controls */}
      <div className="p-3 border-b border-zinc-800 bg-[#0c0c0e] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-zinc-500 font-bold uppercase select-none flex items-center gap-1">
            Active Core LLM
          </span>
          <span className="text-[9px] text-indigo-400 font-mono flex items-center gap-0.5">
            {activeModel === 'gemini-3.5-flash' ? 'Speed Optimal' : 'Reasoning Max'}
          </span>
        </div>

        {/* Dynamic Model button elements */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-zinc-900 border border-zinc-800">
          <button
            type="button"
            onClick={() => onModelChange('gemini-3.5-flash')}
            className={`py-1 text-[10px] font-medium rounded transition cursor-pointer ${
              activeModel === 'gemini-3.5-flash' 
                ? 'bg-indigo-600 font-semibold text-white shadow shadow-indigo-900' 
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            Gemini Flash
          </button>
          <button
            type="button"
            onClick={() => onModelChange('gemini-3.1-pro-preview')}
            className={`py-1 text-[10px] font-medium rounded transition cursor-pointer ${
              activeModel === 'gemini-3.1-pro-preview' 
                ? 'bg-indigo-600 font-semibold text-white shadow shadow-indigo-900' 
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            Gemini Pro
          </button>
        </div>

        {/* Credentials telemetry */}
        <div className="flex items-center gap-1.5 p-1.5 rounded bg-zinc-950 border border-zinc-800 text-[9px]">
          {geminiActive ? (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-emerald-400 font-mono">Gemini Cloud Credentials Secured</span>
            </>
          ) : (
            <>
              <AlertCircle className="w-3 h-3 text-amber-500 shrink-0" />
              <span className="text-amber-500 font-mono leading-none">Simulation mode active (No API Key)</span>
            </>
          )}
        </div>
      </div>

      {/* Primary Actions */}
      <div className="p-3">
        <button
          type="button"
          onClick={() => onCreateChat()}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-medium text-xs transition duration-200 shadow-lg shadow-indigo-950 border border-indigo-400/20 h-9 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Start New Discussion
        </button>
      </div>

      {/* Searching threads */}
      <div className="px-3 pb-3 relative">
        <Search className="absolute left-5.5 top-2 w-3.5 h-3.5 text-zinc-500" />
        <input
          type="text"
          placeholder="Filter conversation histories..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-600 focus:bg-zinc-950 transition-all"
        />
      </div>

      {/* Conversations list thread stack */}
      <div className="flex-1 overflow-y-auto px-2 space-y-1">
        {filteredChats.length === 0 ? (
          <div className="p-6 text-center text-zinc-500 space-y-1">
            <FolderClosed className="w-8 h-8 mx-auto text-zinc-700 animate-pulse" />
            <p className="text-[10px]">No conversation files matching filter query.</p>
          </div>
        ) : (
          filteredChats.map(c => {
            const isActive = c.id === activeChatId;

            return (
              <div
                key={c.id}
                onClick={() => onSelectChat(c.id)}
                className={`group flex items-center justify-between p-2.5 rounded-lg text-xs transition-all relative cursor-pointer ${
                  isActive 
                    ? 'bg-zinc-800/50 border border-zinc-700/50 text-zinc-100 font-medium' 
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors border border-transparent'
                }`}
              >
                {/* Active strip marker */}
                {isActive && (
                  <div className="absolute left-0 top-2 bottom-2 w-0.5 rounded bg-indigo-500" />
                )}

                {/* Info titles */}
                <div className="flex-1 overflow-hidden pr-2">
                  {editingChatId === c.id ? (
                    <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="flex-1 min-w-0 bg-zinc-950 border border-indigo-600 rounded px-1.5 py-0.5 text-xs text-white focus:outline-none"
                        autoFocus
                      />
                      <button onClick={(e) => saveRename(c.id, e)} className="p-1 text-emerald-400 hover:text-emerald-300 animate-none">
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={cancelRename} className="p-1 text-rose-400 hover:text-rose-300 animate-none">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <h4 className="truncate">{c.title}</h4>
                      {c.summary && <p className="text-[9px] text-zinc-500 truncate mt-0.5">{c.summary}</p>}
                    </div>
                  )}
                </div>

                {/* Subactions (Rename/Trash) */}
                {editingChatId !== c.id && (
                  <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-all">
                    <button
                      type="button"
                      onClick={(e) => startRename(c, e)}
                      className="p-1 hover:text-zinc-200 hover:bg-zinc-800 rounded transition cursor-pointer"
                      title="Rename conversation thread"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onDeleteChat(c.id); }}
                      className="p-1 hover:text-rose-400 hover:bg-rose-500/5 rounded transition cursor-pointer"
                      title="Wipe record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* System Toolboxes Panel Links */}
      <div className="p-3 border-t border-zinc-800 space-y-1.5 bg-[#0c0c0e]">
        
        {/* Hotkeys link */}
        <button
          type="button"
          onClick={onToggleKeyboard}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg text-xs transition cursor-pointer"
        >
          <Keyboard className="w-4 h-4 text-emerald-400" />
          <span className="font-medium text-left">Hotkeys Reference</span>
          <kbd className="ml-auto px-1 border border-zinc-800 rounded text-[9px] bg-zinc-950 text-zinc-500">Ctrl+/</kbd>
        </button>

        {/* Memory Vault link */}
        <button
          type="button"
          onClick={onToggleMemory}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg text-xs transition cursor-pointer"
        >
          <Brain className="w-4 h-4 text-indigo-400" />
          <span className="font-medium">User Memory Vault</span>
          <div className="ml-auto w-2 h-2 rounded-full bg-emerald-500" />
        </button>

        {/* Telemetry link */}
        <button
          type="button"
          onClick={onToggleAnalytics}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg text-xs transition cursor-pointer"
        >
          <BarChart3 className="w-4 h-4 text-pink-400" />
          <span className="font-medium">AI Usage Analytics</span>
        </button>

        {/* Audit link */}
        <button
          type="button"
          onClick={onToggleAuditLogs}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg text-xs transition cursor-pointer"
        >
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <span className="font-medium">Audit Trails Module</span>
        </button>

        {/* Export JSON database */}
        <button
          type="button"
          onClick={onExportAll}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg text-xs transition border-t border-zinc-800 pt-3 cursor-pointer"
        >
          <Download className="w-4 h-4 text-indigo-400" />
          <span className="font-medium text-left">Backup DB Export</span>
          <span className="ml-auto text-[9px] font-mono text-zinc-500">JSON</span>
        </button>
      </div>

      {/* User Session profile block */}
      <div className="p-3 border-t border-zinc-800 bg-[#0a0a0c] flex items-center gap-2.5 col-span-1">
        <img
          src={user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop'}
          alt="Avatar"
          className="w-8 h-8 rounded-full border border-zinc-800 bg-zinc-900 object-cover"
        />
        <div className="flex-1 overflow-hidden">
          <h5 className="font-medium text-xs truncate text-white leading-tight">{user?.name || 'Jayraj Sanas'}</h5>
          <p className="text-[10px] text-zinc-500 font-mono truncate leading-none mt-1">jayrajsanas175@gmail.com</p>
        </div>
        <div className="shrink-0 flex items-center justify-center p-1" title="User is primary admin">
          <span className="text-[9px] font-bold text-indigo-400 border border-zinc-800 rounded bg-zinc-900 px-1 font-mono uppercase">
            Admin
          </span>
        </div>
      </div>

    </div>
  );
};
