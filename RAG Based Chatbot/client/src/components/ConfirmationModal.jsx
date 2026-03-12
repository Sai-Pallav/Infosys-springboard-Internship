import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, X, Info, CheckCircle2 } from 'lucide-react';
import { clsx } from 'clsx';

export default function ConfirmationModal({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title = "Confirm Action", 
  message = "Are you sure you want to proceed?", 
  confirmText = "Confirm", 
  cancelText = "Cancel",
  type = "danger" 
}) {
  if (!isOpen) return null;

  const themes = {
    danger: {
      icon: <AlertTriangle size={24} />,
      iconColor: "text-red-500",
      accent: "bg-red-500",
      glow: "shadow-red-500/20",
      border: "border-red-500/20"
    },
    warning: {
      icon: <AlertTriangle size={24} />,
      iconColor: "text-amber-500",
      accent: "bg-amber-500",
      glow: "shadow-amber-500/20",
      border: "border-amber-500/20"
    },
    success: {
      icon: <CheckCircle2 size={24} />,
      iconColor: "text-rag-blue",
      accent: "bg-rag-blue",
      glow: "shadow-rag-blue/20",
      border: "border-rag-blue/20"
    }
  };

  const theme = themes[type] || themes.danger;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-celestial-950/60 backdrop-blur-md"
        />

        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className={clsx(
            "relative w-full max-w-md bg-white dark:bg-celestial-950 border rounded-[2.5rem] shadow-premium overflow-hidden",
            theme.border
          )}
        >
          <div className="p-8">
            <div className="flex items-start gap-6">
              <div className={clsx("p-4 rounded-2xl bg-white dark:bg-celestial-900 shadow-lg", theme.iconColor)}>
                {theme.icon}
              </div>
              <div className="flex-1">
                <h3 className="text-xl font-black text-rag-text-primary dark:text-white uppercase tracking-tight mb-2">
                  {title}
                </h3>
                <p className="text-rag-text-secondary dark:text-celestial-400 text-sm leading-relaxed italic">
                  {message}
                </p>
              </div>
            </div>

            <div className="mt-10 flex flex-col sm:flex-row gap-3">
              <button 
                onClick={onClose}
                className="flex-1 px-6 py-3.5 rounded-2xl bg-white dark:bg-celestial-900 border border-rag-border dark:border-celestial-800 text-rag-text-secondary dark:text-celestial-300 text-xs font-black uppercase tracking-widest hover:bg-gray-50 dark:hover:bg-celestial-800 transition-all active:scale-95 shadow-sm"
              >
                {cancelText}
              </button>
              <button 
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                className={clsx(
                  "flex-1 px-6 py-3.5 rounded-2xl text-white text-xs font-black uppercase tracking-widest transition-all shadow-lg active:scale-95",
                  theme.accent, theme.glow
                )}
              >
                {confirmText}
              </button>
            </div>
          </div>
          
          <button 
            onClick={onClose}
            className="absolute top-6 right-6 p-2 hover:bg-gray-100 dark:hover:bg-celestial-800 rounded-xl transition-colors text-rag-text-secondary"
          >
            <X size={18} />
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
