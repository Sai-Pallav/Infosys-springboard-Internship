import { User, Bot, Copy, Check, Volume2, Square, Sparkles, ThumbsUp, ThumbsDown, Languages, Globe, Search, X, MessageSquare, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { clsx } from 'clsx';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import toast from 'react-hot-toast';

export default function MessageBubble({ id, _id, role, content, sources, followups, onFollowupClick, settings, onTranslate, onContextSearch, onFeedback, feedback, translation, contextSearches, quotedContext }) {
  const isUser = role === 'user';
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  // Selection Search State
  const [searchState, setSearchState] = useState({
    show: false,
    x: 0,
    y: 0,
    selection: '',
    query: '',
    isSearching: false,
    mode: 'search' // 'search' or 'translate'
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSpeak = () => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      let speechText = content.split("FOLLOWUP:")[0];
      speechText = speechText.replace(/\[CONTEXT_START\][\s\S]*?\[CONTEXT_END\]/, '').trim();
      const utterance = new SpeechSynthesisUtterance(speechText);
      
      const voices = window.speechSynthesis.getVoices();
      const preference = settings?.voicePreference || 'male';
      
      let selectedVoice = voices.find(v => 
        preference === 'female' 
          ? (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('zira'))
          : (v.name.toLowerCase().includes('male') || v.name.toLowerCase().includes('david'))
      );
      
      if (selectedVoice) utterance.voice = selectedVoice;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
      setIsSpeaking(true);
    }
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
      setSearchState({
        ...searchState,
        show: true,
        x: e.clientX,
        y: e.clientY,
        selection: selection,
        query: '',
        mode: 'search'
      });
    }
  };

  let displayContent = content.split("FOLLOWUP:")[0];
  displayContent = displayContent.replace(/\[CONTEXT_START\][\s\S]*?\[CONTEXT_END\]/, '').trim();

  return (
    <div className={clsx("flex w-full mb-8 animate-slide-up", isUser ? "justify-end" : "justify-start")}>
      <div className={clsx(
        "flex max-w-[88%] md:max-w-[80%] gap-3 md:gap-4",
        isUser ? "flex-row-reverse" : "flex-row"
      )}>
        <div className={clsx(
          "w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center flex-shrink-0 mt-1 shadow-md",
          isUser ? "bg-gradient-to-br from-gray-700 to-gray-900 text-white" : "bg-gradient-to-br from-emerald-500 to-emerald-700 text-white"
        )}>
          {isUser ? <User size={18} className="md:w-5 md:h-5" /> : <Bot size={18} className="md:w-5 md:h-5" />}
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
              "relative px-5 py-4 shadow-sm text-[15px] leading-relaxed group transition-all",
              isUser 
                ? "bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-[24px] rounded-tr-[8px]" 
                : "bg-white dark:bg-surface-darker border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 rounded-[24px] rounded-tl-[8px] hover:shadow-md"
            )}
          >
            {!isUser && (
              <>
                <div className="absolute -top-3 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg rounded-lg p-1 z-10">
                  <button onClick={handleSpeak} className="p-1.5 text-gray-500 hover:text-emerald-500 rounded-md transition-colors" title="Read aloud">
                    {isSpeaking ? <Square size={14} className="text-red-500 fill-current" /> : <Volume2 size={14} />}
                  </button>
                  <button onClick={handleCopy} className="p-1.5 text-gray-500 hover:text-blue-500 rounded-md transition-colors" title="Copy message">
                    {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  </button>
                </div>

                <div className="absolute -bottom-3 -right-2 flex items-center gap-1 bg-white/90 dark:bg-surface-darker/90 backdrop-blur-md border border-gray-200 dark:border-gray-700 rounded-lg p-0.5 shadow-sm opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0 z-10">
                  <button 
                    onClick={() => onFeedback && onFeedback(content, feedback === 'up' ? null : 'up')}
                    className={clsx("p-1 rounded-md transition-colors", feedback === 'up' ? "text-emerald-500 bg-emerald-500/10" : "text-gray-400 hover:text-emerald-500")}
                  >
                    <ThumbsUp size={12} fill={feedback === 'up' ? "currentColor" : "none"} />
                  </button>
                  <button 
                    onClick={() => onFeedback && onFeedback(content, feedback === 'down' ? null : 'down')}
                    className={clsx("p-1 rounded-md transition-colors", feedback === 'down' ? "text-red-500 bg-red-500/10" : "text-gray-400 hover:text-red-500")}
                  >
                    <ThumbsDown size={12} fill={feedback === 'down' ? "currentColor" : "none"} />
                  </button>
                </div>
              </>
            )}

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
                {translation && !showOriginal ? translation.text : displayContent}
              </ReactMarkdown>
            </div>
          </div>

          {contextSearches && contextSearches.length > 0 && (
            <div className="mt-4 space-y-3 pt-3 border-t border-gray-200 dark:border-gray-700">
              {contextSearches.map((res, idx) => (
                <div key={idx} className="bg-emerald-50/30 dark:bg-emerald-900/10 border border-emerald-100/50 dark:border-emerald-800/20 rounded-xl p-3 shadow-sm">
                  <div className="flex items-center justify-between mb-2 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
                    <span className="flex items-center gap-2"><MessageSquare size={12} /> Selection Focus</span>
                    {res.source && <span className="bg-emerald-500/10 px-2 py-0.5 rounded-full">{res.source}</span>}
                  </div>
                  <div className="text-[13px] font-medium text-gray-800 dark:text-gray-200 mb-1">Q: {res.query}</div>
                  <div className="text-[13px] text-gray-600 dark:text-gray-400 leading-relaxed bg-white/50 dark:bg-black/20 p-2 rounded-lg">{res.answer}</div>
                </div>
              ))}
            </div>
          )}

          {sources && sources.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-1 px-1">
              {sources.map((s, idx) => (
                <span key={idx} className="text-xs bg-gray-50 dark:bg-surface-dark font-medium text-gray-600 dark:text-gray-400 px-3 py-1.5 rounded-full border border-gray-300 dark:border-gray-700">
                  <div className="w-1 h-1 rounded-full bg-emerald-500 inline-block mr-1.5" />{s}
                </span>
              ))}
            </div>
          )}

          {followups && followups.length > 0 && (
            <div className="flex flex-col gap-2 mt-4 px-1">
              <span className="text-[11px] text-gray-400 font-semibold uppercase tracking-wider">Suggested</span>
              <div className="flex flex-wrap gap-2">
                {followups.map((q, idx) => (
                  <button key={idx} onClick={() => onFollowupClick(q)} className="text-[13px] font-medium bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/10 dark:hover:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 px-3.5 py-2 rounded-xl transition-all border border-emerald-300/50 dark:border-emerald-700/50">
                    {q} →
                  </button>
                ))}
              </div>
            </div>
          )}
          <span className="text-[10px] text-gray-400 font-medium px-1 mt-1">
            {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </div>

      {searchState.show && (
        <div 
          className="fixed z-[100] bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl border border-gray-300 dark:border-gray-600 shadow-2xl rounded-2xl p-4 flex flex-col gap-4 animate-in zoom-in-95 min-w-[340px] max-w-[400px]"
          style={{ 
            top: Math.min(searchState.y + 12, window.innerHeight - 260), 
            left: Math.min(searchState.x, window.innerWidth - 360) 
          }}
        >
          <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-600 pb-3">
             <button onClick={() => setSearchState(prev => ({ ...prev, mode: 'search' }))} className={clsx("flex-1 py-1.5 rounded-lg text-xs font-bold uppercase transition-all", searchState.mode === 'search' ? "bg-emerald-500 text-white shadow-lg" : "text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700")}>
                Search
             </button>
             <button onClick={() => setSearchState(prev => ({ ...prev, mode: 'translate' }))} className={clsx("flex-1 py-1.5 rounded-lg text-xs font-bold uppercase transition-all", searchState.mode === 'translate' ? "bg-indigo-500 text-white shadow-lg" : "text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700")}>
                Translate
             </button>
             <button onClick={() => setSearchState(prev => ({ ...prev, show: false }))} className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"><X size={16}/></button>
          </div>
          {searchState.mode === 'search' ? (
            <div className="relative">
              <input autoFocus type="text" value={searchState.query} onChange={(e) => setSearchState(prev => ({ ...prev, query: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && executeSearch()} placeholder="Ask about this selection..." className="w-full bg-gray-50 dark:bg-gray-900 border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500/30 outline-none" />
              <button onClick={executeSearch} disabled={searchState.isSearching || !searchState.query.trim()} className="absolute right-2 top-2 p-2 text-emerald-500 disabled:opacity-50">{searchState.isSearching ? <Loader2 size={16} className="animate-spin" /> : <Search size={18} />}</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
              {['Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Bengali', 'Marathi', 'Gujarati', 'Spanish', 'French', 'German', 'Japanese'].map(lang => (
                <button key={lang} onClick={async () => { setSearchState(prev => ({ ...prev, show: false })); await onTranslate(content, lang); }} className="px-3 py-2 text-xs text-left font-medium text-gray-600 dark:text-gray-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg">{lang}</button>
              ))}
            </div>
          )}
          <div className="px-3 py-2 bg-gray-50 dark:bg-black/20 rounded-lg text-[10px] text-gray-400 italic line-clamp-1">Selection: "{searchState.selection}"</div>
        </div>
      )}
    </div>
  );
}
