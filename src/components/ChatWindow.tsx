/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, Sparkles, Share2, Copy, Check, RotateCw, ThumbsUp, ThumbsDown, 
  Terminal, ShieldCheck, ArrowRight, HelpCircle, Loader2, Info
} from 'lucide-react';
import { Chat, Message } from '../types';

interface ChatWindowProps {
  chat: Chat | null;
  messages: Message[];
  onSendMessage: (content: string) => void;
  onRegenerateMessage: () => void;
  onRateChat: (rating: 'like' | 'dislike' | undefined) => void;
  onToggleShare: () => void;
  isStreaming: boolean;
  currentStreamingText: string;
  currentStreamingStatus: string;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  chat,
  messages,
  onSendMessage,
  onRegenerateMessage,
  onRateChat,
  onToggleShare,
  isStreaming,
  currentStreamingText,
  currentStreamingStatus,
}) => {
  const [inputText, setInputText] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, currentStreamingText]);

  // Adjust textarea height based on typing load
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(140, textareaRef.current.scrollHeight)}px`;
    }
  }, [inputText]);

  const handleSend = () => {
    if (!inputText.trim() || isStreaming) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const triggerPreset = (presetText: string) => {
    onSendMessage(presetText);
  };

  const copyToClipboard = (text: string, msgId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 1500);
  };

  const copyShareLink = () => {
    if (!chat) return;
    const shareUrl = `${window.location.origin}/shared.html?id=${chat.id}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  // Preset Chips definitions
  const presets = [
    'How does Alchemyst persistent memory caching operate?',
    'Draft a modular Repository helper in TypeScript.',
    'Explain how Server-Sent Events (SSE) pipe real-time completions.'
  ];

  /**
   * Safe RegExp-based custom Markdown renderer
   */
  const renderMarkdown = (text: string) => {
    if (!text) return null;

    // Split text into code blocks and prose blocks
    const chunks = text.split(/(```[\s\S]*?```)/g);

    return chunks.map((chunk, idx) => {
      // If it is a code block
      if (chunk.startsWith('```')) {
        const lines = chunk.split('\n');
        const firstLine = lines[0].replace('```', '').trim() || 'typescript';
        const code = lines.slice(1, -1).join('\n');
        const codeBlockId = `code_${idx}`;

        return (
          <div key={idx} className="my-3.5 rounded-lg border border-zinc-800 bg-zinc-950 overflow-hidden group/code w-full shadow shadow-black/40">
            {/* Terminal Header */}
            <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-900 border-b border-zinc-800 text-[10px]">
              <div className="flex items-center gap-1.5 text-zinc-400 font-mono">
                <Terminal className="w-3 h-3 text-indigo-400" />
                <span className="uppercase">{firstLine}</span>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard(code, codeBlockId)}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white/5 text-zinc-400 hover:text-white transition cursor-pointer"
              >
                {copiedMsgId === codeBlockId ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy Snippet</span>
                  </>
                )}
              </button>
            </div>
            
            {/* Syntax Highlighted Code Box (Simulated highlighting via styling class) */}
            <pre className="p-3.5 overflow-x-auto font-mono text-xs text-slate-300 leading-normal select-text">
              <code>{code}</code>
            </pre>
          </div>
        );
      }

      // If it is a prose block, map individual lines to paragraph blocks or bullet arrays
      const lines = chunk.split('\n');
      
      return lines.map((line, lineIdx) => {
        const cleanLine = line.trim();
        if (cleanLine === '') return <div key={lineIdx} className="h-2" />;

        // Headers
        if (cleanLine.startsWith('### ')) {
          return (
            <h4 key={lineIdx} className="text-sm font-semibold text-white mt-4 mb-2 first:mt-1 font-sans flex items-center gap-1.5 scroll-mt-20">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              {cleanLine.replace('### ', '')}
            </h4>
          );
        }
        if (cleanLine.startsWith('## ') || cleanLine.startsWith('# ')) {
          const headerText = cleanLine.replace(/^#+\s+/, '');
          return (
            <h3 key={lineIdx} className="text-base font-bold text-white mt-5 mb-2.5 first:mt-1 border-b border-white/5 pb-1 font-sans">
              {headerText}
            </h3>
          );
        }

        // Bullet Lists
        if (cleanLine.startsWith('- ') || cleanLine.startsWith('* ')) {
          const itemText = cleanLine.replace(/^[-*]\s+/, '');
          
          // Regex match for bold segments inside lines
          const boldInLine = itemText.split(/(\*\*.*?\*\*)/g).map((seg, sIdx) => {
            if (seg.startsWith('**') && seg.endsWith('**')) {
              return <strong key={sIdx} className="font-semibold text-white">{seg.substring(2, seg.length - 2)}</strong>;
            }
            return seg;
          });

          return (
            <li key={lineIdx} className="list-disc ml-5 pl-1.5 my-1 text-xs text-zinc-300 leading-relaxed font-sans">
              {boldInLine}
            </li>
          );
        }

        // Regular prose text with simple bold highlighter parsing
        const parsedParagraph = line.split(/(\*\*.*?\*\*)/g).map((seg, sIdx) => {
          if (seg.startsWith('**') && seg.endsWith('**')) {
            return <strong key={sIdx} className="font-semibold text-indigo-200">{seg.substring(2, seg.length - 2)}</strong>;
          }
          if (seg.startsWith('`') && seg.endsWith('`')) {
            return <code key={sIdx} className="px-1.5 py-0.5 mx-0.5 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-pink-400">{seg.substring(1, seg.length - 1)}</code>;
          }
          return seg;
        });

        return (
          <p key={lineIdx} className="text-xs text-zinc-300 leading-relaxed font-sans my-1.5 select-text">
            {parsedParagraph}
          </p>
        );
      });
    });
  };

  const getStatusDesc = () => {
    switch (currentStreamingStatus) {
      case 'retrieving_memory': return 'Analyzing persistent user configuration facts...';
      case 'regenerating': return 'Re-transmitting conversation layers...';
      default: return 'Alchemyst engine is writing response...';
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-zinc-950 relative overflow-hidden">
      
      {/* 1. Header Toolbar */}
      {chat ? (
        <div className="h-14 border-b border-zinc-800 px-5 flex items-center justify-between glass-panel bg-[#0c0c0e]/80 absolute top-0 left-0 right-0 z-10 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-white text-sm truncate">{chat.title}</h2>
              <span className="px-1.5 py-0.5 text-[8px] font-mono border border-indigo-500/20 rounded bg-indigo-500/5 text-indigo-400 capitalize">
                {chat.model}
              </span>
            </div>
            {chat.summary ? (
              <p className="text-[10px] text-zinc-500 truncate mt-0.5 max-w-sm md:max-w-md">{chat.summary}</p>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5">
            {/* Share conversation element */}
            <button
              type="button"
              onClick={onToggleShare}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-all ${
                chat.isShared 
                  ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300 shadow shadow-indigo-900/30' 
                  : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{chat.isShared ? 'Shared' : 'Share'}</span>
            </button>

            {chat.isShared && (
              <button
                type="button"
                onClick={copyShareLink}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition cursor-pointer"
              >
                {copiedShare ? (
                  <>
                    <Check className="w-3 h-3" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <LinkIcon className="w-3 h-3" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            )}

            {/* Like/Dislike ratings */}
            <div className="flex items-center rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden p-0.5">
              <button
                type="button"
                onClick={() => onRateChat(chat.rating === 'like' ? undefined : 'like')}
                className={`p-1 hover:bg-white/5 rounded transition cursor-pointer ${chat.rating === 'like' ? 'text-indigo-400' : 'text-zinc-500 hover:text-white'}`}
                title="Like conversation responses"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onRateChat(chat.rating === 'dislike' ? undefined : 'dislike')}
                className={`p-1 hover:bg-white/5 rounded transition cursor-pointer ${chat.rating === 'dislike' ? 'text-rose-400' : 'text-zinc-500 hover:text-white'}`}
                title="Dislike conversation responses"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* 2. Messages Canvas */}
      <div className="flex-1 overflow-y-auto px-5 pt-18 pb-32 space-y-5 flex flex-col justify-start">
        {!chat ? (
          /* Empty Shell Landing state */
          <div className="flex-1 flex flex-col justify-center items-center max-w-lg mx-auto text-center py-20">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 border border-indigo-400/25 flex items-center justify-center mb-4 shadow glow-indigo">
              <Sparkles className="w-6 h-6 text-indigo-400 animate-pulse" />
            </div>
            <h1 className="text-xl font-bold font-sans text-white tracking-tight">Meet Alchemyst Copilot</h1>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              An elite, conversational-scoped developer dashboard displaying background file context, thread rating index, persistent user repositories, and diagnostic telemetry.
            </p>

            {/* Quick Preschips block */}
            <div className="mt-8 text-left w-full space-y-2.5">
              <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block text-center mb-1">
                Choose a presets query to initiate thread:
              </span>
              {presets.map((p, pIdx) => (
                <button
                  key={pIdx}
                  type="button"
                  onClick={() => triggerPreset(p)}
                  className="w-full flex items-center gap-2 p-2.5 text-xs text-left text-zinc-400 hover:text-white bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800/80 rounded-lg transition-all group cursor-pointer shadow-sm animate-none"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-indigo-500 group-hover:translate-x-0.5 transition animate-none" />
                  <span className="truncate">{p}</span>
                </button>
              ))}
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex-1 flex flex-col justify-center items-center text-zinc-500 p-10 font-sans text-xs">
            <Info className="w-6 h-6 text-indigo-500/40 mb-2" />
            <span>This conversación contains no logs. Type a custom query below to proceed.</span>
          </div>
        ) : (
          /* Conversation Bubble Feed */
          <div className="space-y-5">
            {messages.map((m) => {
              const matchesUser = m.role === 'user';

              return (
                <div 
                  key={m.id} 
                  className={`flex ${matchesUser ? 'justify-end' : 'justify-start'} w-full animate-fadeIn`}
                >
                  <div className={`max-w-[85%] rounded-xl p-4 shadow-sm border ${
                    matchesUser 
                      ? 'bg-indigo-600/10 border-indigo-500/20 text-zinc-200 rounded-tr-none' 
                      : 'bg-zinc-900 border-zinc-800 shadow-inner text-zinc-300 rounded-tl-none'
                  }`}>
                    
                    {/* Role Header label */}
                    <div className="flex items-center justify-between mb-2 pb-1 border-b border-zinc-800">
                      <span className="text-[9px] font-mono uppercase font-bold tracking-wider text-indigo-400 flex items-center gap-1">
                        {matchesUser ? 'USER (Jayraj)' : 'ALCHEMYST AI ENGINE'}
                        {m.isRegenerated && <span className="text-[8px] text-pink-400 lowercase italic">(regenerated)</span>}
                      </span>
                      
                      {!matchesUser && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => copyToClipboard(m.content, m.id)}
                            className="p-1 rounded hover:bg-white/5 text-slate-500 hover:text-white transition cursor-pointer"
                            title="Copy reply text"
                          >
                            {copiedMsgId === m.id ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                          
                          {/* Regeneration/Retry button */}
                          <button
                            type="button"
                            onClick={onRegenerateMessage}
                            disabled={isStreaming}
                            className="p-1 rounded hover:bg-white/5 text-slate-500 hover:text-white transition disabled:opacity-30 cursor-pointer"
                            title="Regenerate reply"
                          >
                            <RotateCw className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Transmitted Prose */}
                    <div className="space-y-1.5 select-text">
                      {renderMarkdown(m.content)}
                    </div>

                    {/* Assistant Metadata statistics footer */}
                    {!matchesUser && (m.responseTimeMs || m.totalTokens) ? (
                      <div className="mt-3.5 pt-2 border-t border-zinc-800 flex items-center justify-between text-[9px] font-mono text-zinc-500">
                        <div className="flex items-center gap-2.5">
                          {m.totalTokens ? (
                            <span>Allocated tokens: <strong className="text-zinc-400">{m.totalTokens}</strong></span>
                          ) : null}
                          {m.responseTimeMs ? (
                            <span>Latency: <strong className="text-zinc-400">{(m.responseTimeMs / 1000).toFixed(2)}s</strong></span>
                          ) : null}
                        </div>
                        <span className="uppercase text-[8px] border border-zinc-800 rounded px-1">{chat.model}</span>
                      </div>
                    ) : null}

                  </div>
                </div>
              );
            })}

            {/* Active SSE Streaming stream bubble */}
            {isStreaming && currentStreamingText && (
              <div className="flex justify-start w-full">
                <div className="max-w-[85%] rounded-xl p-4 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-tl-none">
                  <div className="flex items-center justify-between mb-2 pb-1 border-b border-zinc-800">
                    <span className="text-[9px] font-mono uppercase font-bold tracking-wider text-indigo-400 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 text-indigo-400 animate-spin" /> STREAM PIPE SECURED...
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {renderMarkdown(currentStreamingText)}
                  </div>
                </div>
              </div>
            )}

            {/* Thinking / Spinner indicators */}
            {isStreaming && !currentStreamingText && (
              <div className="flex items-center gap-2 text-zinc-500 font-mono text-[10px] pl-4">
                <Loader2 className="w-3.5 h-3.5 text-indigo-500 animate-spin" />
                <span>{getStatusDesc()}</span>
              </div>
            )}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 3. Input core footer slider panel */}
      {chat ? (
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-zinc-800 glass-panel bg-[#0c0c0e]/95 z-10 shrink-0">
          <div className="max-w-3xl mx-auto space-y-2">
            
            {/* Input wrap wrapper */}
            <div className="relative flex items-end gap-2 p-1.5 rounded-xl border border-zinc-800 bg-zinc-950/80 focus-within:border-indigo-600 transition-all">
              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Spur a command or project preference fact (e.g. 'I prefer Tailwind)..."
                rows={1}
                disabled={isStreaming}
                className="flex-1 pl-2.5 pr-2 py-1.5 bg-transparent border-0 text-zinc-200 placeholder-zinc-500 focus:outline-none resize-none font-sans text-xs scrollbar-none min-h-[34px] leading-relaxed max-h-[140px]"
              />
              
              <button
                type="button"
                onClick={handleSend}
                disabled={!inputText.trim() || isStreaming}
                className="p-2 mr-0.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-900 disabled:opacity-40 text-white font-medium transition cursor-pointer shrink-0 shadow-md shadow-indigo-950"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Mini helper metadata indicators */}
            <div className="flex items-center justify-between text-[10px] text-zinc-500 px-1 font-mono">
              <span className="flex items-center gap-1">
                <HelpCircle className="w-3 h-3 text-zinc-600" />
                <span>Press Enter to Submit. Shift+Enter for newline.</span>
              </span>
              <span>{inputText.length} / 4000 chars</span>
            </div>

          </div>
        </div>
      ) : null}

    </div>
  );
};

// Simple inline SVG Link icon duplicate helper
const LinkIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);
