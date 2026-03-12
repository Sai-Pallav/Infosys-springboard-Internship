import { User, Copy, Check, Volume2, Square, ThumbsUp, ThumbsDown, Globe, Search, X, MessageCircle, Loader2, Cpu, Sparkles, Edit3, Link } from 'lucide-react';
import { useState } from 'react';
import { clsx } from 'clsx';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

export default function MessageBubble({ id, _id, index, role, content, sources, followups, onFollowupClick, settings, onTranslate, onContextSearch, onFeedback, feedback, translations, contextSearches, quotedContext, timestamp, from_database, onEdit }) {
  const isUser = role === 'user';
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatingLang, setTranslatingLang] = useState(null);
  const [isFeedbackHovered, setIsFeedbackHovered] = useState(false);
  const [activeTab, setActiveTab] = useState('original');
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(content);
  const [showActions, setShowActions] = useState(false);

  const [searchState, setSearchState] = useState({
    show: false,
    x: 0,
    y: 0,
    selection: '',
    query: '',
    isSearching: false,
    mode: 'search'
  });

  const stripMarkdown = (text) => {
    return text
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`[^`]+`/g, '')
      .replace(/!\[.*?\]\(.*?\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\[\d+\]/g, '')
      .replace(/\[[^\]]*\]/g, '')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/_([^_]+)_/g, '$1')
      .replace(/~~([^~]+)~~/g, '$1')
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/^\s*\d+\.\s+/gm, '')
      .replace(/>\s+/g, '')
      .replace(/\|[^\n]+\|/g, '')
      .replace(/---+/g, '')
      .replace(/[a-f0-9]{24}/gi, '')
      .replace(/_+/g, ' ')
      .replace(/\*+/g, '')
      .replace(/#{1,6}/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\n{2,}/g, '. ')
      .replace(/\n/g, ' ')
      .trim();
  };

  const getRelativeTime = (ts) => {
    if (!ts) return '';
    const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
    if (diff < 10) return 'just now';
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    toast.success('Copied to clipboard', {
      style: {
        borderRadius: '12px',
        background: '#1e293b',
        color: '#fff',
        fontSize: '12px',
        fontWeight: 'bold',
      },
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const speakText = (rawText, langHint) => {
    const speechText = stripMarkdown(rawText);
    const utterance = new SpeechSynthesisUtterance(speechText);
    const voices = window.speechSynthesis.getVoices();
    const preference = settings?.voicePreference || 'male';

    if (langHint) {
      const langMap = {
        'Hindi': 'hi-IN', 'Telugu': 'te-IN', 'Tamil': 'ta-IN', 'Kannada': 'kn-IN',
        'Malayalam': 'ml-IN', 'Bengali': 'bn-IN', 'Marathi': 'mr-IN', 'Gujarati': 'gu-IN',
        'Spanish': 'es-ES', 'French': 'fr-FR', 'German': 'de-DE', 'Japanese': 'ja-JP'
      };
      const langCode = langMap[langHint] || 'en-US';
      const matchedVoice = voices.find(v => v.lang === langCode) ||
                           voices.find(v => v.lang.startsWith(langCode.split('-')[0]));
      if (matchedVoice) {
        utterance.lang = langCode;
        utterance.voice = matchedVoice;
      } else {
        utterance.lang = 'en-US';
      }
    } else {
      const selectedVoice = voices.find(v =>
        preference === 'female'
          ? (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('samantha'))
          : (v.name.toLowerCase().includes('male') || v.name.toLowerCase().includes('david') || v.name.toLowerCase().includes('alex'))
      );
      if (selectedVoice) utterance.voice = selectedVoice;
    }

    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
  };

  const handleSpeak = (textToSpeak, langHint) => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    let speechText = textToSpeak || (content ? content.split('FOLLOWUP:')[0] : '');
    if (!textToSpeak) {
      speechText = speechText.replace(/\[CONTEXT_START\][\s\S]*?\[CONTEXT_END\]/, '').trim();
    }
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.onvoiceschanged = null;
        speakText(speechText, langHint);
      };
      window.speechSynthesis.getVoices();
    } else {
      speakText(speechText, langHint);
    }
  };

  const handleTranslate = async (lang) => {
    const selectedText = searchState.selection;
    if (!selectedText) return;
    setSearchState(prev => ({ ...prev, show: false }));
    setTranslatingLang(lang);
    setActiveTab(lang);
    setIsTranslating(true);
    try {
      await onTranslate(selectedText, lang);
    } finally {
      setTranslatingLang(null);
      setIsTranslating(false);
    }
  };

  const handleSaveEdit = () => {
    if (editText.trim() && editText !== content) {
      onEdit(index, editText.trim());
    }
    setIsEditing(false);
  };

  const executeSearch = async () => {
    if (!searchState.query.trim()) return;
    setSearchState(prev => ({ ...prev, isSearching: true }));
    try {
      await onContextSearch(id || _id, searchState.selection, searchState.query);
      setSearchState(prev => ({ ...prev, show: false, isSearching: false }));
    } catch (error) {
      setSearchState(prev => ({ ...prev, isSearching: false }));
    }
  };

  const handleContextMenu = (e) => {
    if (isUser) return;
    const selection = window.getSelection().toString().trim();
    if (selection) {
      e.preventDefault();
      setSearchState({ ...searchState, show: true, x: e.clientX, y: e.clientY, selection, query: '', mode: 'search' });
    }
  };

  if (!content) return null;

  let displayContent = content.split('FOLLOWUP:')[0];
  displayContent = displayContent.replace(/\[CONTEXT_START\][\s\S]*?\[CONTEXT_END\]/, '').trim();

  const translationList = translations || [];
  const activeTranslation = translationList.find(t => t.language === activeTab);
  const loadingTabLang = isTranslating ? translatingLang : null;
  const tabLangs = [
    ...translationList.map(t => t.language),
    ...(loadingTabLang && !translationList.find(t => t.language === loadingTabLang) ? [loadingTabLang] : [])
  ];
  const showTabBar = tabLangs.length > 0 || isTranslating;
  const tabs = ['original', ...tabLangs];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ 
        type: "spring",
        stiffness: 260,
        damping: 20
      }}
      className="flex flex-col w-full mb-12 last:mb-2 group/msg"
    >
      <div className={clsx('flex w-full items-start gap-4 max-w-4xl', isUser ? 'justify-end ml-auto' : 'flex-row')}>

        {/* Avatar - Only for AI */}
        {!isUser && (
          <div className="h-8 w-8 flex-shrink-0 bg-rag-blue-light dark:bg-primary-500/20 text-rag-blue dark:text-primary-500 rounded-lg flex items-center justify-center border border-blue-200 dark:border-primary-500/30 shadow-sm">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
            </svg>
          </div>
        )}

        {/* Content Container */}
        <div className={clsx('flex flex-col min-w-0 flex-1', isUser ? 'items-end' : 'items-start')}>
          {isUser && quotedContext && (
            <motion.div 
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-2 max-w-[90%] px-4 py-2 bg-rag-blue/10 dark:bg-primary-500/10 backdrop-blur-md rounded-2xl border-r-2 border-rag-blue/50 dark:border-primary-500/50 text-[11px] text-rag-blue dark:text-primary-400 italic shadow-sm"
            >
              "{quotedContext}"
            </motion.div>
          )}

          <div
            onContextMenu={handleContextMenu}
            className={clsx(
              'relative rounded-2xl transition-all duration-200 cursor-pointer',
              isUser 
                ? 'max-w-2xl bg-rag-blue dark:bg-primary-500 text-white px-6 py-3 shadow-lg rounded-tr-none'
                : 'max-w-[85%] bg-white dark:bg-slate-900 text-rag-text-primary dark:text-slate-300 leading-relaxed space-y-4 px-6 py-5 border border-rag-border dark:border-primary-500/10 shadow-sm rounded-tl-none'
            )}
            onClick={() => setShowActions(!showActions)}
          >
            {/* Floating Quick Actions Bar - Above Bubble */}
            <AnimatePresence>
              {showActions && !isEditing && (
                <>
                  <div 
                    className="fixed inset-0 z-20 cursor-default" 
                    onClick={(e) => { e.stopPropagation(); setShowActions(false); }} 
                  />
                  <motion.div 
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    className={clsx(
                      'absolute -bottom-11 right-0 z-30 flex items-center gap-1.5 px-2 py-1.5',
                      'bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-rag-border dark:border-primary-500/20 shadow-premium rounded-xl'
                    )}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isUser ? (
                      <button onClick={(e) => { e.stopPropagation(); setIsEditing(true); setEditText(content); }} className="p-1.5 hover:bg-rag-blue-light dark:hover:bg-primary-500/10 rounded-lg transition-colors text-gray-500 dark:text-slate-400 hover:text-rag-blue dark:hover:text-primary-500 cursor-pointer" title="Edit message"><Edit3 size={14} /></button>
                    ) : (
                      <>
                        <button onClick={(e) => { e.stopPropagation(); handleSpeak(); }} className="p-1.5 hover:bg-rag-blue-light dark:hover:bg-primary-500/10 rounded-lg transition-colors text-gray-500 dark:text-slate-400 hover:text-rag-blue dark:hover:text-primary-500 cursor-pointer" title="Listen">
                          {isSpeaking ? <Square size={14} className="text-red-500 fill-current" /> : <Volume2 size={14} />}
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); onFeedback && onFeedback(content, feedback === 'up' ? null : 'up'); }} className={clsx('p-1.5 rounded-lg transition-all cursor-pointer', feedback === 'up' ? 'text-rag-blue dark:text-emerald-500' : 'text-gray-500 hover:text-rag-blue dark:hover:text-primary-500')} title="Helpful"><ThumbsUp size={14} fill={feedback === 'up' ? 'currentColor' : 'none'} /></button>
                        <button onClick={(e) => { e.stopPropagation(); onFeedback && onFeedback(content, feedback === 'down' ? null : 'down'); }} className={clsx('p-1.5 rounded-lg transition-all cursor-pointer', feedback === 'down' ? 'text-red-500' : 'text-gray-500 hover:text-red-500')} title="Not helpful"><ThumbsDown size={14} fill={feedback === 'down' ? 'currentColor' : 'none'} /></button>
                      </>
                    )}
                    <button onClick={(e) => { e.stopPropagation(); handleCopy(); }} className="p-1.5 hover:bg-rag-blue-light dark:hover:bg-primary-500/10 rounded-lg transition-colors text-gray-500 dark:text-slate-400 hover:text-rag-blue dark:hover:text-primary-500 cursor-pointer" title="Copy">
                      {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>


            {isEditing ? (
              <div className="flex flex-col gap-4">
                <textarea
                  autoFocus
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  className="w-full bg-white dark:bg-primary-950 text-primary-900 dark:text-primary-50 rounded-2xl p-4 text-[15px] leading-relaxed outline-none border border-primary-500/30 shadow-inner min-h-[120px]"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSaveEdit(); }
                    if (e.key === 'Escape') setIsEditing(false);
                  }}
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => setIsEditing(false)} className="px-4 py-2 text-sm font-bold text-rag-text-secondary hover:text-rag-text-primary transition-colors cursor-pointer">Cancel</button>
                  <button onClick={handleSaveEdit} disabled={!editText.trim() || editText === content} className="px-5 py-2.5 bg-rag-blue text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-blue-700 transition-all shadow-lg active:scale-95 disabled:opacity-50 cursor-pointer">Save Changes</button>
                </div>
              </div>
            ) : (
              <>
                {showTabBar && (
                  <div className="flex gap-2 flex-wrap mb-4 -mx-1">
                    {tabs.map(tab => (
                      <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={clsx(
                          'px-3.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border cursor-pointer',
                          activeTab === tab
                            ? 'bg-rag-blue text-white border-rag-blue shadow-md'
                            : 'text-rag-text-secondary dark:text-slate-400 border-rag-border dark:border-primary-500/20 hover:border-rag-blue/50'
                        )}
                      >
                        {tab}
                        {tab === translatingLang && isTranslating && <Loader2 size={10} className="animate-spin ml-2 inline" />}
                      </button>
                    ))}
                  </div>
                )}

                <div className="prose prose-sm max-w-none font-sans text-base leading-relaxed break-words">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      table({node, children, ...props}) {
                        return (
                          <div className="bg-white dark:bg-primary-500/5 border border-rag-border dark:border-primary-500/20 rounded-xl overflow-hidden shadow-sm my-4">
                            <table {...props} className="w-full text-left text-sm m-0 border-collapse">
                              {children}
                            </table>
                          </div>
                        )
                      },
                      thead({node, children, ...props}) {
                        return (
                          <thead {...props} className="bg-gray-50 dark:bg-primary-500/10 text-gray-400 dark:text-primary-500 font-bold uppercase tracking-wider">
                            {children}
                          </thead>
                        )
                      },
                      th({node, children, ...props}) {
                        return <th {...props} className="px-6 py-3 border-b border-rag-border dark:border-primary-500/10 border-0 m-0">{children}</th>
                      },
                      tbody({node, children, ...props}) {
                        return <tbody {...props} className="divide-y divide-rag-border dark:divide-primary-500/10 text-gray-700 dark:text-slate-300">{children}</tbody>
                      },
                      td({node, children, ...props}) {
                        // Check if children contain +/- to color code like the mockup
                        const textContent = String(children);
                        const isPositive = textContent.includes('+');
                        const isNegative = textContent.includes('-');
                        const className = clsx(
                          "px-6 py-4 border-0 m-0",
                          (isPositive || isNegative) && "font-bold",
                          isPositive && "text-green-600 dark:text-emerald-500",
                          isNegative && "text-red-600 dark:text-red-400"
                        );
                        return <td {...props} className={className}>{children}</td>
                      },
                      code({node, inline, className, children, ...props}) {
                        const match = /language-(\w+)/.exec(className || '');
                        const codeString = String(children).replace(/\n$/, '');
                        if (!inline && match) {
                          return (
                            <div className="relative group/code my-6 shadow-md rounded-xl overflow-hidden border border-gray-200 dark:border-primary-500/20">
                              <div className="flex justify-between items-center bg-gray-100 dark:bg-slate-900 text-gray-500 dark:text-slate-400 text-xs font-bold uppercase tracking-widest px-5 py-2 border-b border-gray-200 dark:border-primary-500/20">
                                <span>{match[1]}</span>
                                <button onClick={() => navigator.clipboard.writeText(codeString)} className="hover:text-rag-blue dark:hover:text-primary-500 transition-colors cursor-pointer"><Copy size={12} /></button>
                              </div>
                              <SyntaxHighlighter {...props} children={codeString} style={vscDarkPlus} language={match[1]} PreTag="div" className="!mt-0 !p-5 !text-[13px] !leading-relaxed" />
                            </div>
                          );
                        }
                        return (
                          <code {...props} className="bg-gray-100 dark:bg-primary-500/10 px-2 py-0.5 rounded-md text-gray-700 dark:text-primary-400 font-mono text-[13px] border border-gray-200 dark:border-transparent">
                            {children}
                          </code>
                        );
                      }
                    }}
                  >
                    {activeTab === 'original' ? displayContent : (activeTranslation?.translatedText || '...')}
                  </ReactMarkdown>
                </div>

                {/* Sub-components: Search results, Sources, etc. */}
                <AnimatePresence>
                  {contextSearches?.length > 0 && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-6 pt-5 border-t border-rag-border dark:border-primary-500/10 space-y-4">
                      <div className="flex items-center gap-2 text-[10px] font-bold text-rag-text-secondary dark:text-slate-500 uppercase tracking-widest"><MessageSquare size={12} /> Context Search</div>
                      {contextSearches.map((res, idx) => (
                        <div key={idx} className="bg-gray-50/50 dark:bg-celestial-950/30 border border-rag-border dark:border-primary-500/10 rounded-2xl p-4 shadow-sm group/res transition-all hover:bg-white dark:hover:bg-celestial-900/50">
                          <div className="text-[14px] font-bold text-rag-text-primary dark:text-slate-100 mb-2">Q: {res.query}</div>
                          <div className="text-[13px] text-rag-text-secondary dark:text-slate-400 leading-relaxed">{res.answer}</div>
                          {res.source && <div className="mt-3 text-[10px] font-bold text-rag-blue dark:text-primary-500 uppercase">Source: {res.source}</div>}
                        </div>
                      ))}
                    </motion.div>
                  )}

                  {sources?.length > 0 && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                        <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                          <path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04c-.127.394-.197.806-.197 1.232 0 1.958.42 3.818 1.182 5.495.762 1.677 1.815 3.167 3.09 4.385A11.966 11.966 0 0012 21a11.966 11.966 0 005.545-3.899c1.275-1.218 2.328-2.708 3.09-4.385.762-1.677 1.182-3.41 1.182-5.495 0-.426-.07-.838-.197-1.232z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                        </svg>
                        Evidence Base
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {sources.map((s, idx) => (
                          <div key={idx} className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 dark:bg-slate-800/50 border border-rag-border dark:border-slate-700/50 rounded-lg text-xs text-gray-600 dark:text-slate-300 font-medium hover:border-primary-500/50 cursor-pointer transition-colors">
                            <svg className="h-3.5 w-3.5 text-gray-400 dark:text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                              <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                            </svg>
                            [Doc: {s}]
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>
          <div className={clsx('mt-2 flex items-center gap-2 text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest', isUser ? 'text-right pr-2' : 'text-left pl-2')}>
            {getRelativeTime(timestamp)}
            {feedback && (
              <span className={clsx("flex items-center gap-1", feedback === 'up' ? "text-emerald-500" : "text-red-500")}>
                {feedback === 'up' ? <ThumbsUp size={10} fill="currentColor" /> : <ThumbsDown size={10} fill="currentColor" />}
              </span>
            )}
          </div>

          {/* Follow-up Suggestions */}
          {!isEditing && !isUser && followups?.length > 0 && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mt-2 flex items-center gap-4 pt-2"
            >
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
                <span className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest flex-shrink-0 mr-2">Suggestions:</span>
                {followups.map((q, idx) => (
                  <button 
                    key={idx}
                    onClick={() => onFollowupClick(q)}
                    className="flex-shrink-0 px-3 py-1.5 border border-rag-border dark:border-primary-500/20 bg-white dark:bg-primary-500/5 rounded-full text-xs font-medium text-rag-text-secondary dark:text-primary-400 hover:bg-gray-50 dark:hover:bg-primary-500/10 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </motion.div>
          )}


        </div>
      </div>

      {/* Selection Search Popup */}
      <AnimatePresence>
        {searchState.show && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 10 }}
            className="fixed z-[100] bg-white dark:bg-slate-900 border border-rag-border dark:border-primary-500/20 shadow-2xl p-5 flex flex-col gap-4 min-w-[320px] max-w-[400px] rounded-[24px]"
            style={{ 
              top: Math.min(searchState.y + 16, window.innerHeight - 300), 
              left: Math.min(searchState.x, window.innerWidth - 340) 
            }}
          >
            <div className="flex items-center gap-2 border-b border-rag-border dark:border-primary-500/10 pb-3">
              <button onClick={() => setSearchState(prev => ({ ...prev, mode: 'search' }))} className={clsx('flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer', searchState.mode === 'search' ? 'bg-rag-blue text-white shadow-lg' : 'text-rag-text-secondary dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800')}>Expert Analysis</button>
              <button onClick={() => setSearchState(prev => ({ ...prev, mode: 'translate' }))} className={clsx('flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer', searchState.mode === 'translate' ? 'bg-blue-600 text-white shadow-lg' : 'text-rag-text-secondary dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800')}>Translate Selection</button>
              <button onClick={() => setSearchState(prev => ({ ...prev, show: false }))} className="p-2 text-rag-text-secondary hover:text-red-500 cursor-pointer"><X size={18} /></button>
            </div>

            {searchState.mode === 'search' ? (
              <div className="relative">
                <input autoFocus type="text" value={searchState.query} onChange={(e) => setSearchState(prev => ({ ...prev, query: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && executeSearch()} placeholder="Dig deeper into this..." className="w-full bg-white dark:bg-celestial-950 border border-rag-border dark:border-primary-500/20 rounded-2xl px-5 py-3.5 text-sm outline-none focus:ring-2 focus:ring-rag-blue/20" />
                <button onClick={executeSearch} disabled={searchState.isSearching || !searchState.query.trim()} className="absolute right-3 top-1/2 -translate-y-1/2 text-rag-blue dark:text-primary-400 disabled:opacity-50">{searchState.isSearching ? <Loader2 size={18} className="animate-spin" /> : <Search size={20} />}</button>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                {['Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Bengali', 'Marathi', 'Gujarati', 'Spanish', 'French', 'German', 'Japanese'].map(lang => (
                  <button key={lang} onClick={() => handleTranslate(lang)} className="px-2 py-2.5 text-[10px] font-bold text-center text-rag-text-secondary dark:text-slate-400 hover:bg-rag-blue hover:text-white rounded-xl transition-all border border-rag-border dark:border-primary-500/10 cursor-pointer">{lang}</button>
                ))}
              </div>
            )}

            <div className="px-4 py-3 bg-gray-50 dark:bg-celestial-900/40 rounded-2xl border border-rag-border dark:border-primary-500/10">
              <span className="text-[9px] font-black text-gray-400 dark:text-slate-500 uppercase tracking-widest block mb-2">Selection</span>
              <div className="max-h-[80px] overflow-y-auto text-[11px] text-rag-text-secondary dark:text-slate-300 italic leading-relaxed">"{searchState.selection}"</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>

  );
}
