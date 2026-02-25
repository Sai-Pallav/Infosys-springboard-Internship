import { User, Bot, Copy, Check, Volume2, Square, ThumbsUp, ThumbsDown, Globe, Search, X, MessageSquare, Loader2, Zap, Sparkles, Pencil } from 'lucide-react';
import { useState } from 'react';
import { clsx } from 'clsx';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import toast from 'react-hot-toast';

export default function MessageBubble({ id, _id, index, role, content, sources, followups, onFollowupClick, settings, onTranslate, onContextSearch, onFeedback, feedback, translations, contextSearches, quotedContext, timestamp, from_database, needsFallback, onProceed, onEdit }) {
  const isUser = role === 'user';
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatingLang, setTranslatingLang] = useState(null);
  const [isFeedbackHovered, setIsFeedbackHovered] = useState(false);
  // "original" or a language name e.g. "Hindi"
  const [activeTab, setActiveTab] = useState('original');
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(content);

  // Selection Search State
  const [searchState, setSearchState] = useState({
    show: false,
    x: 0,
    y: 0,
    selection: '',
    query: '',
    isSearching: false,
    mode: 'search'
  });

  // ── Markdown stripper for TTS ───────────────────────────────────────────────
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

  // ── Relative Timestamp ──────────────────────────────────────────────────────
  const getRelativeTime = (ts) => {
    if (!ts) return '';
    const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
    if (diff < 10) return 'just now';
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  // ── Clipboard ───────────────────────────────────────────────────────────────
  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    if (!settings?.darkMode) {
      toast.success('Copied to clipboard!');
    }
    setTimeout(() => setCopied(false), 2000);
  };

  // ── Speech synthesis ────────────────────────────────────────────────────────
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
        if (!settings?.darkMode) {
          toast(`No ${langHint} voice on this device. Reading in English.`, { icon: '🔊', duration: 3000 });
        }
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
    let speechText = textToSpeak || (content ? content.split('FOLLOWUP:')[0] : ''); // Guard content before .split()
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

  // ── Translation ─────────────────────────────────────────────────────────────
  // Translates the currently selected text (from the context menu selection)
  const handleTranslate = async (lang) => {
    const selectedText = searchState.selection;
    if (!selectedText) return;
    setSearchState(prev => ({ ...prev, show: false }));
    // Immediately open the new tab and show loading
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

  // ── Selection search ────────────────────────────────────────────────────────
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

  // Derived data
  const translationList = translations || [];
  const activeTranslation = translationList.find(t => t.language === activeTab);
  // Include the currently-loading language as a tab even before data arrives
  const loadingTabLang = isTranslating ? translatingLang : null;
  const tabLangs = [
    ...translationList.map(t => t.language),
    ...(loadingTabLang && !translationList.find(t => t.language === loadingTabLang) ? [loadingTabLang] : [])
  ];
  const showTabBar = tabLangs.length > 0 || isTranslating;
  const tabs = ['original', ...tabLangs];

  return (
    <div className="flex flex-col w-full mb-10 animate-slide-up">
      <div className={clsx('flex w-full', isUser ? 'justify-end' : 'justify-start')}>
        <div className={clsx('flex max-w-[88%] md:max-w-[80%] gap-3 md:gap-4', isUser ? 'flex-row-reverse' : 'flex-row')}>
        <div className={clsx(
          'w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center flex-shrink-0 mt-1 shadow-md',
          isUser ? 'bg-gradient-to-br from-gray-700 to-gray-900 text-white' : 'bg-gradient-to-br from-emerald-500 to-emerald-700 text-white'
        )}>
          {isUser ? <User size={18} className="md:w-5 md:h-5" /> : <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg>}
        </div>

        <div className="flex flex-col gap-1.5 min-w-0">
          {isUser && quotedContext && (
            <div className="self-end mb-1 max-w-[95%] animate-fade-in">
              <div className="bg-gray-100 dark:bg-gray-800/40 backdrop-blur-sm px-3 py-1.5 rounded-2xl rounded-tr-sm border-r-2 border-emerald-500/50 text-[11px] text-gray-500 dark:text-gray-400 italic leading-relaxed shadow-sm">
                {quotedContext}
              </div>
            </div>
          )}

          <div
            onContextMenu={handleContextMenu}
            className={clsx(
              'relative text-[15px] leading-relaxed group transition-all',
              isUser
                ? (isEditing 
                    ? 'bg-transparent text-white border-none shadow-none p-0' 
                    : 'bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-[24px] rounded-tr-[8px] px-5 py-4 shadow-sm')
                : 'bg-white dark:bg-surface-darker border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 rounded-[24px] rounded-tl-[8px] hover:shadow-md px-5 py-4 shadow-sm'
            )}
          >
            {isUser && !isEditing && (
              <div className="absolute -top-3.5 left-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-all translate-y-1 group-hover:translate-y-0 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm border border-gray-200 dark:border-gray-700 shadow-sm rounded-xl p-1 z-10">
                <button 
                  onClick={() => { setIsEditing(true); setEditText(content); }} 
                  className="p-1.5 text-gray-500 hover:text-emerald-500 rounded-lg transition-colors" 
                  title="Edit message"
                >
                  <Pencil size={14} />
                </button>
                <button 
                  onClick={handleCopy} 
                  className="p-1.5 text-gray-500 hover:text-blue-500 rounded-lg transition-colors" 
                  title="Copy message"
                >
                  {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                </button>
              </div>
            )}

            {isEditing ? (
              <div className="flex flex-col gap-3">
                <textarea
                  autoFocus
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  placeholder="Edit..."
                  className="w-full bg-black text-white rounded-2xl p-4 text-[15px] leading-relaxed focus:ring-0 outline-none resize-none min-h-[100px] border border-gray-700 shadow-inner"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSaveEdit(); }
                    if (e.key === 'Escape') setIsEditing(false);
                  }}
                />
                <div className="flex justify-end gap-2 px-1">
                  <button 
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-1.5 text-xs font-bold text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-all shadow-sm active:scale-95"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleSaveEdit}
                    disabled={!editText.trim() || editText === content}
                    className="px-5 py-2 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-white rounded-xl transition-all shadow-[0_4px_12px_rgba(16,185,129,0.3)] hover:shadow-[0_6px_20px_rgba(16,185,129,0.4)] ring-1 ring-emerald-400/50 active:scale-95 disabled:opacity-80 disabled:scale-100"
                  >
                    Save & Re-submit
                  </button>
                </div>
              </div>
            ) : (
              <>
                {!isUser && (
                  <>
                    {/* Top action bar */}
                    <div className="absolute -top-3 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg rounded-lg p-1 z-10">
                      <button onClick={() => handleSpeak()} className="p-1.5 text-gray-500 hover:text-emerald-500 rounded-md transition-colors" title="Read aloud (original)">
                        {isSpeaking ? <Square size={14} className="text-red-500 fill-current" /> : <Volume2 size={14} />}
                      </button>
                      <button onClick={handleCopy} className="p-1.5 text-gray-500 hover:text-blue-500 rounded-md transition-colors" title="Copy message">
                        {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                      </button>
                    </div>

                    {/* Feedback buttons */}
                    <div
                      onMouseEnter={() => setIsFeedbackHovered(true)}
                      onMouseLeave={() => setIsFeedbackHovered(false)}
                      className={clsx(
                        'absolute -bottom-3 -right-2 flex items-center gap-1 bg-white/90 dark:bg-surface-darker/90 backdrop-blur-md border border-gray-200 dark:border-gray-700 rounded-lg p-0.5 shadow-sm transition-all z-10',
                        feedback ? 'opacity-100 translate-y-0' : 'opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0'
                      )}
                    >
                      <button
                        onClick={() => onFeedback && onFeedback(content, feedback === 'up' ? null : 'up')}
                        className={clsx('p-1 rounded-md transition-all',
                          feedback === 'up' ? 'text-emerald-500 bg-emerald-500/10' : 'text-gray-400 hover:text-emerald-500',
                          feedback === 'down' && !isFeedbackHovered ? 'hidden' : ''
                        )}
                        title="Helpful"
                      >
                        <ThumbsUp size={12} fill={feedback === 'up' ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        onClick={() => onFeedback && onFeedback(content, feedback === 'down' ? null : 'down')}
                        className={clsx('p-1 rounded-md transition-all',
                          feedback === 'down' ? 'text-red-500 bg-red-500/10' : 'text-gray-400 hover:text-red-500',
                          feedback === 'up' && !isFeedbackHovered ? 'hidden' : ''
                        )}
                        title="Not helpful"
                      >
                        <ThumbsDown size={12} fill={feedback === 'down' ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </>
                )}

                {/* ── Tab bar (Original + one per translation) ── */}
                {showTabBar && (
                  <div className="flex gap-1 flex-wrap mb-3 -mx-1">
                    {tabs.map(tab => (
                      <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={clsx(
                          'flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide transition-all border',
                          activeTab === tab
                            ? (tab === 'original'
                                ? 'bg-gray-800 text-white border-gray-700 dark:bg-gray-200 dark:text-gray-900'
                                : 'bg-indigo-500 text-white border-indigo-400 shadow-sm shadow-indigo-500/30')
                            : 'text-gray-400 border-gray-200 dark:border-gray-700 hover:border-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                        )}
                      >
                        {tab !== 'original' && <Globe size={9} />}
                        {tab}
                        {tab === translatingLang && isTranslating && (
                          <Loader2 size={9} className="animate-spin ml-0.5" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {/* ── Content area ── */}
                {activeTab === 'original' && !activeTranslation ? (
                  <div className="prose prose-sm max-w-none dark:prose-invert break-words">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        code({node, inline, className, children, ...props}) {
                          const match = /language-(\w+)/.exec(className || '');
                          const codeString = String(children).replace(/\n$/, '');
                          if (!inline && match) {
                            return (
                              <div className="relative group/code mt-3 mb-5 shadow-lg rounded-lg overflow-hidden border border-gray-700 dark:border-gray-600">
                                <div className="flex justify-between items-center bg-[#18181b] text-gray-400 text-xs px-4 py-2 border-b border-gray-700 dark:border-gray-600">
                                  <span className="font-mono text-[11px] uppercase">{match[1]}</span>
                                </div>
                                <SyntaxHighlighter {...props} children={codeString} style={vscDarkPlus} language={match[1]} PreTag="div" className="!mt-0 !bg-[#09090b] !rounded-none !text-[13px]" />
                              </div>
                            );
                          }
                          return (
                            <code {...props} className="bg-emerald-500/10 dark:bg-emerald-500/20 px-1.5 py-0.5 rounded text-emerald-700 dark:text-emerald-300 font-mono text-[13px] border border-emerald-500/20">
                              {children}
                            </code>
                          );
                        }
                      }}
                    >
                      {displayContent}
                    </ReactMarkdown>
                  </div>
                ) : isTranslating && activeTab === translatingLang && !activeTranslation ? (
                  // Loading skeleton while first translation is in-flight for this tab
                  <div className="animate-pulse space-y-2 py-1">
                    <div className="mb-3 px-3 py-2 bg-indigo-50/60 dark:bg-indigo-900/20 border-l-2 border-indigo-400 rounded-r-lg">
                      <div className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest mb-1">Selected text</div>
                      <div className="text-[12px] text-gray-600 dark:text-gray-400 italic leading-relaxed">
                        {searchState.selection || '...'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <Globe size={10} className="text-indigo-400" />
                      <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">{activeTab}</span>
                    </div>
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-full w-4/5" />
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-full w-3/5" />
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-full w-2/3" />
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-full w-1/2" />
                  </div>
                ) : activeTranslation ? (
                  <div className="animate-fade-in">
                    {/* Original selected snippet */}
                    <div className="mb-3 px-3 py-2 bg-indigo-50/60 dark:bg-indigo-900/20 border-l-2 border-indigo-400 rounded-r-lg">
                      <div className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest mb-1">Selected text</div>
                      <div className="text-[12px] text-gray-600 dark:text-gray-400 italic leading-relaxed line-clamp-3">
                        {activeTranslation.selectedText}
                      </div>
                    </div>
                    {/* Translated text */}
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">
                        <Globe size={10} /> {activeTranslation.language}
                      </div>
                      <button
                        onClick={() => handleSpeak(activeTranslation.translatedText, activeTranslation.language)}
                        className="p-1 text-gray-400 hover:text-indigo-500 rounded transition-colors flex-shrink-0"
                        title={`Read in ${activeTranslation.language}`}
                      >
                        {isSpeaking ? <Square size={11} className="text-red-500 fill-current" /> : <Volume2 size={11} />}
                      </button>
                    </div>
                    <div className="text-[14px] text-gray-700 dark:text-gray-200 leading-relaxed">
                      {activeTranslation.translatedText}
                    </div>
                  </div>
                ) : null}

                {/* Context search results (Now inside the bubble) */}
                {contextSearches && contextSearches.length > 0 && (
                  <div className="mt-4 space-y-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-2 px-1 mb-1">
                      <MessageSquare size={11} className="text-emerald-500" />
                      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Context Focus</span>
                    </div>
                    {contextSearches.map((res, idx) => (
                      <div key={idx} className="bg-emerald-50/20 dark:bg-emerald-900/5 border border-emerald-100/30 dark:border-emerald-800/10 rounded-xl p-3 shadow-sm">
                        <div className="flex items-center justify-between mb-1.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
                          <span className="flex items-center gap-2">Selection Context</span>
                          {res.source && <span className="bg-emerald-500/10 px-2 py-0.5 rounded-full">{res.source}</span>}
                        </div>
                        <div className="text-[12px] font-semibold text-gray-800 dark:text-gray-200 mb-1.5">Q: {res.query}</div>
                        <div className="text-[12px] text-gray-600 dark:text-gray-400 leading-relaxed bg-white/40 dark:bg-black/20 p-2.5 rounded-lg border border-gray-50/50 dark:border-gray-800/30">{res.answer}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Sources - Citation chips (Now inside the bubble) */}
                {sources && sources.length > 0 && (
                  <div className="flex flex-col gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-gray-800 px-1 animate-fade-in">
                    <div className="flex items-center gap-1.5 mb-1 w-full">
                      <Globe size={10} className="text-gray-400" />
                      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Reference Sources</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {sources.map((s, idx) => (
                        <span key={idx} className="text-[10px] bg-gray-50 dark:bg-black/30 font-medium text-gray-600 dark:text-gray-400 px-2.5 py-1 rounded-full border border-gray-200 dark:border-gray-700 hover:border-emerald-500/30 transition-colors">
                          <div className="w-1 h-1 rounded-full bg-emerald-500 inline-block mr-1.5" />{s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {!isEditing && (
            <span className={`text-[10px] font-medium px-1 mt-1 ${isUser ? 'text-right self-end' : 'text-left'} text-gray-400`}>
              {getRelativeTime(timestamp)}
            </span>
          )}

          {/* Follow-up suggestions (Now OUTSIDE the bubble) */}
          {followups && followups.length > 0 && !needsFallback && !isEditing && !isUser && (
            <div className="mt-4 flex flex-col gap-3 animate-fade-in">
              <div className="flex items-center gap-2 px-1">
                <div className="h-[1px] flex-1 bg-gradient-to-r from-emerald-500/20 to-transparent" />
                <div className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-900/10 px-2 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-800/30">
                  <Sparkles size={10} className="text-emerald-500" />
                  <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-black uppercase tracking-[0.15em]">Suggestions</span>
                </div>
                <div className="h-[1px] flex-1" />
              </div>
              <div className="flex flex-wrap gap-2 px-1">
                {followups.map((q, idx) => (
                  <button 
                    key={idx} 
                    onClick={() => onFollowupClick(q)} 
                    className="group/btn relative overflow-hidden text-[12px] font-bold bg-white dark:bg-surface-darker hover:bg-emerald-500 hover:text-white dark:hover:bg-emerald-600 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-2xl transition-all border border-gray-200 dark:border-gray-700 hover:border-emerald-500 dark:hover:border-emerald-500 shadow-sm hover:shadow-emerald-500/20 active:scale-95 flex items-center gap-2 lg:gap-3"
                  >
                    <span className="relative z-10">{q}</span>
                    <span className="relative z-10 p-0.5 bg-emerald-500/10 group-hover/btn:bg-white/20 rounded ml-1 transition-colors">
                      <Zap size={10} className="text-emerald-500 group-hover/btn:text-white" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>

    {/* ── Outside Container (Only for Fallback/Proceed Flow) ── */}
    {!isUser && !isEditing && needsFallback && (
      <div className="ml-11 md:ml-14 mt-4 flex flex-col gap-5 max-w-[88%] md:max-w-[75%] animate-fade-in">
        <div className="p-5 bg-amber-500/5 border border-amber-500/20 rounded-[24px] shadow-sm">
          <div className="flex items-center gap-2 mb-3 text-amber-600 dark:text-amber-400">
            <Search size={16} />
            <span className="text-[11px] font-bold uppercase tracking-wider">DIDN'T FIND ANY INFORMATION.</span>
          </div>
          <p className="text-[13px] text-gray-600 dark:text-gray-400 mb-4 leading-relaxed">
            Would you like to expand the search to general knowledge or the web?
          </p>
          <div className="flex flex-wrap gap-2">
            <button 
              onClick={() => onProceed('ai')}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-500/20 active:scale-95"
            >
              <Zap size={14} />
              <span>Ask AI</span>
            </button>
            <button 
              onClick={() => onProceed('web')}
              className="flex items-center gap-2 px-5 py-2.5 bg-gray-800 hover:bg-gray-700 text-white dark:bg-gray-200 dark:hover:bg-gray-100 dark:text-gray-900 rounded-xl text-xs font-bold transition-all active:scale-95"
            >
              <Globe size={14} />
              <span>Search in Web</span>
            </button>
          </div>
        </div>
      </div>
    )}

      {/* ── Right-click context popup ── */}
      {searchState.show && (
        <div
          className="fixed z-[100] bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl border border-gray-300 dark:border-gray-600 shadow-2xl rounded-2xl p-4 flex flex-col gap-4 animate-in zoom-in-95 min-w-[340px] max-w-[400px]"
          style={{ top: Math.min(searchState.y + 12, window.innerHeight - 260), left: Math.min(searchState.x, window.innerWidth - 360) }}
        >
          <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-600 pb-3">
            <button onClick={() => setSearchState(prev => ({ ...prev, mode: 'search' }))} className={clsx('flex-1 py-1.5 rounded-lg text-xs font-bold uppercase transition-all', searchState.mode === 'search' ? 'bg-emerald-500 text-white shadow-lg' : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700')}>
              Search
            </button>
            <button onClick={() => setSearchState(prev => ({ ...prev, mode: 'translate' }))} className={clsx('flex-1 py-1.5 rounded-lg text-xs font-bold uppercase transition-all', searchState.mode === 'translate' ? 'bg-indigo-500 text-white shadow-lg' : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700')}>
              Translate
            </button>
            <button onClick={() => setSearchState(prev => ({ ...prev, show: false }))} className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"><X size={16} /></button>
          </div>

          {searchState.mode === 'search' ? (
            <div className="relative">
              <input autoFocus type="text" value={searchState.query} onChange={(e) => setSearchState(prev => ({ ...prev, query: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && executeSearch()} placeholder="Ask about this selection..." className="w-full bg-gray-50 dark:bg-gray-900 border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500/30 outline-none" />
              <button onClick={executeSearch} disabled={searchState.isSearching || !searchState.query.trim()} className="absolute right-2 top-2 p-2 text-emerald-500 disabled:opacity-50">{searchState.isSearching ? <Loader2 size={16} className="animate-spin" /> : <Search size={18} />}</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
              {['Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Bengali', 'Marathi', 'Gujarati', 'Spanish', 'French', 'German', 'Japanese'].map(lang => (
                <button key={lang} onClick={() => handleTranslate(lang)} className="px-3 py-2 text-xs text-left font-medium text-gray-600 dark:text-gray-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg">{lang}</button>
              ))}
            </div>
          )}

          <div className="px-3 py-2 bg-gray-50 dark:bg-black/20 rounded-lg">
            <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider block mb-1">Selected text</span>
            <div className="overflow-y-auto max-h-[60px] text-[11px] text-gray-500 dark:text-gray-400 italic leading-relaxed pr-1">
              {searchState.selection}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
