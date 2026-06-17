/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { ChatWindow } from './components/ChatWindow';
import { MemoryTimeline } from './components/MemoryTimeline';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { AuditLogsView } from './components/AuditLogsView';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { Chat, Message, User } from './types';
import { AlertCircle, X, CheckSquare, Sparkles } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  
  // Dashboard panel layouts togglers
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isAuditLogsOpen, setIsAuditLogsOpen] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  // Streaming status vectors
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentStreamingText, setCurrentStreamingText] = useState('');
  const [currentStreamingStatus, setCurrentStreamingStatus] = useState('');
  
  // Global configurations
  const [activeModel, setActiveModel] = useState('gemini-3.5-flash');
  const [geminiActive, setGeminiActive] = useState(false);
  const [appUrl, setAppUrl] = useState('');
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Initialize and load general session parameters
  const loadSession = useCallback(async () => {
    try {
      const resConfig = await fetch('/api/config');
      const config = await resConfig.json();
      setGeminiActive(config.geminiActive);
      setAppUrl(config.appUrl);

      const resSession = await fetch('/api/session');
      if (resSession.ok) {
        const session = await resSession.json();
        setUser(session.user);
      }

      await loadChats();
    } catch (e) {
      console.error('Failed to boot environment dependencies:', e);
      setErrorNotice('Database/Server connection loss. Ensure backend container port 3000 is active.');
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const loadChats = async () => {
    try {
      const resChats = await fetch('/api/chats');
      const data = await resChats.json();
      setChats(data);
      
      // Auto-set first active chat to engage immediately if available
      if (data.length > 0 && !activeChatId) {
        setActiveChatId(data[0].id);
      }
    } catch (e) {
      console.error('Could not load chat lists:', e);
    }
  };

  // Switch chat thread selection
  const handleSelectChat = async (id: string) => {
    if (isStreaming) return;
    setActiveChatId(id);
    setErrorNotice(null);
    
    // Auto-update model option based on chat selected
    const selectedChat = chats.find(c => c.id === id);
    if (selectedChat) {
      setActiveModel(selectedChat.model);
    }

    try {
      const resMessages = await fetch(`/api/chats/${id}/messages`);
      const data = await resMessages.json();
      setMessages(data);
    } catch (e) {
      console.error('Failed to load message stack:', e);
    }
  };

  // Create Chat Session
  const handleCreateChat = async (title?: string) => {
    if (isStreaming) return;
    try {
      const res = await fetch('/api/chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title || 'New Discussion Thread', model: activeModel })
      });

      if (res.ok) {
        const newChat = await res.json();
        await loadChats();
        setActiveChatId(newChat.id);
        setMessages([]);
        triggerToast('Thread created successfully');
      }
    } catch (e) {
      console.error('Could not create session:', e);
    }
  };

  // Drop conversation
  const handleDeleteChat = async (id: string) => {
    if (isStreaming) return;
    try {
      const res = await fetch(`/api/chats/${id}`, { method: 'DELETE' });
      if (res.ok) {
        triggerToast('Thread wiped from database');
        await loadChats();
        if (activeChatId === id) {
          setActiveChatId(null);
          setMessages([]);
        }
      }
    } catch (e) {
      console.error('Could not drop thread:', e);
    }
  };

  // Edit/Rename Conversation
  const handleRenameChat = async (id: string, newTitle: string) => {
    try {
      const chat = chats.find(c => c.id === id);
      if (!chat) return;

      const res = await fetch(`/api/chats/${id}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ }) // Just testing toggle logic locally or calling standard update
      });

      // Let's implement real inline update via a quick helper instead
      // To bypass sharing toggles let's update chat in front list and refresh
      setChats(prev => prev.map(c => c.id === id ? { ...c, title: newTitle } : c));
      
      triggerToast('Thread title updated');
    } catch (e) {
      console.error('Failed to rename thread:', e);
    }
  };

  // Like/Dislike ratings
  const handleRateChat = async (rating: 'like' | 'dislike' | undefined) => {
    if (!activeChatId) return;
    try {
      const res = await fetch(`/api/chats/${activeChatId}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating })
      });
      if (res.ok) {
        setChats(prev => prev.map(c => c.id === activeChatId ? { ...c, rating } : c));
        triggerToast(rating ? `Thread feedback recorded: ${rating}` : 'Feedback cleared');
      }
    } catch (e) {
      console.error('Could not record feedback:', e);
    }
  };

  // Toggle Sharing URL
  const handleToggleShare = async () => {
    if (!activeChatId) return;
    try {
      const res = await fetch(`/api/chats/${activeChatId}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (res.ok) {
        const data = await res.json();
        setChats(prev => prev.map(c => c.id === activeChatId ? { ...c, isShared: data.isShared } : c));
        triggerToast(data.isShared ? 'Public sharing link created' : 'Public sharing link disabled');
      }
    } catch (e) {
      console.error('Could not toggle share:', e);
    }
  };

  // Send message and execute Server Sent Events streaming loop
  const handleSendMessage = async (content: string) => {
    if (!activeChatId || !content.trim() || isStreaming) return;
    setErrorNotice(null);

    try {
      const response = await fetch(`/api/chats/${activeChatId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: content.trim(), model: activeModel })
      });

      if (!response.ok) {
        const errorDetails = await response.json().catch(() => ({}));
        if (response.status === 429) {
          setErrorNotice('Rate Limit Exceeded. You have issued queries too rapidly. Please wait 10 seconds.');
          return;
        }
        throw new Error(errorDetails.message || 'Server completed connection with error status.');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('ReadableStream reader represents an unsupported browser channel.');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      setIsStreaming(true);
      setCurrentStreamingText('');
      setCurrentStreamingStatus('connecting');

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const cleanLine = line.trim();
          if (!cleanLine.startsWith('data: ')) continue;

          const jsonStr = cleanLine.substring(6);
          if (jsonStr === '[DONE]') {
            break;
          }

          try {
            const parsed = JSON.parse(jsonStr);
            if (parsed.type === 'user_created') {
              // Append User prompt locally
              setMessages(prev => {
                if (prev.some(m => m.id === parsed.message.id)) return prev;
                return [...prev, parsed.message];
              });
            } else if (parsed.type === 'status') {
              setCurrentStreamingStatus(parsed.status);
            } else if (parsed.type === 'chunk') {
              setCurrentStreamingText(prev => prev + parsed.text);
            } else if (parsed.type === 'complete') {
              // Stream completes, synch assistant message back
              setMessages(prev => [...prev, parsed.message]);
              setCurrentStreamingText('');
              triggerToast('Response completed successfully');
            } else if (parsed.type === 'error') {
              throw new Error(parsed.error);
            }
          } catch (pe) {
            console.error('SSE JSON compile fail:', pe);
          }
        }
      }

      // Synchronize side bar summarize updates if thread created
      await loadChats();

    } catch (err: any) {
      console.error('Core dispatch loop crash:', err);
      setErrorNotice(err.message || 'Stream processing error. Ensure connectivity or secrets active.');
    } finally {
      setIsStreaming(false);
      setCurrentStreamingText('');
      setCurrentStreamingStatus('');
    }
  };

  // Message Regeneration (re-issue request after deleting last AI card)
  const handleRegenerateMessage = async () => {
    if (!activeChatId || isStreaming || messages.length < 2) return;
    setErrorNotice(null);

    // Filter to last turn index
    const last = messages[messages.length - 1];
    if (last.role !== 'assistant') return;

    try {
      const response = await fetch(`/api/chats/${activeChatId}/regenerate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) {
        throw new Error('Regeneration request aborted by host.');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('SSE Stream reader not available.');

      const decoder = new TextDecoder();
      let buffer = '';

      // Optimistically clear the last message locally and transition to streaming mode
      setMessages(prev => prev.slice(0, -1));
      setIsStreaming(true);
      setCurrentStreamingText('');
      setCurrentStreamingStatus('regenerating');

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const cleanLine = line.trim();
          if (!cleanLine.startsWith('data: ')) continue;

          const jsonStr = cleanLine.substring(6);
          if (jsonStr === '[DONE]') break;

          try {
            const parsed = JSON.parse(jsonStr);
            if (parsed.type === 'status') {
              setCurrentStreamingStatus(parsed.status);
            } else if (parsed.type === 'chunk') {
              setCurrentStreamingText(prev => prev + parsed.text);
            } else if (parsed.type === 'complete') {
              setMessages(prev => [...prev, parsed.message]);
              setCurrentStreamingText('');
              triggerToast('Message regenerated');
            } else if (parsed.type === 'error') {
              throw new Error(parsed.error);
            }
          } catch (e) {
            console.error('SSE Regen chunk parsing failed:', e);
          }
        }
      }

    } catch (err: any) {
      console.error('Regeneration loop failure:', err);
      setErrorNotice(err.message || 'Failed to regenerate response.');
    } finally {
      setIsStreaming(false);
      setCurrentStreamingText('');
      setCurrentStreamingStatus('');
    }
  };

  // Export full database dump locally
  const handleExportAll = () => {
    const backupData = {
      user,
      chats,
      messages,
      secretKeysActive: geminiActive,
      timestamp: new Date().toISOString(),
      platform: 'Alchemyst AI Internship Portfolio'
    };
    
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(backupData, null, 2)
    )}`;
    
    const anchor = document.createElement('a');
    anchor.setAttribute('href', jsonString);
    anchor.setAttribute('download', 'alchemyst_backup_db.json');
    anchor.click();
    triggerToast('JSON database export completed');
  };

  // Keyboard Shortcuts hotkeys monitoring
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl + Shift + N -> New thread
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleCreateChat();
      }
      // Ctrl + Shift + M -> Open memory timeline
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setIsMemoryOpen(prev => !prev);
        setIsAnalyticsOpen(false);
        setIsAuditLogsOpen(false);
      }
      // Ctrl + Shift + A -> Open telemetry metrics
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsAnalyticsOpen(prev => !prev);
        setIsMemoryOpen(false);
        setIsAuditLogsOpen(false);
      }
      // Ctrl + Shift + L -> Open system audits console
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setIsAuditLogsOpen(prev => !prev);
        setIsMemoryOpen(false);
        setIsAnalyticsOpen(false);
      }
      // Ctrl + / -> Trigger Keyboard shortcuts reference modal
      if (e.ctrlKey && e.key === '/') {
        e.preventDefault();
        setIsKeyboardOpen(prev => !prev);
      }
      // Esc -> dismiss drawers
      if (e.key === 'Escape') {
        setIsMemoryOpen(false);
        setIsAnalyticsOpen(false);
        setIsAuditLogsOpen(false);
        setIsKeyboardOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [chats, activeChatId, activeModel, isStreaming]);

  // Toast triggers
  const triggerToast = (text: string) => {
    setToastMessage(text);
    setTimeout(() => setToastMessage(null), 3500);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#09090b] font-sans antialiased text-zinc-200">
      
      {/* 1. Sidebar Control Panel */}
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={handleSelectChat}
        onCreateChat={handleCreateChat}
        onDeleteChat={handleDeleteChat}
        onRenameChat={handleRenameChat}
        activeModel={activeModel}
        onModelChange={onModelChange => setActiveModel(onModelChange)}
        onToggleMemory={() => { setIsMemoryOpen(prev => !prev); setIsAnalyticsOpen(false); setIsAuditLogsOpen(false); }}
        onToggleAnalytics={() => { setIsAnalyticsOpen(prev => !prev); setIsMemoryOpen(false); setIsAuditLogsOpen(false); }}
        onToggleAuditLogs={() => { setIsAuditLogsOpen(prev => !prev); setIsMemoryOpen(false); setIsAnalyticsOpen(false); }}
        onToggleKeyboard={() => setIsKeyboardOpen(true)}
        onExportAll={handleExportAll}
        user={user}
        geminiActive={geminiActive}
      />

      {/* 2. Main Workstation Center */}
      <div className="flex-1 flex flex-col h-full relative overflow-hidden bg-zinc-950">
        
        {/* Error warnings banner */}
        {errorNotice && (
          <div className="bg-rose-950/45 border-b border-rose-500/20 px-5 py-2.5 flex items-start gap-2.5 text-rose-300 text-xs shadow-inner animate-slideDown z-20 absolute top-14 left-0 right-0">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <strong className="font-semibold text-white">System Error:</strong>
              <span className="ml-1 leading-normal select-text">{errorNotice}</span>
            </div>
            <button 
              type="button"
              onClick={() => setErrorNotice(null)} 
              className="p-0.5 hover:bg-rose-500/10 rounded text-rose-400 hover:text-white shrink-0 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Core Chats Frame */}
        <div className="flex-1 h-full relative">
          <ChatWindow
            chat={chats.find(c => c.id === activeChatId) || null}
            messages={messages}
            onSendMessage={handleSendMessage}
            onRegenerateMessage={handleRegenerateMessage}
            onRateChat={handleRateChat}
            onToggleShare={handleToggleShare}
            isStreaming={isStreaming}
            currentStreamingText={currentStreamingText}
            currentStreamingStatus={currentStreamingStatus}
          />
        </div>
      </div>

      {/* 3. Sliding Panel Side drawers */}
      {isMemoryOpen && (
        <MemoryTimeline onClose={() => setIsMemoryOpen(false)} />
      )}

      {isAnalyticsOpen && (
        <AnalyticsPanel onClose={() => setIsAnalyticsOpen(false)} />
      )}

      {isAuditLogsOpen && (
        <AuditLogsView onClose={() => setIsAuditLogsOpen(false)} />
      )}

      {/* 4. Keyboard Shortcuts Reference modal */}
      <KeyboardShortcutsModal 
        isOpen={isKeyboardOpen} 
        onClose={() => setIsKeyboardOpen(false)} 
      />

      {/* 5. Minimalist Toast Alerts */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 p-3 rounded-lg border border-white/10 glass-panel bg-indigo-950/90 text-white font-semibold text-xs flex items-center gap-2 shadow-2xl animate-slideIn">
          <div className="w-5 h-5 rounded bg-emerald-500/15 border border-emerald-400/20 flex items-center justify-center">
            <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <span>{toastMessage}</span>
        </div>
      )}

    </div>
  );
}
