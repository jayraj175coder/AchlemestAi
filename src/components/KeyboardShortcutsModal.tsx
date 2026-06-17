/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X, Keyboard } from 'lucide-react';
import { motion } from 'motion/react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const shortcuts = [
    { keys: ['Ctrl', 'Shift', 'N'], desc: 'Start a new conversation thread' },
    { keys: ['Ctrl', 'Shift', 'M'], desc: 'Open Persistent Memory Vault' },
    { keys: ['Ctrl', 'Shift', 'A'], desc: 'Toggle Telemetry & Analytics' },
    { keys: ['Ctrl', 'Shift', 'L'], desc: 'View Audit Logs console' },
    { keys: ['Enter'], desc: 'Send core message query' },
    { keys: ['Shift', 'Enter'], desc: 'Insert new line in textarea' },
    { keys: ['Esc'], desc: 'Dismiss active drawer/modal overlays' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="w-full max-w-md overflow-hidden rounded-lg border border-zinc-800 bg-[#0c0c0e] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/40">
          <div className="flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-indigo-400" />
            <h3 className="font-semibold text-white text-sm">System Keyboard Shortcuts</h3>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          <p className="text-xs text-zinc-400 leading-relaxed font-sans">
            Boost your productivity inside the Alchemyst dashboard using our native hotkey triggers.
          </p>

          <div className="space-y-3 font-sans">
            {shortcuts.map((s, idx) => (
              <div key={idx} className="flex items-center justify-between py-1 border-b border-zinc-800/50 last:border-0">
                <span className="text-xs text-zinc-300">{s.desc}</span>
                <div className="flex items-center gap-1 font-sans">
                  {s.keys.map((k, kIdx) => (
                    <React.Fragment key={kIdx}>
                      <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-medium rounded bg-zinc-900 border border-zinc-850 text-zinc-300 shadow shadow-black">
                        {k}
                      </kbd>
                      {kIdx < s.keys.length - 1 && <span className="text-xs text-zinc-500">+</span>}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end p-3 border-t border-zinc-800 bg-zinc-900/20">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium rounded bg-indigo-600 hover:bg-indigo-500 text-white transition cursor-pointer"
          >
            Acknowledge
          </button>
        </div>
      </motion.div>
    </div>
  );
};
