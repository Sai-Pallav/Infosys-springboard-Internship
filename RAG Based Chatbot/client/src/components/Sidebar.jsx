import { MessageSquare, Plus, Settings, Github, Menu, X, Trash2, FileText, Loader2, Moon, Sun, Link, Send, Search, Pencil, Check, Pin, PinOff, ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { clsx } from 'clsx';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';
import { API_BASE } from '../config';
import StatusIndicator from './StatusIndicator';

function UrlIngestPanel({ onUrlIngest, isIngesting }) {
  const [urlInput, setUrlInput] = useState('');
  const [isDeep, setIsDeep] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed || isIngesting) return;
    try {
      await onUrlIngest(trimmed, isDeep);
      setUrlInput('');
      setIsDeep(false);
    } catch (_) {
      // error toast handled by parent
    }
  };

  return (
    <div className="px-3 pb-3 border-t border-gray-800/60 pt-3">
      <div className="text-xs font-semibold text-emerald-500/80 uppercase tracking-widest mb-2 px-1">Add URL</div>
      <form onSubmit={handleSubmit} className="space-y-2">
        <div className="flex gap-1">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
              <Link size={12} className="text-gray-500" />
            </div>
            <input
              type="url"
              placeholder="https://example.com"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              disabled={isIngesting}
              className="w-full bg-surface-darker/50 border border-gray-700 text-gray-200 text-xs rounded-xl pl-8 pr-2 py-2 outline-none focus:ring-1 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all placeholder:text-gray-600 disabled:opacity-50"
            />
          </div>
          <button
            type="submit"
            disabled={!urlInput.trim() || isIngesting}
            className="p-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl transition-all active:scale-95 shadow-md shadow-emerald-900/30"
            title="Ingest URL"
          >
            {isIngesting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          </button>
        </div>
        <label className="flex items-center gap-2 px-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isDeep}
            onChange={(e) => setIsDeep(e.target.checked)}
            disabled={isIngesting}
            className="w-3.5 h-3.5 rounded accent-emerald-500 disabled:opacity-50"
          />
          <span className="text-[10px] text-gray-400 font-medium">Deep Crawl (follows links)</span>
        </label>
      </form>
    </div>
  );
}

export default function Sidebar({ 
  isOpen, setIsOpen, sessions, currentSessionId, onSelectSession, onNewChat, 
  onDeleteSession, onOpenSettings, settings, onSaveSettings,
  documents, setDocuments, activeDocuments, setActiveDocuments, onRemoveDocument, onUrlIngest,
  backendStatus, onRenameSession, onTogglePin, onClearAllSessions, isIngesting
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [expandedGroups, setExpandedGroups] = useState({
    pinned: true,
    today: true,
    yesterday: true,
    previous: true
  });
  // Internal handlers removed in favor of props

  const toggleDocument = (filename) => {
    setActiveDocuments(prev => 
      prev.includes(filename) 
        ? prev.filter(d => d !== filename) 
        : [...prev, filename]
    );
  };

  const toggleAllDocuments = () => {
    if (activeDocuments.length > 0) {
      setActiveDocuments([]);
    } else {
      setActiveDocuments([...documents]);
    }
  };

  const handleStartRename = (e, session) => {
    e.stopPropagation();
    setEditingSessionId(session.id);
    setEditTitle(session.title || '');
  };

  const handleSaveRename = (e) => {
    e.stopPropagation();
    if (editTitle.trim() && editingSessionId) {
      onRenameSession(editingSessionId, editTitle.trim());
    }
    setEditingSessionId(null);
  };

  const groupSessions = (sessions) => {
    const pinned = sessions.filter(s => s.isPinned);
    const unpinned = sessions.filter(s => !s.isPinned);

    const groups = {
      pinned: pinned,
      today: [],
      yesterday: [],
      previous: []
    };

    const now = new Date();
    const todayStr = now.toDateString();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();

    unpinned.forEach(session => {
      const d = new Date(session.lastUpdated);
      if (d.toDateString() === todayStr) groups.today.push(session);
      else if (d.toDateString() === yesterdayStr) groups.yesterday.push(session);
      else groups.previous.push(session);
    });

    return groups;
  };

  const SearchHighlight = ({ text, term }) => {
    if (!term.trim()) return <span>{text}</span>;
    const parts = text.split(new RegExp(`(${term})`, 'gi'));
    return (
      <span>
        {parts.map((part, i) => 
          part.toLowerCase() === term.toLowerCase() 
            ? <span key={i} className="bg-emerald-500/30 text-emerald-300 rounded-sm px-0.5">{part}</span> 
            : part
        )}
      </span>
    );
  };
  
  return (
    <>
      {/* Mobile Overlay */}
      <div 
        className={clsx(
          "fixed inset-0 bg-black/50 z-40 transition-opacity lg:hidden",
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        onClick={() => setIsOpen(false)}
      />

      {/* Sidebar Content */}
      <aside 
        className={clsx(
          "fixed top-0 left-0 z-50 h-full w-72 bg-[#0c0c0c] text-gray-100 transition-transform duration-300 ease-out lg:translate-x-0 lg:static lg:w-72 border-r border-gray-700 flex flex-col shadow-2xl lg:shadow-none",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="p-5 border-b border-gray-700 flex items-center justify-between bg-gradient-to-b from-surface-darker/60 to-transparent">
          <div className="flex items-center gap-3 font-bold text-lg tracking-tight">
            <div className="w-9 h-9 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20 text-white shadow-inner">
              ✨
            </div>
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-gray-100 to-gray-400">RAG AI</span>
          </div>
          <button onClick={() => setIsOpen(false)} className="lg:hidden p-2 hover:bg-gray-800/80 rounded-xl transition-colors text-gray-400 hover:text-white">
            <X size={20} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <button 
            onClick={onNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white rounded-xl transition-all shadow-lg shadow-emerald-900/40 hover:shadow-emerald-500/30 font-semibold active:scale-[0.98] border border-emerald-400/40"
          >
            <Plus size={18} strokeWidth={2.5} />
            <span>New Chat</span>
          </button>

          <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search size={14} className="text-gray-500 group-focus-within:text-emerald-500 transition-colors" />
            </div>
            <input 
              id="sidebar-search"
              type="text"
              placeholder="Search chats..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-surface-darker/50 border border-gray-700 text-gray-200 text-xs rounded-xl pl-9 pr-3 py-2.5 outline-none focus:ring-1 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all placeholder:text-gray-600"
            />
          </div>
        </div>

        {/* History Section */}
        <div className="flex flex-col" style={{ flex: '0 1 50%', minHeight: 0 }}>
          <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-2 bg-[#0c0c0c] border-b border-gray-800/50">
            <div className="text-xs font-semibold text-emerald-500/80 uppercase tracking-widest">History</div>
          </div>
          <div className="overflow-y-auto px-1 py-1 space-y-4 scrollbar-hide flex-1">
            <LayoutGroup id="sidebar-history">
            <AnimatePresence initial={false} mode="popLayout">
            {sessions.length === 0 ? (
              <motion.div 
                key="empty-history"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-xs text-gray-500 text-center py-6 border border-dashed border-gray-800 rounded-xl mx-2 bg-surface-darker/30"
              >
                No chat history
              </motion.div>
            ) : (
              (() => {
                const filtered = sessions.filter(s => s.title?.toLowerCase().includes(searchTerm.toLowerCase()));
                const grouped = groupSessions(filtered);
                
                const sections = [
                  { id: 'pinned', label: 'Pinned', sessions: grouped.pinned },
                  { id: 'today', label: 'Today', sessions: grouped.today },
                  { id: 'yesterday', label: 'Yesterday', sessions: grouped.yesterday },
                  { id: 'previous', label: 'Previous', sessions: grouped.previous }
                ].filter(section => section.sessions.length > 0);

                return sections.map((section) => (
                  <div key={section.id} className="mb-2">
                    {section.id !== 'pinned' && (
                      <motion.div 
                        whileHover={{ backgroundColor: 'rgba(255, 255, 255, 0.03)' }}
                        whileTap={{ scale: 0.98 }}
                        className="group/header px-4 py-1.5 flex items-center justify-between cursor-pointer rounded-lg mx-2 mb-1 transition-colors"
                        onClick={() => setExpandedGroups(prev => ({ ...prev, [section.id]: !prev[section.id] }))}
                      >
                        <div className="text-[10px] uppercase tracking-[0.2em] font-black text-gray-500/60 dark:text-emerald-500/40">
                          {section.label}
                        </div>
                        <ChevronDown 
                          size={12} 
                          className={clsx(
                            "text-gray-600 transition-transform duration-300 ease-in-out",
                            !expandedGroups[section.id] && "-rotate-90"
                          )} 
                        />
                      </motion.div>
                    )}
                    
                    <AnimatePresence initial={false}>
                      {(section.id === 'pinned' || expandedGroups[section.id]) && (
                        <motion.div
                          key={`${section.id}-content`}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
                          className="overflow-hidden"
                        >
                          {section.sessions.map((session) => (
                            <motion.div 
                              key={session.id}
                              layoutId={session.id}
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              className={clsx(
                                "group flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all text-sm font-medium border relative mx-2 mb-1 overflow-hidden",
                                session.id === currentSessionId ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 shadow-inner" : "text-gray-400 border-transparent hover:bg-surface-darker/50 hover:text-gray-200 hover:border-gray-700"
                              )}
                              onClick={() => {
                                  if (editingSessionId === session.id) return;
                                  onSelectSession(session.id);
                                  if (window.innerWidth < 1024) setIsOpen(false);
                              }}
                            >
                              <MessageSquare size={16} className={session.id === currentSessionId ? "text-emerald-500" : "text-gray-500"} />
                              
                              {editingSessionId === session.id ? (
                                <input 
                                  autoFocus
                                  className="flex-1 bg-surface-darker border border-emerald-500/50 rounded px-2 py-0.5 text-xs text-white outline-none focus:ring-1 focus:ring-emerald-500"
                                  value={editTitle}
                                  onChange={(e) => setEditTitle(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveRename(e);
                                    if (e.key === 'Escape') setEditingSessionId(null);
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                  onBlur={handleSaveRename}
                                />
                              ) : (
                                <div className="flex-1 min-w-0 flex flex-col">
                                   <span className="truncate text-xs tracking-wide font-semibold flex items-center gap-1.5">
                                     <SearchHighlight text={session.title || "New Conversation"} term={searchTerm} />
                                     {session.isPinned && <Pin size={10} className="text-emerald-500 shrink-0" fill="currentColor" />}
                                   </span>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[9px] text-gray-500 font-medium px-1.5 py-0.5 rounded-full bg-surface-dark/50 border border-gray-700/50">
                                      {session.messages?.length || 0} msgs
                                    </span>
                                    <span className="text-[9px] text-gray-500 font-medium">
                                      {session.messages?.reduce((acc, m) => acc + (m.content?.split(/\s+/).length || 0), 0) || 0} words
                                    </span>
                                  </div>
                                </div>
                              )}
                              
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                {editingSessionId === session.id ? (
                                  <button 
                                    onClick={handleSaveRename}
                                    className="p-1.5 hover:bg-emerald-500/10 hover:text-emerald-400 rounded-lg transition-all"
                                  >
                                    <Check size={14} />
                                  </button>
                                ) : (
                                  <>
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onTogglePin(session.id, session.isPinned);
                                      }}
                                      className={clsx("p-1.5 rounded-lg transition-all", session.isPinned ? "text-emerald-500 bg-emerald-500/10" : "hover:bg-gray-700/50 hover:text-white")}
                                      title={session.isPinned ? "Unpin" : "Pin"}
                                    >
                                      {session.isPinned ? <PinOff size={12} /> : <Pin size={12} />}
                                    </button>
                                    <button 
                                      onClick={(e) => handleStartRename(e, session)}
                                      className="p-1.5 hover:bg-gray-700/50 hover:text-white rounded-lg transition-all"
                                      title="Rename"
                                    >
                                      <Pencil size={12} />
                                    </button>
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteSession(session.id);
                                      }}
                                      className="p-1.5 hover:bg-red-500/10 hover:text-red-400 rounded-lg transition-all active:scale-90"
                                      title="Delete"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </motion.div>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ));
              })()
            )}
            </AnimatePresence>
            </LayoutGroup>
            {sessions.length > 0 && (
              <motion.button 
                layout
                onClick={onClearAllSessions}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 mt-2 mb-4 text-[10px] uppercase tracking-widest font-bold text-gray-500 hover:text-red-400 hover:bg-red-500/5 rounded-xl transition-all border border-transparent hover:border-red-500/20 active:scale-95"
              >
                <Trash2 size={12} />
                <span>Clear All History</span>
              </motion.button>
            )}
          </div>
        </div>

        {/* Documents Section */}
        <div className="flex flex-col border-t border-gray-700" style={{ flex: '0 1 50%', minHeight: 0 }}>
          <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-2 bg-[#0c0c0c] border-b border-gray-800/50">
            <div className="text-xs font-semibold text-emerald-500/80 uppercase tracking-widest">Documents</div>
            <div className="flex items-center gap-1">
              <AnimatePresence>
                {isIngesting && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    className="flex items-center gap-2 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30"
                  >
                    <Loader2 size={10} className="text-emerald-400 animate-spin" />
                    <span className="text-[9px] font-bold text-emerald-400 uppercase tracking-tighter">Processing...</span>
                  </motion.div>
                )}
              </AnimatePresence>
              {documents.length > 0 && !isIngesting && (
                <button 
                  onClick={toggleAllDocuments}
                  className="text-[10px] uppercase tracking-wide font-medium text-emerald-400 hover:text-emerald-300 transition-colors px-1"
                >
                  {activeDocuments.length === documents.length ? 'Deselect All' : 'Select All'}
                </button>
              )}
            </div>
          </div>
          <div className="overflow-y-auto px-3 py-2 flex-1 scrollbar-hide">

           <AnimatePresence initial={false}>
           {documents.length === 0 ? (
             <motion.div 
               key="empty-docs"
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               className="text-xs text-gray-500 text-center py-6 border border-dashed border-gray-700 rounded-xl mx-2 bg-surface-darker/30"
             >
               No files uploaded
             </motion.div>
           ) : (
             <div className="space-y-0.5 px-1">
               {documents.map((doc, idx) => (
                 <motion.div 
                   key={doc}
                   layout="position"
                   initial={{ opacity: 0, height: 0 }}
                   animate={{ opacity: 1, height: 'auto' }}
                   exit={{ opacity: 0, height: 0 }}
                   className="group flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-surface-darker/50 transition-all text-sm border border-transparent hover:border-gray-700 cursor-pointer overflow-hidden" 
                   onClick={() => toggleDocument(doc)}
                 >
                   <div className="relative flex items-center justify-center w-4 h-4">
                     <input 
                       type="checkbox" 
                       checked={activeDocuments.includes(doc)}
                       onChange={() => toggleDocument(doc)}
                       className="peer appearance-none w-4 h-4 border border-gray-600 rounded bg-transparent checked:bg-emerald-500 checked:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:ring-offset-1 focus:ring-offset-gray-900 transition-all cursor-pointer z-10"
                       onClick={(e) => e.stopPropagation()}
                     />
                     <svg className="absolute w-2.5 h-2.5 text-white pointer-events-none opacity-0 peer-checked:opacity-100 peer-checked:scale-100 scale-50 transition-all duration-200 z-20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                       <polyline points="20 6 9 17 4 12" />
                     </svg>
                   </div>
                   <FileText size={14} className={clsx("transition-colors", activeDocuments.includes(doc) ? "text-emerald-400" : "text-gray-500")} />
                   <span className={clsx("flex-1 truncate text-xs font-medium transition-colors", activeDocuments.includes(doc) ? "text-gray-200" : "text-gray-500 group-hover:text-gray-400")} title={doc}>
                     {doc}
                   </span>
                   <button 
                     onClick={(e) => { e.stopPropagation(); onRemoveDocument(doc); }}
                     className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/10 hover:text-red-400 text-gray-500 rounded-lg transition-all active:scale-90"
                     title="Delete document"
                   >
                     <Trash2 size={14} />
                   </button>
                 </motion.div>
               ))}
             </div>
           )}
           </AnimatePresence>
          </div>
        </div>

        {/* URL Ingestion Section */}
        <UrlIngestPanel onUrlIngest={onUrlIngest} isIngesting={isIngesting} />

        <div className="mt-auto p-4 space-y-4 border-t border-gray-700 bg-surface-darker/30 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <button 
              onClick={() => {
                const newMode = !settings?.darkMode;
                onSaveSettings({ ...settings, darkMode: newMode });
              }}
              className="p-2.5 rounded-xl bg-gray-800/40 hover:bg-gray-700/60 text-gray-400 hover:text-white transition-all border border-gray-600 active:scale-95 group"
              title={settings?.darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {settings?.darkMode ? <Sun size={18} className="group-hover:rotate-45 transition-transform" /> : <Moon size={18} className="group-hover:-rotate-12 transition-transform" />}
            </button>
            
            <button 
              onClick={() => {
                if (window.innerWidth < 1024) setIsOpen(false);
                onOpenSettings();
              }}
              className="flex-1 flex items-center justify-center gap-2 text-sm text-gray-400 hover:text-white transition-all px-4 py-2.5 rounded-xl bg-gray-800/40 hover:bg-gray-700/60 border border-gray-600 active:scale-95 font-medium group"
            >
              <Settings size={16} className="group-hover:rotate-90 transition-transform duration-500" />
              <span>Settings</span>
            </button>
          </div>

          <div className="flex justify-center pt-2 border-t border-gray-800/40">
            <StatusIndicator status={backendStatus} />
          </div>
        </div>
      </aside>
    </>
  );
}
