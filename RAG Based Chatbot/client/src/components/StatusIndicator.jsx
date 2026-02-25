import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function StatusIndicator({ status }) {
  const config = {
    online: {
      color: 'bg-emerald-500',
      label: 'System Online',
      glow: 'shadow-[0_0_15px_rgba(16,185,129,0.4)]',
      textColor: 'text-emerald-600 dark:text-emerald-400',
      dotAnimation: {
        scale: [1, 1.1, 1],
        opacity: [0.8, 1, 0.8]
      }
    },
    connecting: {
      color: 'bg-amber-500',
      label: 'Synchronizing...',
      glow: 'shadow-[0_0_15px_rgba(245,158,11,0.4)]',
      textColor: 'text-amber-600 dark:text-amber-400',
      dotAnimation: {
        scale: [1, 1.4, 1],
        opacity: [0.5, 1, 0.5]
      }
    },
    offline: {
      color: 'bg-rose-500',
      label: 'Disconnected',
      glow: 'shadow-[0_0_15px_rgba(244,63,94,0.4)]',
      textColor: 'text-rose-600 dark:text-rose-400',
      dotAnimation: {
        scale: 1,
        opacity: 1
      }
    }
  };

  const current = config[status] || config.offline;

  return (
    <motion.div 
      layout
      className="flex items-center gap-2.5 px-3 py-2 rounded-2xl transition-all duration-500"
    >
      <div className="relative flex items-center justify-center w-2.5 h-2.5">
        <motion.div
          animate={current.dotAnimation}
          transition={{
            duration: status === 'connecting' ? 1.2 : 4,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className={`w-full h-full rounded-full ${current.color} ${current.glow} transition-colors duration-500`}
        />
        <AnimatePresence>
          {status === 'online' && (
             <motion.div
               key="pulse"
               initial={{ scale: 1, opacity: 0.6 }}
               animate={{ scale: 3.5, opacity: 0 }}
               exit={{ opacity: 0 }}
               transition={{ duration: 3, repeat: Infinity, ease: "easeOut" }}
               className={`absolute inset-0 rounded-full ${current.color} pointer-events-none`}
             />
          )}
        </AnimatePresence>
      </div>
      <span className={`text-[10px] font-black uppercase tracking-[0.15em] ${current.textColor} transition-colors duration-500`}>
        {current.label}
      </span>
      {status === 'connecting' && (
        <div className="flex gap-0.5 ml-0.5">
          <motion.div animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1, repeat: Infinity, times: [0, 0.5, 1] }} className="w-0.5 h-0.5 rounded-full bg-amber-500" />
          <motion.div animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1, repeat: Infinity, times: [0, 0.5, 1], delay: 0.2 }} className="w-0.5 h-0.5 rounded-full bg-amber-500" />
          <motion.div animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1, repeat: Infinity, times: [0, 0.5, 1], delay: 0.4 }} className="w-0.5 h-0.5 rounded-full bg-amber-500" />
        </div>
      )}
    </motion.div>
  );
}
