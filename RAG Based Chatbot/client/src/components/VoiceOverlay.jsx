import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, Square, X } from 'lucide-react';

export default function VoiceOverlay({ isListening, onStop, transcript }) {
  if (!isListening) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.95 }}
        className="absolute bottom-[calc(100%+20px)] left-1/2 -translate-x-1/2 z-[100] w-full max-w-lg px-4"
      >
        <div className="bg-white/80 dark:bg-surface-darker/90 backdrop-blur-xl border border-emerald-500/20 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] p-5 flex flex-col items-center overflow-hidden">
          {/* Subtle Wave Animation */}
          <div className="flex items-center justify-center gap-1 h-8 mb-4">
            {[...Array(12)].map((_, i) => (
              <motion.div
                key={i}
                animate={{
                  height: [8, 20, 8, 32, 8],
                  opacity: [0.3, 0.7, 0.3, 1, 0.3]
                }}
                transition={{
                  duration: 1.2,
                  repeat: Infinity,
                  delay: i * 0.1,
                  ease: "easeInOut"
                }}
                className="w-1 bg-emerald-500 rounded-full"
              />
            ))}
          </div>

          {/* Transcript */}
          <div className="text-center w-full px-2">
            <p className="text-sm md:text-base font-semibold text-gray-800 dark:text-gray-100 line-clamp-2 min-h-[1.5rem] tracking-tight">
              {transcript || "Listening to your voice..."}
            </p>
          </div>

          <div className="mt-4 flex items-center gap-3">
             <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={onStop}
              className="px-6 py-2 bg-red-500 hover:bg-red-600 text-white text-xs font-black uppercase tracking-widest rounded-full flex items-center gap-2 shadow-lg shadow-red-500/20 transition-all"
            >
              <Square size={12} fill="white" />
              Stop Recording
            </motion.button>
          </div>
        </div>
        
        {/* Pointer/Arrow */}
        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-white/80 dark:bg-surface-darker/90 rotate-45 border-r border-b border-emerald-500/10" />
      </motion.div>
    </AnimatePresence>
  );
}
