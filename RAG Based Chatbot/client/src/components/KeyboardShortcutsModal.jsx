import { motion, AnimatePresence } from 'framer-motion';
import { X, Keyboard, Zap } from 'lucide-react';

const shortcuts = [
  { keys: ['Ctrl', 'N'], label: 'Initialize Session' },
  { keys: ['Ctrl', 'K'], label: 'Trigger Research' },
  { keys: ['Ctrl', 'B'], label: 'Toggle Navigation' },
  { keys: ['Ctrl', 'E'], label: 'Export Intelligence' },
  { keys: ['Enter'], label: 'Transmit Inquiry' },
  { keys: ['Shift', 'Enter'], label: 'Cognitive Break' },
  { keys: ['Esc'], label: 'Cease Operations' },
  { keys: ['?'], label: 'Neural Map' },
];

export default function KeyboardShortcutsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-celestial-950/60 backdrop-blur-md"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 16 }}
          className="relative w-full max-w-sm bg-white dark:bg-celestial-950 border border-rag-border dark:border-primary-500/20 rounded-[2.5rem] shadow-premium overflow-hidden"
        >
          <div className="flex items-center justify-between p-7 border-b border-rag-border/30 dark:border-celestial-800/30">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-rag-blue text-white rounded-2xl shadow-lg">
                <Keyboard size={20} />
              </div>
              <div>
                <h3 className="text-lg font-black text-rag-text-primary dark:text-white uppercase tracking-tight">Neural Map</h3>
                <p className="text-[10px] font-bold text-rag-text-secondary uppercase tracking-widest">Efficiency Protocols</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-celestial-800 rounded-xl text-rag-text-secondary transition-colors">
              <X size={18} />
            </button>
          </div>

          <div className="p-6 space-y-2">
            {shortcuts.map(({ keys, label }) => (
              <div key={label} className="flex items-center justify-between py-3 px-4 rounded-2xl hover:bg-gray-50 dark:hover:bg-celestial-900 transition-all group">
                <span className="text-xs font-bold text-rag-text-secondary dark:text-celestial-300 group-hover:text-rag-blue transition-colors uppercase tracking-wider">{label}</span>
                <div className="flex items-center gap-1.5">
                  {keys.map((k, i) => (
                    <span key={i} className="px-2.5 py-1 bg-white dark:bg-celestial-950 border border-rag-border dark:border-celestial-800 rounded-xl text-[10px] font-mono font-black text-rag-text-primary dark:text-celestial-100 shadow-sm">
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="p-6 border-t border-rag-border/30 dark:border-celestial-800/30 bg-gray-50/50 dark:bg-celestial-950/30">
            <div className="flex items-center justify-center gap-2 text-[10px] font-black text-rag-text-secondary uppercase tracking-[0.2em]">
              <Zap size={10} className="text-rag-blue" />
              Press <kbd className="px-1.5 py-0.5 bg-white dark:bg-celestial-900 border border-rag-border dark:border-celestial-800 rounded text-[9px] font-mono">?</kbd> for rapid overlay
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
