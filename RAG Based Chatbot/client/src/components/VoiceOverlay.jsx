import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, Square } from 'lucide-react';

export default function VoiceOverlay({ isListening, onStop, transcript }) {
  return (
    <AnimatePresence>
      {isListening && (
        <motion.div 
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          className="absolute bottom-[calc(100%+20px)] left-1/2 -translate-x-1/2 z-[100] w-full max-w-lg px-4"
        >
          <div className="bg-white dark:bg-celestial-950 p-6 rounded-2xl shadow-premium border border-primary-200 dark:border-primary-500/20 flex items-center gap-4">
             <div className="relative">
                <div className="w-12 h-12 bg-rag-blue rounded-full flex items-center justify-center text-white shadow-sm relative z-10">
                   <Mic size={24} className="animate-pulse" />
                </div>
                <div className="absolute inset-0 bg-rag-blue rounded-full animate-ping opacity-20" />
             </div>
             <div className="flex-1 min-w-0">
                <div className="text-[10px] font-bold text-rag-blue uppercase tracking-widest mb-0.5">Voice Assistant</div>
                <div className="text-sm text-rag-text-primary dark:text-white font-medium truncate italic h-5">
                  {transcript || "Listening..."}
                </div>
             </div>
             <button 
              onClick={onStop}
              className="p-3 bg-red-500 hover:bg-red-600 text-white rounded-xl transition-all shadow-sm active:scale-95"
              title="Stop listening"
             >
               <Square size={18} fill="currentColor" />
             </button>
          </div>
          
          {/* Pointer */}
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-white dark:bg-celestial-950 rotate-45 border-r border-b border-rag-border dark:border-primary-500/20" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
