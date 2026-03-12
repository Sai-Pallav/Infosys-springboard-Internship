import { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, Loader2, Mic, Download, Square, Share, Plus, Trash2, Sparkles, Link, Copy, Check, Pencil, X, FileText, Zap } from 'lucide-react';


import { motion, AnimatePresence } from 'framer-motion';
import MessageBubble from './MessageBubble';
import { clsx } from 'clsx';
import VoiceOverlay from './VoiceOverlay';
import { jsPDF } from 'jspdf';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';
import toast from 'react-hot-toast';

export default function ChatWindow({ messages, currentSessionId, onSendMessage, onFileUpload, onUrlIngest, isLoading, isIngesting, currentStatus, isSidebarOpen, onStopGeneration, settings, onTranslate, onContextSearch, onMessageFeedback, onProceed, backendStatus, onEditMessage }) {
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
  const [editingPromptText, setEditingPromptText] = useState('');
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  
  const urlMenuRef = useRef(null);
  const shareDialogRef = useRef(null);
  const shareButtonRef = useRef(null);
  const attachButtonRef = useRef(null);
  const attachMenuRef = useRef(null);
  const exportMenuRef = useRef(null);
  const exportButtonRef = useRef(null);
  const promptButtonRef = useRef(null);

  const voiceBaseRef = useRef('');


  const [promptTemplates, setPromptTemplates] = useState(() => {
    const saved = localStorage.getItem('rag_prompts');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      "Summarize active docs in 3 bullet points.",
      "Extract all actionable tasks from the text.",
      "Rewrite my last message to be highly professional.",
      "Explain this topic to me like I am 5 years old.",
      "What are the main drawbacks mentioned?"
    ];
  });

  const [promptUsage, setPromptUsage] = useState(() => {
    const saved = localStorage.getItem('rag_prompt_usage');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { return {}; }
    }
    return {};
  });

  const topPrompts = Object.entries(promptUsage)
    .filter(([text]) => text.length > 5)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([text]) => text);

  const savePrompts = (newPrompts) => {
    setPromptTemplates(newPrompts);
    localStorage.setItem('rag_prompts', JSON.stringify(newPrompts));
  };

  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    setIsNearBottom(scrollHeight - scrollTop - clientHeight < 100);
  };

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.onresult = (e) => {
        let transcript = '';
        for (let i = 0; i < e.results.length; ++i) { transcript += e.results[i][0].transcript; }
        setInput(voiceBaseRef.current + (voiceBaseRef.current ? ' ' : '') + transcript);
      };
      recognitionRef.current.onend = () => setIsListening(false);
    }
  }, []);

  const toggleListen = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.abort();
      setIsListening(false);
    } else {
      voiceBaseRef.current = input; 
      recognitionRef.current.abort();
      setTimeout(() => {
        recognitionRef.current?.start();
        setIsListening(true);
      }, 100);
    }
  };

  useEffect(() => {
    if (isNearBottom) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showPrompts && promptMenuRef.current && !promptMenuRef.current.contains(e.target) && promptButtonRef.current && !promptButtonRef.current.contains(e.target)) setShowPrompts(false);
      if (showShareDialog && shareDialogRef.current && !shareDialogRef.current.contains(e.target) && shareButtonRef.current && !shareButtonRef.current.contains(e.target)) setShowShareDialog(false);
      if (showAttachMenu && attachMenuRef.current && !attachMenuRef.current.contains(e.target) && attachButtonRef.current && !attachButtonRef.current.contains(e.target)) setShowAttachMenu(false);
      if (showExportMenu && exportMenuRef.current && !exportMenuRef.current.contains(e.target) && exportButtonRef.current && !exportButtonRef.current.contains(e.target)) setShowExportMenu(false);


    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showPrompts, showShareDialog, showAttachMenu, showExportMenu]);



  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (!input.trim() || isLoading) return;
    onSendMessage(input, null, false);
    setInput('');
  };


  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileUpload(file);
      e.target.value = ''; // Reset for same file re-upload
    }
  };

  const handlePromptClick = (prompt) => {
    onSendMessage(prompt);
    setShowPrompts(false);
    setInput('');
  };

  const exportChat = async (format) => {
    if (messages.length === 0) return;
    const dateStr = new Date().toISOString().split('T')[0];
    const fileName = `celestial-chat-${dateStr}`;

    if (format === 'md') {
      let md = "# Chat Export\n\n";
      messages.forEach(m => md += `**${m.role === 'user' ? 'You' : 'Assistant'}**:\n${m.content}\n\n---\n\n`);
      saveAs(new Blob([md], { type: 'text/markdown' }), `${fileName}.md`);
    } else if (format === 'txt') {
      let txt = "CELESTIAL CHAT EXPORT\n\n";
      messages.forEach(m => txt += `[${m.role.toUpperCase()}]\n${m.content}\n\n---\n\n`);
      saveAs(new Blob([txt], { type: 'text/plain' }), `${fileName}.txt`);
    } else if (format === 'pdf') {
      const doc = new jsPDF();
      doc.setFontSize(20); doc.text("Celestial Chat Export", 20, 25);
      doc.setFontSize(10); doc.text(`Generated on: ${new Date().toLocaleString()}`, 20, 35);
      let y = 50;
      messages.forEach(m => {
        if (y > 270) { doc.addPage(); y = 25; }
        doc.setFont("helvetica", "bold"); doc.text(m.role === 'user' ? "You:" : "AI:", 20, y); y += 10;
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(m.content, 170);
        lines.forEach(l => { if (y > 280) { doc.addPage(); y = 25; } doc.text(l, 20, y); y += 5; });
        y += 10;
      });
      doc.save(`${fileName}.pdf`);
    }
    setShowExportMenu(false);
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Celestial RAG Chat',
          text: 'Check out this intelligence engine conversation!',
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Link copied to clipboard!');
      }
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const clearChat = () => {
    // This assumes parent has a clear chat function, or we can just send a special message
    // For now, we'll just show a toast and close menu
    toast.success('Chat cleared (Session reset)');
  };


  return (
    <div className="flex-1 flex flex-col h-full relative transition-colors bg-rag-bg-main dark:bg-celestial-950/20 overflow-hidden">
      {/* Enterprise Header */}
      <header className="h-16 border-b border-rag-border bg-white dark:bg-celestial-950/60 dark:backdrop-blur-xl dark:border-primary-500/10 flex items-center justify-between px-6 z-10">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-bold text-rag-text-primary dark:text-slate-100">Intelligence Engine</h2>
          <div className="flex items-center gap-1.5 px-2 py-0.5 bg-green-50 dark:bg-emerald-500/10 rounded-full border border-green-200 dark:border-transparent">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            <span className="text-[11px] font-bold text-green-700 dark:text-emerald-500 uppercase tracking-wider">Connected</span>
          </div>
        </div>

        <div className="flex items-center gap-3">

          
          <button 
            onClick={handleShare}
            className="p-2 text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-primary-500/10 dark:hover:text-primary-500 rounded-lg cursor-pointer transition-colors"
            title="Share Conversation"
          >
            <Share className="h-5 w-5" />
          </button>

          <div className="relative">
            <button 
              onClick={() => setShowExportMenu(!showExportMenu)}
              ref={exportButtonRef}
              className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 dark:bg-primary-500/10 border border-rag-border dark:border-transparent rounded-lg text-sm font-medium text-gray-700 dark:text-primary-500 hover:bg-gray-100 dark:hover:bg-primary-500/20 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Export
            </button>
            <AnimatePresence>
              {showExportMenu && (
                <motion.div 
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  ref={exportMenuRef}
                  className="absolute right-0 mt-2 w-40 bg-white dark:bg-slate-900 border border-rag-border dark:border-primary-500/20 rounded-xl shadow-lg p-2 z-50"
                >
                  <button onClick={() => exportChat('md')} className="w-full text-left px-3 py-2 text-xs font-medium text-rag-text-secondary hover:bg-gray-50 hover:text-rag-blue rounded-lg transition-colors flex items-center gap-2 cursor-pointer">
                    <FileText size={14} /> Markdown
                  </button>
                  <button onClick={() => exportChat('txt')} className="w-full text-left px-3 py-2 text-xs font-medium text-rag-text-secondary hover:bg-gray-50 hover:text-rag-blue rounded-lg transition-colors flex items-center gap-2 cursor-pointer">
                    <FileText size={14} /> Plain Text
                  </button>
                  <button onClick={() => exportChat('pdf')} className="w-full text-left px-3 py-2 text-xs font-medium text-rag-text-secondary hover:bg-gray-50 hover:text-rag-blue rounded-lg transition-colors flex items-center gap-2 cursor-pointer">
                    <FileText size={14} /> PDF Document
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>


      {/* Main Chat Area */}
      <div ref={scrollContainerRef} onScroll={handleScroll} className="flex-1 overflow-y-auto scrollbar-hide relative">
        <div className="absolute inset-0 bg-dot-pattern pointer-events-none opacity-50" />
        
        <div className="max-w-4xl mx-auto px-6 py-12 lg:py-20 min-h-full flex flex-col relative z-10">
          {messages.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, y: 20 }} 
              animate={{ opacity: 1, y: 0 }} 
              className="flex-1 flex flex-col items-center justify-center text-center"
            >
              <div className="relative mb-10">
                <div className="absolute inset-0 bg-rag-blue dark:bg-primary-500 blur-3xl opacity-20 dark:opacity-40 animate-pulse" />
                <div className="relative w-24 h-24 bg-white dark:bg-celestial-900 rounded-[2.5rem] flex items-center justify-center shadow-premium transform rotate-3">
                  <Zap className="w-12 h-12 text-rag-blue dark:text-primary-500" fill="currentColor" />
                </div>
              </div>

              <h1 className="text-5xl font-black text-gray-900 dark:text-white mb-6 tracking-tight leading-tight">
                Design the <span className="text-rag-blue dark:text-primary-500">Future</span> <br /> of Intelligence
              </h1>
              
              <p className="text-rag-text-secondary dark:text-slate-400 text-lg mb-16 max-w-lg leading-relaxed">
                Unlock professional insights through document-driven synthesis and real-time reasoning.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl">
                {[
                  { icon: '📊', title: 'Data Synthesis', desc: 'Summarize complex PDF architectures' },
                  { icon: '🔍', title: 'Deep Analysis', desc: 'Identify patterns in technical docs' },
                  { icon: '💡', title: 'Creative Logic', desc: 'Draft reports from unstructured data' },
                  { icon: '⚡', title: 'Instant Insights', desc: 'Extract key metrics from tables' }
                ].map((card, idx) => (
                  <motion.button
                    key={card.title}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 + 0.5 }}
                    onClick={() => onSendMessage(`Please ${card.desc.toLowerCase()}`)}
                    className="p-5 bg-white dark:bg-celestial-950/60 border border-rag-border dark:border-primary-500/10 rounded-2xl text-left hover:border-rag-blue dark:hover:border-primary-500 hover:shadow-premium transition-all group flex items-start gap-4 cursor-pointer"
                  >
                    <span className="text-2xl mt-1 grayscale group-hover:grayscale-0 transition-all">{card.icon}</span>
                    <div>
                      <div className="text-sm font-bold text-rag-text-primary dark:text-slate-100 mb-1">{card.title}</div>
                      <div className="text-[11px] text-rag-text-secondary dark:text-slate-500 leading-snug">{card.desc}</div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ) : (
            <div className="space-y-4">
              <AnimatePresence mode="popLayout">
                {messages.map((m, i) => (
                  <motion.div key={m.id || i} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <MessageBubble {...m} index={i} onFollowupClick={onSendMessage} settings={settings} onTranslate={(s, l) => onTranslate(s, l, m.content)} onContextSearch={onContextSearch} onFeedback={onMessageFeedback} onProceed={(mode) => onProceed && onProceed(m.id || m._id, mode)} onEdit={onEditMessage} />
                  </motion.div>
                ))}
              </AnimatePresence>

              {isLoading && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="pt-4 px-8 lg:px-14"
                >
                  <div className="flex items-start gap-4">
                    <div className="h-8 w-8 bg-rag-blue-light dark:bg-primary-500/20 rounded-lg flex items-center justify-center border border-blue-200 dark:border-primary-500/30">
                      <Sparkles className="h-4 w-4 text-rag-blue dark:text-primary-500" />
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-rag-border dark:border-primary-500/10 rounded-2xl rounded-tl-none px-6 py-4 shadow-sm flex items-center gap-1.5">
                      {[0, 1, 2].map((i) => (
                        <motion.span
                          key={i}
                          animate={{ 
                            y: [0, -6, 0],
                            opacity: [0.4, 1, 0.4]
                          }}
                          transition={{ 
                            duration: 0.8, 
                            repeat: Infinity, 
                            delay: i * 0.15,
                            ease: "easeInOut"
                          }}
                          className="w-1.5 h-1.5 bg-rag-blue dark:bg-primary-500 rounded-full"
                        />
                      ))}
                      <span className="ml-2 text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Thinking</span>
                    </div>
                  </div>
                </motion.div>
              )}

              <div ref={messagesEndRef} className="h-20" />
            </div>
          )}
        </div>
      </div>

      {/* Input Section */}
      <div className="px-8 pb-8">
        <VoiceOverlay isListening={isListening} onStop={toggleListen} transcript={input} />
        
        <div className="max-w-4xl mx-auto bg-white dark:bg-celestial-900/40 border border-rag-border dark:border-primary-500/20 rounded-2xl p-4 shadow-sm focus-within:border-rag-blue/50 dark:focus-within:border-primary-500/50 transition-all">
          <textarea 
             rows={3}
             value={input}
             onChange={(e) => setInput(e.target.value)}
             onKeyDown={handleKeyDown}
             placeholder="Ask follow-up questions or reference more files..."
             className="w-full border-none focus:ring-0 outline-none focus:outline-none resize-none text-rag-text-primary dark:text-slate-100 p-0 h-12 bg-transparent"
          />
          
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-1">
               <button onClick={() => fileInputRef.current?.click()} className="p-2 text-gray-400 dark:text-slate-400 hover:text-rag-blue dark:hover:text-primary-500 hover:bg-rag-blue-light dark:hover:bg-primary-500/10 rounded-lg transition-colors cursor-pointer" title="Upload File">
                 <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                   <path d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.414a4 4 0 00-5.656-5.656l-6.415 6.414a6 6 0 108.486 8.486L20.5 13" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                 </svg>
               </button>
                <button onClick={toggleListen} className={clsx("p-2 rounded-lg transition-colors cursor-pointer", isListening ? "bg-red-500 text-white animate-pulse" : "text-gray-400 dark:text-slate-400 hover:text-rag-blue dark:hover:text-primary-500 hover:bg-rag-blue-light dark:hover:bg-primary-500/10")} title="Voice Input">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                  </svg>
                </button>
                <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileChange} />
            </div>

            <div className="flex items-center gap-3">
               {isLoading && onStopGeneration && (
                  <button onClick={onStopGeneration} className="flex items-center gap-2 px-4 py-2 border border-rag-border dark:border-slate-700 rounded-xl text-sm font-medium text-gray-600 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-red-500/10 dark:hover:text-red-400 transition-all uppercase text-xs font-bold tracking-wider">
                    <span className="material-symbols-outlined text-lg">stop_circle</span>
                    STOP
                  </button>
               )}
                <button 
                 onClick={handleSubmit} disabled={!input.trim() || isLoading}
                 className="flex items-center justify-center w-11 h-11 bg-rag-blue dark:bg-primary-500 text-white rounded-xl shadow-lg dark:shadow-primary-500/30 hover:bg-blue-700 dark:hover:bg-primary-500/90 transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                 <div className="w-5 h-5 flex items-center justify-center overflow-visible">
                   {isLoading ? (
                     <Loader2 size={20} className="animate-spin text-white" />
                   ) : (
                     <Send size={18} className="block" strokeWidth={2.5} />
                   )}
                 </div>
                </button>
            </div>
          </div>

          <AnimatePresence>
            {showPrompts && (
              <motion.div initial={{ opacity: 0, scale: 0.9, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 10 }} ref={promptMenuRef} className="absolute bottom-[calc(100%+20px)] left-0 w-80 bg-white dark:bg-slate-900 border border-rag-border dark:border-primary-500/20 rounded-xl shadow-xl p-4 z-50">
                 <div className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest mb-4 px-2">Prompt Templates</div>
                 <div className="space-y-1 max-h-80 overflow-y-auto scrollbar-hide">
                   {promptTemplates.map((p, idx) => (
                     <button key={idx} onClick={() => handlePromptClick(p)} className="w-full text-left px-4 py-3 rounded-lg text-sm font-medium text-rag-text-secondary dark:text-slate-400 hover:bg-rag-blue dark:hover:bg-primary-500 hover:text-white transition-all group cursor-pointer">
                       {p}
                     </button>
                   ))}
                 </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
