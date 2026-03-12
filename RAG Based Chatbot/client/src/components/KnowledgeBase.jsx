import { Upload, X, Link, Database, FileText, MoreVertical, Edit3, Trash2, Check, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx } from 'clsx';
import { useState, useRef, useEffect } from 'react';

function DocumentItem({ doc, isActive, onToggle, onRemove, onRename }) {
  const [showMenu, setShowMenu] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [newName, setNewName] = useState('');
  const menuRef = useRef(null);
  
  const docId = doc;
  const sourceName = doc;

  useEffect(() => {
    if (isEditing) setNewName(sourceName);
  }, [isEditing, sourceName]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleRenameSubmit = (e) => {
    e.preventDefault();
    if (newName.trim() && newName !== sourceName) {
      onRename(docId, newName.trim());
    }
    setIsEditing(false);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={clsx(
        "p-4 border border-rag-border dark:border-primary-500/10 rounded-xl space-y-3 transition-colors shadow-sm relative group",
        isActive ? "bg-gray-50 dark:bg-primary-500/10" : "bg-white dark:bg-transparent"
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className={clsx("flex items-center gap-3 min-w-0 flex-1", !isActive && "opacity-40")}>
          <div className={clsx(
            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm",
            isActive ? "bg-rag-blue text-white" : "bg-gray-100 dark:bg-slate-800 text-gray-400"
          )}>
            {doc.toLowerCase().endsWith('.pdf') ? <FileText size={18} /> : 
             doc.toLowerCase().startsWith('http') ? <Link size={18} /> : 
             <Database size={18} />}
          </div>
          
          <div className="flex flex-col min-w-0">
            {isEditing ? (
              <form onSubmit={handleRenameSubmit} className="flex gap-1 min-w-0">
                <input 
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-rag-blue dark:border-primary-500 rounded px-2 py-0.5 text-xs outline-none min-w-0"
                />
                <button type="submit" className="text-green-500 hover:text-green-600 transition-colors">
                  <Check size={14} />
                </button>
              </form>
            ) : (
              <>
                <span className="text-xs font-black text-rag-text-primary dark:text-slate-100 truncate uppercase tracking-tight" title={sourceName}>
                  {sourceName}
                </span>
                <span className="text-[9px] font-bold text-rag-text-secondary dark:text-slate-500 uppercase tracking-widest mt-0.5">
                  {doc.toLowerCase().endsWith('.pdf') ? 'Secure PDF' : 
                   doc.toLowerCase().startsWith('http') ? 'Web Resource' : 
                   'Internal Asset'}
                </span>
              </>
            )}
          </div>
        </div>


        <div className="flex items-center gap-2">
          <button
            onClick={() => onToggle(docId)}
            className={clsx(
              "relative inline-flex h-4 w-8 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
              isActive ? "bg-rag-blue dark:bg-primary-500" : "bg-gray-200 dark:bg-slate-700"
            )}
          >
            <span className={clsx(
              "pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white transition duration-200 ease-in-out",
              isActive ? "translate-x-4" : "translate-x-0"
            )} />
          </button>
          
          <div className="relative" ref={menuRef}>
            <button 
              onClick={() => setShowMenu(!showMenu)}
              className="p-1 text-gray-400 hover:text-rag-blue dark:hover:text-primary-400 rounded-lg hover:bg-gray-100 dark:hover:bg-primary-500/10 transition-all cursor-pointer"
            >
              <MoreVertical size={14} />
            </button>

            <AnimatePresence>
              {showMenu && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  className="absolute right-0 top-full mt-2 w-32 bg-white dark:bg-celestial-900 border border-rag-border dark:border-primary-500/20 rounded-xl shadow-premium z-50 overflow-hidden"
                >
                  <button
                    onClick={() => { setIsEditing(true); setShowMenu(false); }}
                    className="w-full px-4 py-2 text-left text-[11px] font-bold text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-primary-500/10 flex items-center gap-2"
                  >
                    <Edit2 size={12} /> Edit
                  </button>
                  <button
                    onClick={() => { onRemove(docId); setShowMenu(false); }}
                    className="w-full px-4 py-2 text-left text-[11px] font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-2"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
          <span>{doc?.status || 'Indexing'}</span>
          <span className={isActive ? "text-rag-blue dark:text-primary-500" : ""}>100%</span>
        </div>
        <div className={clsx("w-full rounded-full h-1", isActive ? "bg-gray-200 dark:bg-slate-800" : "bg-gray-100 dark:bg-slate-900")}>
          <div className={clsx("h-1 rounded-full w-full", isActive ? "bg-rag-blue dark:bg-primary-500/50" : "bg-gray-400 dark:bg-primary-500/20")} />
        </div>
      </div>
    </motion.div>
  );
}

export default function KnowledgeBase({ 
  documents, activeDocuments, setActiveDocuments, onRemoveDocument, onRenameDocument,
  onUrlIngest, isIngesting 
}) {
  const [urlInput, setUrlInput] = useState('');
  const [isDeep, setIsDeep] = useState(false);

  const handleUrlSubmit = (e) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onUrlIngest(urlInput.trim(), isDeep);
    setUrlInput('');
  };

  const handleToggleDoc = (docId) => {
    setActiveDocuments(prev => 
      prev.includes(docId) 
        ? prev.filter(id => id !== docId)
        : [...prev, docId]
    );
  };

  return (
    <aside 
      className="kb-width border-l border-rag-border dark:border-primary-500/10 flex flex-col z-30 bg-white dark:bg-celestial-950/20 overflow-x-hidden"
    >
      {/* Header */}
      <div className="p-6 border-b border-rag-border dark:border-primary-500/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 text-rag-blue dark:text-primary-500">
              <Database size={24} />
            </div>
            <h2 className="font-bold text-rag-text-primary dark:text-slate-100">Knowledge Base</h2>
          </div>

        </div>
      </div>

      {/* URL Ingestion */}
      <div className="p-6 border-b border-rag-border dark:border-primary-500/10">
        <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest mb-4 block">
          Ingest Data
        </label>
        <form onSubmit={handleUrlSubmit} className="space-y-4">
          <div className="flex gap-2">
            <input 
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Enter URL..."
              className="flex-1 px-3 py-2 border border-rag-border dark:border-transparent rounded-lg text-sm bg-gray-50 text-rag-text-primary focus:ring-rag-blue dark:focus:ring-primary-500/50 focus:border-rag-blue dark:bg-primary-500/10 dark:text-slate-200 outline-none transition-all"
            />
            <button 
              type="submit"
              disabled={isIngesting || !urlInput.trim()}
              className="p-2 bg-rag-blue-light dark:bg-primary-500/10 text-rag-blue dark:text-primary-500 rounded-lg border border-blue-200 dark:border-transparent disabled:opacity-50 hover:bg-rag-blue-light/80 dark:hover:bg-primary-500/20 transition-all shadow-sm cursor-pointer"
            >
              <Link className="h-5 w-5" />
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-rag-text-secondary dark:text-slate-400">Deep Crawling</span>
            <button
               type="button"
               onClick={() => setIsDeep(!isDeep)}
               className={clsx(
                 "relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer",
                 isDeep ? "bg-rag-blue dark:bg-primary-500" : "bg-gray-200 dark:bg-slate-700"
               )}
            >
              <span className={clsx(
                "inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm",
                isDeep ? "translate-x-4" : "translate-x-0.5"
              )} />
            </button>
          </div>
        </form>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-4">
          Uploaded Documents
        </label>
        
        <AnimatePresence>
          {documents?.map((doc) => (
            <DocumentItem 
              key={doc}
              doc={doc}
              isActive={activeDocuments?.includes(doc)}
              onToggle={handleToggleDoc}
              onRemove={onRemoveDocument}
              onRename={onRenameDocument}
            />
          ))}
        </AnimatePresence>
        
        {(!documents || documents.length === 0) && (
          <div className="text-center py-8 text-gray-400 text-sm">
            No documents in the library.
          </div>
        )}
      </div>

      {/* Drop Zone */}
      <div className="p-6 mt-auto">
        <label className="cursor-pointer group relative block">
          <input type="file" multiple className="absolute inset-0 opacity-0 cursor-pointer z-10 w-full h-full" title="Upload files" />
          <div className="border-2 border-dashed border-rag-blue-light dark:border-primary-500/20 bg-blue-50/50 dark:bg-primary-500/5 rounded-2xl p-6 flex flex-col items-center justify-center gap-3 hover:bg-blue-50 dark:hover:bg-primary-500/10 transition-all group/drop">
            <div className="w-10 h-10 bg-white dark:bg-slate-900 border border-rag-blue-light dark:border-primary-500/20 rounded-xl flex items-center justify-center shadow-sm group-hover/drop:scale-110 transition-transform">
              <svg className="h-6 w-6 text-rag-blue dark:text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
              </svg>
            </div>
            <span className="text-xs font-bold text-rag-blue dark:text-primary-500 uppercase tracking-widest relative z-0">Drop Files to Ingest</span>
          </div>
        </label>
      </div>
    </aside>
  );
}
