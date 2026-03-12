import { useState, useEffect } from 'react';
import MessageBubble from './MessageBubble';
import { Sparkles, Loader2, GitFork, ArrowLeft, Globe, Zap } from 'lucide-react';
import { API_BASE } from '../config';
import { motion, AnimatePresence } from 'framer-motion';

export default function SharedChatView() {
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const segments = window.location.pathname.split('/');
    const sessionId = segments[segments.length - 1];

    if (!sessionId) {
      setError("Celestial coordinates missing.");
      setIsLoading(false);
      return;
    }

    const fetchSession = async () => {
      try {
        const response = await fetch(`${API_BASE}/sessions/public/${sessionId}`);
        if (!response.ok) {
          throw new Error('This intelligence snapshot is no longer accessible.');
        }
        const data = await response.json();
        setSession(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSession();
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-rag-bg-main dark:bg-celestial-950">
        <div className="flex flex-col items-center gap-6">
          <div className="w-16 h-16 bg-rag-blue rounded-[1.5rem] flex items-center justify-center text-white shadow-premium animate-pulse-slow">
            <Loader2 className="animate-spin" size={32} />
          </div>
          <p className="text-[10px] font-black text-rag-blue uppercase tracking-[0.3em] animate-pulse">Materializing Insight</p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="flex flex-col h-screen items-center justify-center bg-celestial-50 dark:bg-celestial-950 text-center px-4">
        <div className="w-20 h-20 bg-celestial-100 dark:bg-celestial-900 rounded-[2rem] flex items-center justify-center mb-8 border border-celestial-200 dark:border-celestial-800">
          <Globe size={40} className="text-celestial-400" />
        </div>
        <h2 className="text-3xl font-black text-rag-text-primary dark:text-white mb-4 uppercase tracking-tighter">Coordinate Error</h2>
        <p className="text-rag-text-secondary dark:text-celestial-400 max-w-md italic leading-relaxed">
          {error || "We couldn't locate this shared snapshot. It may have drifted out of scope or been reclaimed."}
        </p>
        <button onClick={() => window.location.href = '/'} className="mt-10 px-8 py-3.5 bg-rag-blue text-white text-xs font-black uppercase tracking-widest rounded-2xl shadow-premium hover:bg-blue-700 transition-all active:scale-95">Return to Base</button>
      </div>
    );
  }

  const handleFork = async () => {
    setIsLoading(true);
    try {
      const newSessionId = 'sess-' + Date.now();
      const response = await fetch(`${API_BASE}/sessions/clone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: newSessionId,
          messages: session.messages,
          title: `Archived: ${session.title || 'Intel Snapshot'}`
        })
      });
      
      if (response.ok) {
        window.location.href = '/'; 
      } else {
        throw new Error('Failed to synchronize intelligence');
      }
    } catch (err) {
      setError(err.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-celestial-50 dark:bg-celestial-950 overflow-hidden transition-colors duration-500">
      <header className="flex items-center justify-between px-8 py-5 glass-card border-b border-celestial-200/50 dark:border-celestial-800/50 sticky top-0 z-10">
        <div className="flex items-center gap-5">
          <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-accent-deep rounded-2xl flex items-center justify-center text-white text-2xl shadow-premium">
            ✨
          </div>
          <div>
            <h1 className="text-lg font-black text-rag-text-primary dark:text-white uppercase tracking-tight leading-none mb-1">Intelligence Snapshot</h1>
            <p className="text-[10px] font-black text-rag-blue uppercase tracking-widest">
              Read-Only Transmission • {new Date(session.lastUpdated).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => window.location.href = '/'}
            className="flex items-center gap-3 px-5 py-3 glass-card rounded-2xl text-celestial-600 dark:text-celestial-200 hover:text-primary-500 transition-all text-[11px] font-black uppercase tracking-widest shadow-sm"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">Portal Home</span>
          </button>
          <motion.button
            whileHover={{ scale: 1.05, filter: 'brightness(1.1)' }}
            whileTap={{ scale: 0.95 }}
            onClick={handleFork}
            className="flex items-center gap-3 px-6 py-3 bg-primary-600 text-white rounded-2xl shadow-premium transition-all text-[11px] font-black uppercase tracking-widest"
          >
            <GitFork size={14} />
            <span>Synchronize</span>
          </motion.button>
        </div>
      </header>
      
      <div className="flex-1 overflow-y-auto w-full max-w-4xl mx-auto p-4 md:p-12">
        <div className="space-y-4">
          {session.messages && session.messages.length > 0 ? (
            session.messages.map((msg, idx) => (
              <MessageBubble 
                key={idx} 
                role={msg.role} 
                content={msg.content} 
                sources={msg.sources} 
                followups={msg.followups} 
                onFollowupClick={() => {}} // Disabled in read-only mode
              />
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center">
               <Zap size={24} className="text-celestial-300 dark:text-celestial-700 mb-4" />
               <p className="text-sm font-bold text-celestial-400 italic">This cognitive stream is empty.</p>
            </div>
          )}
        </div>
      </div>
      
      <div className="p-5 text-center border-t border-celestial-200/50 dark:border-celestial-800/50 glass-card text-[9px] font-black text-celestial-400 uppercase tracking-[0.3em]">
        Celestial RAG Intelligence • Immutable Snapshot
      </div>
    </div>
  );
}
