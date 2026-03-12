import { MessageCircle, Plus, Settings, Menu, X, Trash2, Moon, Sun, Search, Edit3, Check, Star, FolderPlus, Database, ChevronDown, MoreVertical, RefreshCcw, Zap, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { clsx } from 'clsx';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';

export default function Sidebar({ 
  isOpen, setIsOpen, 
  sessions, currentSessionId, onSelectSession, onNewChat, 
  onDeleteSession, onRenameSession, onTogglePin,
  onOpenSettings, settings, onSaveSettings,
  backendStatus, onRefreshStatus
}) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [expandedGroups, setExpandedGroups] = useState({

    pinned: true,
    today: true,
    yesterday: true,
    previous: true
  });

  const handleStartRename = (e, session) => {
    e.stopPropagation();
    setEditingId(session.id);
    setEditTitle(session.title || '');
  };

  const handleSaveRename = (e) => {
    e.stopPropagation();
    if (editTitle.trim() && editingId) {
      onRenameSession(editingId, editTitle.trim());
    }
    setEditingId(null);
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
            ? <span key={i} className="bg-primary-500/20 text-primary-600 dark:text-primary-400 rounded-sm px-0.5">{part}</span> 
            : part
        )}
      </span>
    );
  };
  
  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-celestial-950/40 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>

      <aside 
        className={clsx(
          "fixed top-0 left-0 z-50 h-full sidebar-width transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] lg:translate-x-0 lg:static flex flex-col shadow-2xl lg:shadow-none bg-rag-bg-sidebar border-r border-rag-border dark:bg-celestial-950 dark:border-primary-500/10",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="p-6 flex items-center gap-2">
          <div className="w-8 h-8 bg-rag-blue dark:bg-primary-500 rounded-lg flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
            <Sparkles size={18} fill="currentColor" />
          </div>
          <span className="font-bold text-xl tracking-tight text-rag-text-primary dark:text-slate-100">RAG Engine</span>
        </div>

        <div className="px-4 mb-6">
          <button 
            onClick={onNewChat}
            className="w-full py-3 bg-rag-blue hover:bg-blue-700 dark:bg-primary-500 dark:hover:bg-primary-500/90 text-white rounded-xl font-medium flex items-center justify-center gap-2 shadow-sm dark:shadow-primary-500/20 transition-colors cursor-pointer"
          >
            <Plus size={20} />
            New Chat
          </button>
        </div>

        <div className="px-4 mb-6">
          <div className="relative group">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400 dark:text-slate-400 group-focus-within:text-rag-blue dark:group-focus-within:text-primary-500 transition-colors" />
            </span>
            <input 
              id="sidebar-search"
              type="text"
              placeholder="Search history..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-rag-border rounded-lg bg-gray-50 text-sm focus:ring-rag-blue focus:border-rag-blue text-rag-text-primary placeholder:text-gray-400 transition-all dark:bg-primary-500/10 dark:border-transparent dark:text-slate-200 dark:focus:ring-primary-500/50"
            />
          </div>
        </div>

        <div className="flex flex-col flex-1 min-h-0 pt-2">
          <nav className="flex-1 overflow-y-auto px-2 space-y-6 scrollbar-hide">
            {sessions.length === 0 ? (
              <div className="text-xs text-rag-text-secondary dark:text-slate-400 text-center py-10 border border-dashed border-rag-border dark:border-primary-500/20 rounded-3xl mx-3 bg-gray-50/50 dark:bg-primary-500/5">
                Start a journey
              </div>
            ) : (
              (() => {
                const filtered = sessions.filter(s => s.title?.toLowerCase().includes(searchTerm.toLowerCase()));
                const grouped = groupSessions(filtered);
                
                const sections = [
                  { id: 'pinned', label: 'Starred', sessions: grouped.pinned },
                  { id: 'today', label: 'Today', sessions: grouped.today },
                  { id: 'yesterday', label: 'Yesterday', sessions: grouped.yesterday },
                  { id: 'previous', label: 'Older', sessions: grouped.previous }
                ].filter(section => section.sessions.length > 0);

                return sections.map((section) => (
                  <div key={section.id}>
                    {section.id !== 'pinned' && (
                        <h3 className="px-4 text-[11px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                          {section.label}
                        </h3>
                    )}
                    <ul className="space-y-1">
                      {section.sessions.map((session) => (
                        <li key={session.id}>
                          <div 
                            className={clsx(
                              "group flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors relative cursor-pointer",
                              session.id === currentSessionId 
                                ? "bg-rag-blue-light dark:bg-primary-500/10 text-rag-blue dark:text-primary-500 font-medium" 
                                : "text-rag-text-secondary dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-primary-500/5 dark:hover:text-slate-200"
                            )}
                            onClick={() => {
                                if (editingId === session.id) return;
                                onSelectSession(session.id);
                                if (window.innerWidth < 1024) setIsOpen(false);
                            }}
                          >
                            <MessageCircle className="h-5 w-5 shrink-0" />
                            
                            {editingId === session.id ? (
                              <input 
                                autoFocus
                                className="flex-1 bg-transparent border-none p-0 text-sm outline-none focus:ring-0 text-rag-text-primary dark:text-slate-100"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveRename(e);
                                  if (e.key === 'Escape') setEditingId(null);
                                }}
                                onClick={(e) => e.stopPropagation()}
                                onBlur={handleSaveRename}
                              />
                            ) : (
                              <span className="flex-1 truncate text-sm font-medium">
                                <SearchHighlight text={session.title || "New Insight"} term={searchTerm} />
                              </span>
                            )}
                            
                            <div className="relative" onClick={(e) => e.stopPropagation()}>
                              <button 
                                onClick={() => setActiveMenuId(activeMenuId === session.id ? null : session.id)}
                                className={clsx(
                                  "p-1 hover:bg-gray-100 dark:hover:bg-primary-500/10 rounded-lg transition-all cursor-pointer",
                                  session.id === currentSessionId ? "text-rag-blue dark:text-primary-500" : "text-gray-400 group-hover:text-gray-600 dark:group-hover:text-slate-300",
                                  activeMenuId === session.id && "bg-gray-100 dark:bg-primary-500/10 opacity-100"
                                )}
                              >
                                <MoreVertical size={14} />
                              </button>

                              <AnimatePresence>
                                {activeMenuId === session.id && (
                                  <>
                                    <div 
                                      className="fixed inset-0 z-[60]" 
                                      onClick={() => setActiveMenuId(null)} 
                                    />
                                    <motion.div
                                      initial={{ opacity: 0, scale: 0.95, y: -10 }}
                                      animate={{ opacity: 1, scale: 1, y: 0 }}
                                      exit={{ opacity: 0, scale: 0.95, y: -10 }}
                                      className="absolute right-0 top-full mt-1 z-[70] w-36 bg-white dark:bg-celestial-900 border border-rag-border dark:border-primary-500/20 shadow-premium rounded-xl py-1 overflow-hidden"
                                    >
                                      <button 
                                        onClick={(e) => { 
                                          e.stopPropagation(); 
                                          onTogglePin(session.id, session.isPinned); 
                                          setActiveMenuId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rag-text-secondary dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-primary-500/10 hover:text-rag-blue dark:hover:text-primary-400 transition-colors"
                                      >
                                        <Star size={14} fill={session.isPinned ? "currentColor" : "none"} className={session.isPinned ? "text-rag-blue dark:text-primary-500" : ""} />
                                        {session.isPinned ? 'Unstar' : 'Star'}
                                      </button>
                                      
                                      <button 
                                        onClick={(e) => { 
                                          handleStartRename(e, session); 
                                          setActiveMenuId(null); 
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rag-text-secondary dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-primary-500/10 hover:text-rag-blue dark:hover:text-primary-400 transition-colors"
                                      >
                                        <Edit3 size={14} />
                                        Rename
                                      </button>
                                      
                                      <div className="h-[1px] bg-rag-border dark:bg-primary-500/10 my-1" />
                                      
                                      <button 
                                        onClick={(e) => { 
                                          e.stopPropagation(); 
                                          onDeleteSession(session.id); 
                                          setActiveMenuId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                                      >
                                        <Trash2 size={14} />
                                        Delete
                                      </button>
                                    </motion.div>
                                  </>
                                )}
                              </AnimatePresence>
                            </div>

                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ));
              })()
            )}
          </nav>
        </div>

        <div className="p-4 mt-auto">
          <div className="bg-white dark:bg-celestial-900 border border-rag-border dark:border-primary-500/10 rounded-2xl p-2 flex items-center gap-1 shadow-sm">
            <button 
              onClick={onOpenSettings}
              className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl text-rag-text-secondary dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-primary-500/10 dark:hover:text-slate-200 transition-all cursor-pointer group"
              title="System Configuration"
            >
              <Settings className="h-4 w-4 group-hover:rotate-45 transition-transform duration-500" />
              <span className="text-xs font-bold uppercase tracking-wider">System</span>
            </button>

            <div className="w-[1px] h-6 bg-rag-border dark:bg-primary-500/10 mx-1" />

            <button 
              onClick={() => onSaveSettings({ ...settings, darkMode: !settings.darkMode })}
              className="p-2 rounded-xl text-rag-text-secondary dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-primary-500/10 dark:hover:text-slate-200 transition-all cursor-pointer"
              title={settings?.darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {settings?.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

      </aside>

    </>
  );
}
