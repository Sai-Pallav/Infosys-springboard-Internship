import { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, Loader2, Mic, Download, Square, Share, Zap, Plus, Trash2, Sparkles, Link, Copy, Check } from 'lucide-react';
import MessageBubble from './MessageBubble';
import { clsx } from 'clsx';
import StatusIndicator from './StatusIndicator';

export default function ChatWindow({ messages, currentSessionId, onSendMessage, onFileUpload, onUrlIngest, isLoading, isSidebarOpen, onStopGeneration, settings, onTranslate, onContextSearch, onMessageFeedback, backendStatus }) {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const promptMenuRef = useRef(null);

  const scrollContainerRef = useRef(null);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [showPrompts, setShowPrompts] = useState(false);
  const [newPromptText, setNewPromptText] = useState('');
  const [isAddingPrompt, setIsAddingPrompt] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  
  const urlMenuRef = useRef(null);
  const shareDialogRef = useRef(null);
  const shareButtonRef = useRef(null);
  const attachButtonRef = useRef(null);
  const attachMenuRef = useRef(null);
  const promptButtonRef = useRef(null);

  const [promptTemplates, setPromptTemplates] = useState(() => {
    const saved = localStorage.getItem('rag_prompts');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse saved prompts", e);
      }
    }
    return [
      "Summarize the active documents in 3 bullet points.",
      "Extract all actionable tasks from the text.",
      "Rewrite my last message to be highly professional.",
      "Explain this topic to me like I am 5 years old.",
      "What are the main drawbacks or counter-arguments mentioned?"
    ];
  });

  const [promptUsage, setPromptUsage] = useState(() => {
    const saved = localStorage.getItem('rag_prompt_usage');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return {};
      }
    }
    return {};
  });

  // Determine top prompts across ALL templates (standard + custom)
  const topPrompts = Object.entries(promptUsage)
    .filter(([text]) => text.length > 5)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 4) // Show top 4 frequent ones
    .map(([text]) => text);

  const savePrompts = (newPrompts) => {
    setPromptTemplates(newPrompts);
    localStorage.setItem('rag_prompts', JSON.stringify(newPrompts));
  };

  const addPrompt = (e) => {
    e.preventDefault();
    if (newPromptText.trim()) {
      savePrompts([...promptTemplates, newPromptText.trim()]);
      setNewPromptText('');
      setIsAddingPrompt(false);
    }
  };

  const deletePrompt = (e, index) => {
    e.stopPropagation();
    const updated = promptTemplates.filter((_, i) => i !== index);
    savePrompts(updated);
  };

  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    setIsNearBottom(scrollHeight - scrollTop - clientHeight < 100);
  };

  useEffect(() => {
    // Initialize speech recognition
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      
      recognitionRef.current.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInput(prev => prev + (prev ? ' ' : '') + transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error', event.error);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListen = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  const scrollToBottom = () => {
    if (isNearBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showPrompts && 
          promptMenuRef.current && !promptMenuRef.current.contains(event.target) &&
          promptButtonRef.current && !promptButtonRef.current.contains(event.target)) {
        setShowPrompts(false);
      }
      if (showShareDialog && shareDialogRef.current && !shareDialogRef.current.contains(event.target) &&
          shareButtonRef.current && !shareButtonRef.current.contains(event.target)) {
        setShowShareDialog(false);
      }
      if (showUrlInput && 
          urlMenuRef.current && !urlMenuRef.current.contains(event.target)) {
        setShowUrlInput(false);
      }
      if (showAttachMenu &&
          attachMenuRef.current && !attachMenuRef.current.contains(event.target) &&
          attachButtonRef.current && !attachButtonRef.current.contains(event.target)) {
        setShowAttachMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showPrompts, showUrlInput, showAttachMenu, showShareDialog]);

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (!input.trim() || isLoading) return;
    
    // Update usage frequency for everything the user sends
    const trimmedInput = input.trim();
    if (trimmedInput.length > 5) {
      const newUsage = { ...promptUsage, [trimmedInput]: (promptUsage[trimmedInput] || 0) + 1 };
      setPromptUsage(newUsage);
      localStorage.setItem('rag_prompt_usage', JSON.stringify(newUsage));
    }

    onSendMessage(input);
    setInput('');
  };

  const handlePromptClick = (prompt) => {
    let finalPrompt = prompt;
    
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user');
    const lastAiResp = [...messages].reverse().find(m => m.role === 'assistant');

    // If it's a follow-up style template and there's history, make it more contextual
    if (messages.length > 0) {
      if (prompt.includes("Summarize") && !prompt.includes("specifically focusing")) {
        // Help RAG by being more specific about the request
        finalPrompt = "Please summarize the core information from the currently active documents in 3 concise bullet points.";
      } else if (prompt.includes("Rewrite my last message")) {
        if (lastAiResp) {
          finalPrompt = `Rewrite the previous response to be highly professional. \n\nReference response: "${lastAiResp.content.substring(0, 500)}..."`;
        } else if (lastUserMsg) {
          finalPrompt = `Rewrite the following message to be highly professional: "${lastUserMsg.content}"`;
        }
      }
    }

    // Update usage frequency immediately for the source prompt
    const newUsage = { ...promptUsage, [prompt]: (promptUsage[prompt] || 0) + 1 };
    setPromptUsage(newUsage);
    localStorage.setItem('rag_prompt_usage', JSON.stringify(newUsage));

    // USER REQUIREMENT: Extract clear 1-2 line context for UI display
    let quote = null;
    if (lastAiResp) {
      const contentForQuote = lastAiResp.content.split('FOLLOWUP:')[0].trim();
      const lines = contentForQuote.split('\n').filter(l => l.trim()).slice(0, 2);
      quote = lines.join(' ');
      if (quote.length > 120) quote = quote.substring(0, 117) + '...';
      
      // functionally prepend context for the AI if not already contextualized
      if (!finalPrompt.includes('Reference response:') && !finalPrompt.includes('Based on the previous response:')) {
        finalPrompt = `[CONTEXT_START]${contentForQuote.substring(0, 800)}...[CONTEXT_END]\n\nTask: ${finalPrompt}`;
      }
    }

    onSendMessage(finalPrompt, quote);
    setShowPrompts(false);
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      onFileUpload(file);
    }
  };

  const exportChat = () => {
    if (messages.length === 0) return;
    
    let mdContent = "# Chat Export\n\n";
    messages.forEach(msg => {
       const role = msg.role === 'user' ? '**You**' : '**AI Assistant**';
       mdContent += `${role}:\n${msg.content}\n\n`;
       if (msg.sources && msg.sources.length > 0) {
           mdContent += `*Sources: ${msg.sources.join(', ')}*\n\n`;
       }
       mdContent += "---\n\n";
    });

    const blob = new Blob([mdContent], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-export-${new Date().toISOString().split('T')[0]}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleShare = () => {
    if (!currentSessionId) return;
    setShowShareDialog(true);
  };

  return (
    <div className="flex-1 flex flex-col h-full relative bg-surface-light dark:bg-[#0a0a0a] transition-all duration-300">
      {/* Top Bar for Chat Window */}
      {messages.length > 0 && (
        <div className="absolute top-4 right-8 z-10 hidden lg:flex items-center gap-3">
           <div className="relative">
             <button 
               ref={shareButtonRef}
               onClick={handleShare}
               className="flex items-center gap-2 px-4 py-2 bg-white/80 dark:bg-surface-darker/80 backdrop-blur-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 rounded-xl shadow-lg shadow-black/5 hover:bg-white dark:hover:bg-surface-darker hover:text-emerald-500 dark:hover:text-emerald-400 transition-all font-semibold text-sm active:scale-95"
               title="Share Conversation"
             >
               <Share size={16} />
               Share
             </button>

             {showShareDialog && (
               <div 
                 ref={shareDialogRef}
                 className="absolute top-[calc(100%+10px)] right-0 w-80 bg-white/95 dark:bg-surface-darker/95 backdrop-blur-xl border border-gray-300 dark:border-gray-700 rounded-2xl shadow-2xl z-[100] p-4 transform transition-all animate-fade-in origin-top-right scale-100"
               >
                 <div className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3">Share Conversation</div>
                 <div className="space-y-3">
                   <div className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl">
                     <input 
                       type="text" 
                       readOnly
                       value={`${window.location.origin}/share/${currentSessionId}`}
                       className="flex-1 bg-transparent text-xs text-gray-600 dark:text-gray-300 outline-none truncate"
                     />
                     <button 
                       type="button"
                       onClick={() => {
                         const url = `${window.location.origin}/share/${currentSessionId}`;
                         navigator.clipboard.writeText(url);
                         setShareCopied(true);
                         setTimeout(() => setShareCopied(false), 2000);
                       }}
                       className="p-1.5 hover:bg-white dark:hover:bg-surface-darker rounded-lg transition-all text-emerald-500 active:scale-95"
                       title="Copy link"
                     >
                       {shareCopied ? <Check size={14} /> : <Copy size={14} />}
                     </button>
                   </div>
                   <div className="flex justify-end mt-1">
                     <button 
                       type="button"
                       onClick={() => setShowShareDialog(false)}
                       className="px-4 py-1.5 text-xs font-bold text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-center"
                     >
                       Close
                     </button>
                   </div>
                 </div>
               </div>
             )}
           </div>

           <button 
             onClick={exportChat}
             className="flex items-center gap-2 px-4 py-2 bg-white/80 dark:bg-surface-darker/80 backdrop-blur-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 rounded-xl shadow-lg shadow-black/5 hover:bg-white dark:hover:bg-surface-darker hover:text-emerald-500 dark:hover:text-emerald-400 transition-all font-semibold text-sm active:scale-95"
             title="Export Chat as Markdown"
           >
             <Download size={16} />
             Export
           </button>
        </div>
      )}

      {/* Messages Area */}
      <div 
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 space-y-6 scrollbar-hide"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-80 animate-fade-in">
            <div className="w-16 h-16 bg-gradient-to-br from-emerald-100 to-emerald-200 dark:from-emerald-900/30 dark:to-emerald-800/30 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-emerald-500/10">
              <Sparkles size={32} strokeWidth={1.5} />
            </div>
            <h3 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-400 mb-3 tracking-tight">How can I help you today?</h3>
            <p className="text-gray-500 dark:text-gray-400 max-w-sm leading-relaxed">
              Upload a document to analyze it, provide a URL for me to read, or simply ask me a question to get started.
            </p>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto flex flex-col justify-end min-h-full">
            <div className="space-y-6 lg:space-y-8 pb-4">
              {messages.map((msg, index) => (
                <MessageBubble 
                  key={msg.id || msg._id || index}
                  id={msg.id}
                  _id={msg._id}
                  role={msg.role}
                  content={msg.content}
                  sources={msg.sources}
                  followups={msg.followups}
                  onFollowupClick={onSendMessage}
                  settings={settings}
                  onTranslate={(selectedText, lang) => onTranslate(selectedText, lang, msg.content)}
                  onContextSearch={onContextSearch}
                  onFeedback={onMessageFeedback}
                  feedback={msg.feedback}
                  translations={msg.translations}
                  contextSearches={msg.contextSearches}
                  quotedContext={msg.quotedContext}
                />
              ))}
              {isLoading && (
                <div className="flex justify-start w-full animate-fade-in">
                   <div className="flex flex-row items-end gap-3 max-w-[85%]">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white shadow-md flex-shrink-0 animate-pulse">
                        <Loader2 size={16} className="animate-spin" />
                      </div>
                       <div className="bg-white dark:bg-surface-darker border border-gray-200 dark:border-gray-700 px-5 py-4 rounded-2xl rounded-bl-sm shadow-sm">
                        <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                          Processing your request
                          <span className="flex gap-0.5">
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{animationDelay: "0ms"}}></span>
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{animationDelay: "150ms"}}></span>
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{animationDelay: "300ms"}}></span>
                          </span>
                        </span>
                      </div>
                   </div>
                </div>
              )}
              <div ref={messagesEndRef} className="h-4" />
            </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 md:px-6 lg:px-8 pb-6 bg-gradient-to-t from-surface-light via-surface-light to-transparent dark:from-surface-darker dark:via-surface-darker dark:to-transparent pt-6">
        <div className="max-w-4xl mx-auto relative animate-fade-in shadow-xl dark:shadow-emerald-900/10 rounded-[20px] transition-all">
          {showPrompts && (
            <div 
              ref={promptMenuRef}
               className="absolute bottom-[calc(100%+12px)] left-0 w-72 bg-white/95 dark:bg-surface-darker/95 backdrop-blur-xl border border-gray-300 dark:border-gray-600 rounded-2xl shadow-2xl z-20 overflow-hidden transform transition-all dark:shadow-black/50"
            >
               <div className="flex items-center justify-between px-4 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest bg-gray-50/80 dark:bg-surface-darker border-b border-gray-200 dark:border-gray-700">
                <span>Prompt Library</span>
                <button
                  type="button"
                  onClick={() => setIsAddingPrompt(!isAddingPrompt)}
                  className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-md transition-all text-emerald-500 active:scale-95"
                  title="Add new prompt"
                >
                  <Plus size={16} strokeWidth={2.5} />
                </button>
              </div>
              
              {isAddingPrompt && (
                <div className="p-3 border-b border-gray-200 dark:border-gray-800 bg-emerald-50/50 dark:bg-emerald-900/10">
                  <form onSubmit={addPrompt} className="flex gap-2">
                    <input
                      type="text"
                      value={newPromptText}
                      onChange={(e) => setNewPromptText(e.target.value)}
                      placeholder="Enter new custom prompt..."
                       className="flex-1 text-sm px-3 py-2 bg-white dark:bg-gray-900 border border-emerald-300 dark:border-emerald-700 rounded-lg text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition-shadow placeholder:text-gray-400"
                      autoFocus
                    />
                    <button
                      type="submit"
                      disabled={!newPromptText.trim()}
                      className="px-3 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-500 disabled:opacity-50 transition-all shadow-sm active:scale-95"
                    >
                      Save
                    </button>
                  </form>
                </div>
              )}

              <ul className="max-h-80 overflow-y-auto scrollbar-hide">
                {topPrompts.length > 0 && (
                  <>
                     <div className="px-4 py-2 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest bg-gray-50/30 dark:bg-surface-darker/30 border-b border-gray-200 dark:border-gray-700 flex items-center gap-2">
                      <Sparkles size={10} className="text-amber-500" />
                      Frequently Used
                    </div>
                    {topPrompts.map((prompt, idx) => (
                       <li key={`top-${idx}`} className="group relative border-b border-gray-200 dark:border-gray-700 last:border-0 hover:bg-amber-50/50 dark:hover:bg-amber-500/5 transition-colors">
                        <button
                          type="button"
                        onClick={() => handlePromptClick(prompt)}
                          className="w-full text-left px-4 py-3 text-sm text-gray-700 dark:text-gray-300 group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors font-medium italic"
                        >
                          {prompt}
                        </button>
                      </li>
                    ))}
                     <div className="px-4 py-2 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest bg-gray-50/30 dark:bg-surface-darker/30 border-y border-gray-200 dark:border-gray-700">
                      Standard Templates
                    </div>
                  </>
                )}

                {promptTemplates.map((prompt, idx) => (
                   <li key={idx} className="group relative border-b border-gray-200 dark:border-gray-700 last:border-0 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors">
                    <button
                      type="button"
                      onClick={() => handlePromptClick(prompt)}
                      className="w-full text-left px-4 py-4 text-sm text-gray-700 dark:text-gray-300 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors pr-10 font-medium"
                    >
                      {prompt}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => deletePrompt(e, idx)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 shadow-sm"
                      title="Delete prompt"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
                {promptTemplates.length === 0 && topPrompts.length === 0 && !isAddingPrompt && (
                   <li className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400 border border-dashed border-gray-300 dark:border-gray-700 m-3 rounded-xl bg-gray-50/50 dark:bg-surface-darker/50">
                    No custom prompts yet. Click the + icon to add your favorites.
                  </li>
                )}
              </ul>
            </div>
          )}

           <form onSubmit={handleSubmit} className="relative flex items-end gap-2 lg:gap-3 bg-white dark:bg-surface-darker border border-gray-400 dark:border-gray-600 rounded-[20px] p-2 focus-within:ring-[3px] focus-within:ring-emerald-500/20 focus-within:border-emerald-500 transition-all shadow-lg dark:shadow-none">
             <div className="flex bg-gray-50 dark:bg-[#121212] rounded-xl border border-gray-300 dark:border-gray-700 p-0.5 ml-1 mb-1 relative">
              <input 
                type="file" 
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept=".pdf,.txt"
              />
              <button 
                type="button"
                ref={attachButtonRef}
                onClick={() => setShowAttachMenu(!showAttachMenu)}
                className={clsx(
                  "p-2.5 rounded-lg transition-colors border-none",
                  showAttachMenu || showUrlInput ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20" : "text-gray-500 dark:text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:text-emerald-400 dark:hover:bg-emerald-900/20"
                )}
                title="Attach or Add Data"
              >
                <Paperclip size={20} strokeWidth={2} className={clsx("transition-transform", (showAttachMenu || showUrlInput) && "rotate-45")} />
              </button>

              {showAttachMenu && (
                <div 
                  ref={attachMenuRef}
                   className="absolute bottom-full left-0 mb-2 w-48 bg-white dark:bg-surface-darker border border-gray-300 dark:border-gray-700 rounded-xl shadow-xl z-30 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200"
                >
                  <button
                    type="button"
                    onClick={() => {
                      fileInputRef.current?.click();
                      setShowAttachMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                  >
                    <Paperclip size={16} />
                    <span>Upload File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowUrlInput(true);
                      setShowAttachMenu(false);
                    }}
                     className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors border-t border-gray-200 dark:border-gray-700"
                  >
                    <Link size={16} />
                    <span>Add URL</span>
                  </button>
                </div>
              )}

              <div className="w-[1px] h-6 bg-gray-200 dark:bg-gray-700 my-auto mx-0.5"></div>
              <button
                type="button"
                onClick={toggleListen}
                className={clsx(
                  "p-2.5 rounded-lg transition-colors border-none",
                  isListening ? "text-red-500 bg-red-50 dark:bg-red-900/20 animate-pulse" : "text-gray-500 dark:text-gray-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                )}
                title={isListening ? "Listening..." : "Voice Input"}
              >
                <Mic size={20} strokeWidth={2} />
              </button>
              <div className="w-[1px] h-6 bg-gray-200 dark:bg-gray-700 my-auto mx-0.5"></div>
              <button
                type="button"
                ref={promptButtonRef}
                onClick={() => setShowPrompts(!showPrompts)}
                className={clsx(
                  "p-2.5 rounded-lg transition-colors border-none",
                  showPrompts ? "text-amber-500 bg-amber-50 dark:bg-amber-900/20" : "text-gray-500 dark:text-gray-400 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                )}
                title="Prompt Templates"
              >
                <Zap size={20} strokeWidth={2} />
              </button>
            </div>
            
            {showUrlInput && (
              <div 
                ref={urlMenuRef}
                 className="absolute bottom-[calc(100%+12px)] left-0 w-80 bg-white/95 dark:bg-surface-darker/95 backdrop-blur-xl border border-gray-300 dark:border-gray-700 rounded-2xl shadow-2xl z-20 p-4 transform transition-all animate-fade-in"
              >
                <div className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3">Add Data via URL</div>
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (urlInput.trim()) {
                      onUrlIngest(urlInput.trim());
                      setUrlInput('');
                      setShowUrlInput(false);
                    }
                  }}
                  className="flex flex-col gap-3"
                >
                  <input 
                    type="url" 
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/article"
                     className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-100 text-sm rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all placeholder:text-gray-400"
                    required
                    autoFocus
                  />
                  <div className="flex justify-end gap-2">
                    <button 
                      type="button" 
                      onClick={() => setShowUrlInput(false)}
                      className="px-4 py-2 text-xs font-medium text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit"
                      className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 text-xs font-bold rounded-[10px] transition-all shadow-md active:scale-95"
                    >
                      Process URL
                    </button>
                  </div>
                </form>
              </div>
            )}

            <textarea 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me to summarize, extract data, or explain..."
              className="flex-1 bg-transparent border-none focus:ring-0 resize-none py-3.5 px-3 max-h-40 text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500/80 text-[15px] leading-relaxed scrollbar-hide font-medium mb-0.5"
              rows={1}
              style={{ minHeight: '52px' }}
            />
            
            <div className="mb-1 mr-1">
              {isLoading ? (
                <button 
                  type="button"
                  onClick={onStopGeneration}
                  className="p-3.5 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-all shadow-md animate-pulse active:scale-95 group"
                  title="Stop Generating"
                >
                  <Square size={20} className="fill-current" />
                </button>
              ) : (
                <button 
                  type="submit"
                  disabled={!input.trim()}
                  className="p-3.5 bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-xl hover:from-emerald-400 hover:to-emerald-500 disabled:opacity-50 disabled:from-gray-400 disabled:to-gray-500 disabled:dark:from-gray-700 disabled:dark:to-gray-700 transition-all shadow-md shadow-emerald-600/20 active:scale-95"
                  title="Send Message (Enter)"
                >
                  <Send size={20} strokeWidth={2.5} className="mr-0.5" />
                </button>
              )}
            </div>
          </form>
        </div>
        <div className="text-center mt-4 text-[10px] sm:text-xs font-medium text-gray-400 dark:text-gray-500 tracking-wide opacity-70">
          AI can make mistakes. Please verify important information.
        </div>
      </div>
    </div>
  );
}
