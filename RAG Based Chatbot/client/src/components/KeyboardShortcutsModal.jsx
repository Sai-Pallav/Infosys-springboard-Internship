import { motion, AnimatePresence } from 'framer-motion';
import { X, Keyboard } from 'lucide-react';

const shortcuts = [
  { keys: ['Ctrl', 'N'], label: 'New Chat' },
  { keys: ['Ctrl', 'K'], label: 'Focus Search' },
  { keys: ['Ctrl', 'B'], label: 'Toggle Sidebar' },
  { keys: ['Ctrl', 'E'], label: 'Export Chat' },
  { keys: ['Enter'], label: 'Send Message' },
  { keys: ['Shift', 'Enter'], label: 'New Line in Input' },
  { keys: ['Esc'], label: 'Close Modals / Stop Recording' },
  { keys: ['?'], label: 'Open This Help Panel' },
];

export default function KeyboardShortcutsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 16 }}
          className="relative w-full max-w-sm bg-white dark:bg-surface-darker border border-gray-200 dark:border-gray-800 rounded-3xl shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-50 dark:bg-emerald-500/10 rounded-xl">
                <Keyboard size={18} className="text-emerald-600 dark:text-emerald-400" />
              </div>
              <h3 className="font-bold text-gray-900 dark:text-white">Keyboard Shortcuts</h3>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl text-gray-400 transition-colors">
              <X size={18} />
            </button>
          </div>

          <div className="p-4 space-y-1.5">
            {shortcuts.map(({ keys, label }) => (
              <div key={label} className="flex items-center justify-between py-2 px-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                <span className="text-sm text-gray-600 dark:text-gray-300">{label}</span>
                <div className="flex items-center gap-1">
                  {keys.map((k, i) => (
                    <span key={i} className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-md text-xs font-mono font-bold text-gray-700 dark:text-gray-300 shadow-sm">
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-gray-100 dark:border-gray-800">
            <p className="text-center text-xs text-gray-400">Press <kbd className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded text-[10px] font-mono">?</kbd> anytime to open this panel</p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
