import { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, Loader2, Mic, Download, Square, Share, Zap, Plus, Trash2, Sparkles, Link, Copy, Check, Pencil, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import MessageBubble from './MessageBubble';
import { clsx } from 'clsx';
import StatusIndicator from './StatusIndicator';
import VoiceOverlay from './VoiceOverlay';
import { jsPDF } from 'jspdf';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';

export default function ChatWindow({ messages, currentSessionId, onSendMessage, onFileUpload, onUrlIngest, isLoading, isIngesting, currentStatus, isSidebarOpen, onStopGeneration, settings, onTranslate, onContextSearch, onMessageFeedback, onProceed, backendStatus, onEditMessage }) {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const promptMenuRef = useRef(null);
  const searchInputRef = useRef(null);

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
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [editingPromptIndex, setEditingPromptIndex] = useState(null);
  const [editingPromptText, setEditingPromptText] = useState('');
  
  const urlMenuRef = useRef(null);
  const shareDialogRef = useRef(null);
  const shareButtonRef = useRef(null);
  const attachButtonRef = useRef(null);
  const attachMenuRef = useRef(null);
  const exportMenuRef = useRef(null);
  const exportButtonRef = useRef(null);
  const promptButtonRef = useRef(null);
  const voiceBaseRef = useRef(''); // Tracks input BEFORE voice session starts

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
      "Summarize active docs in 3 bullet points.",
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

  const deleteTopPrompt = (e, promptText) => {
    e.stopPropagation();
    const newUsage = { ...promptUsage };
    delete newUsage[promptText];
    setPromptUsage(newUsage);
    localStorage.setItem('rag_prompt_usage', JSON.stringify(newUsage));
  };

  const startEditing = (e, index, text) => {
    e.stopPropagation();
    setEditingPromptIndex(index);
    setEditingPromptText(text);
  };

  const saveEdit = (e) => {
    if (e) e.stopPropagation();
    if (editingPromptText.trim() && editingPromptIndex !== null) {
      const updated = [...promptTemplates];
      updated[editingPromptIndex] = editingPromptText.trim();
      savePrompts(updated);
    }
    setEditingPromptIndex(null);
    setEditingPromptText('');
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
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      
      recognitionRef.current.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript;
        }
        
        setInput(voiceBaseRef.current + (voiceBaseRef.current ? ' ' : '') + transcript);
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
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.abort();
      setIsListening(false);
    } else {
      voiceBaseRef.current = input; 
      try {
        // abort first to ensure clean state (prevents InvalidStateError)
        recognitionRef.current.abort();
        setTimeout(() => {
          try {
            recognitionRef.current?.start();
            setIsListening(true);
            document.querySelector('textarea')?.focus();
          } catch (e) {
            console.error("Speech recognition start failed", e);
          }
        }, 120);
      } catch (e) {
        console.error("Speech recognition abort failed", e);
      }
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
      if (showExportMenu &&
          exportMenuRef.current && !exportMenuRef.current.contains(event.target) &&
          exportButtonRef.current && !exportButtonRef.current.contains(event.target)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showPrompts, showUrlInput, showAttachMenu, showShareDialog, showExportMenu]);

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
        finalPrompt = `[CONTEXT_START]${contentForQuote.substring(0, 800)}...[CONTEXT_END]\n\n${finalPrompt}`;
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

  const exportChat = async (format) => {
    if (messages.length === 0) return;
    const dateStr = new Date().toISOString().split('T')[0];
    const fileName = `chat-export-${dateStr}`;

    if (format === 'md') {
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
      saveAs(blob, `${fileName}.md`);
    } 
    else if (format === 'txt') {
      let txtContent = "CHAT EXPORT\n" + "=".repeat(20) + "\n\n";
      messages.forEach(msg => {
        const role = msg.role === 'user' ? 'YOU' : 'AI';
        txtContent += `[${role}]\n${msg.content}\n\n`;
        if (msg.sources && msg.sources.length > 0) {
          txtContent += `Sources: ${msg.sources.join(', ')}\n\n`;
        }
        txtContent += "-".repeat(10) + "\n\n";
      });
      const blob = new Blob([txtContent], { type: 'text/plain' });
      saveAs(blob, `${fileName}.txt`);
    }
    else if (format === 'pdf') {
      const doc = new jsPDF();
      let yShift = 20;
      doc.setFontSize(22);
      doc.text("Chat Conversation Export", 20, yShift);
      yShift += 15;
      doc.setFontSize(10);
      doc.text(`Generated on: ${new Date().toLocaleString()}`, 20, yShift);
      yShift += 15;

      messages.forEach(msg => {
        if (yShift > 270) { doc.addPage(); yShift = 20; }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        const roleText = msg.role === 'user' ? "You:" : "AI Assistant:";
        doc.text(roleText, 20, yShift);
        yShift += 7;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        const lines = doc.splitTextToSize(msg.content, 170);
        lines.forEach(line => {
          if (yShift > 280) { doc.addPage(); yShift = 20; }
          doc.text(line, 20, yShift);
          yShift += 5;
        });
        yShift += 10;
      });
      doc.save(`${fileName}.pdf`);
    }
    else if (format === 'docx') {
      const sections = messages.map(msg => {
        return [
          new Paragraph({
            children: [
              new TextRun({
                text: msg.role === 'user' ? "You" : "AI Assistant",
                bold: true,
                size: 28,
              }),
            ],
          }),
          new Paragraph({
            children: [new TextRun({ text: msg.content, size: 24 })],
            spacing: { after: 200 },
          }),
          new Paragraph({
            children: [new TextRun({ text: "________________________________", color: "CCCCCC" })],
            spacing: { after: 400 },
          }),
        ];
      }).flat();

      const doc = new Document({
        sections: [{
          properties: {},
          children: [
            new Paragraph({
              text: "Chat Conversation Export",
              heading: HeadingLevel.TITLE,
              alignment: AlignmentType.CENTER,
              spacing: { after: 400 },
            }),
            ...sections
          ],
        }],
      });

      const blob = await Packer.toBlob(doc);
      saveAs(blob, `${fileName}.docx`);
    }
    
    setShowExportMenu(false);
  };

  const handleShare = () => {
    if (!currentSessionId) return;
    setShowShareDialog(true);
  };

  return (
    <div className="flex-1 flex flex-col h-full relative bg-surface-light dark:bg-[#0a0a0a] transition-all duration-300">
      <AnimatePresence>
      </AnimatePresence>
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

           <div className="relative">
             <button 
               ref={exportButtonRef}
               onClick={() => setShowExportMenu(!showExportMenu)}
               className="flex items-center gap-2 px-4 py-2 bg-white/80 dark:bg-surface-darker/80 backdrop-blur-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 rounded-xl shadow-lg shadow-black/5 hover:bg-white dark:hover:bg-surface-darker hover:text-emerald-500 dark:hover:text-emerald-400 transition-all font-semibold text-sm active:scale-95"
               title="Export Conversation"
             >
               <Download size={16} />
               Export
             </button>

             <AnimatePresence>
               {showExportMenu && (
                 <motion.div 
                   ref={exportMenuRef}
                   initial={{ opacity: 0, y: 10, scale: 0.95 }}
                   animate={{ opacity: 1, y: 0, scale: 1 }}
                   exit={{ opacity: 0, y: 10, scale: 0.95 }}
                   className="absolute top-[calc(100%+12px)] right-0 w-56 bg-white/90 dark:bg-[#0f0f0f]/90 backdrop-blur-2xl border border-white/20 dark:border-white/5 rounded-[22px] shadow-[0_20px_50px_rgba(0,0,0,0.3)] z-[100] overflow-hidden origin-top-right ring-1 ring-black/5 dark:ring-white/10"
                 >
                   <div className="bg-gradient-to-r from-emerald-500/10 to-teal-500/10 px-5 py-3.5 border-b border-gray-200/50 dark:border-white/5">
                     <div className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-[0.2em]">Export Conversation</div>
                   </div>
                   
                   <div className="p-1.5 space-y-0.5">
                     {[
                       { id: 'pdf', label: 'PDF Document', ext: 'pdf', icon: '📄', color: 'from-orange-500/20 to-red-500/20' },
                       { id: 'docx', label: 'Word Document', ext: 'docx', icon: '📝', color: 'from-blue-500/20 to-indigo-500/20' },
                       { id: 'md', label: 'Markdown', ext: 'md', icon: 'markdown', color: 'from-purple-500/20 to-pink-500/20' },
                       { id: 'txt', label: 'Plain Text', ext: 'txt', icon: 'text', color: 'from-gray-500/20 to-slate-500/20' }
                     ].map((item) => (
                       <button
                         key={item.id}
                         onClick={() => exportChat(item.id)}
                         className="w-full text-left px-4 py-3 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-white/5 hover:shadow-lg transition-all flex items-center justify-between group relative overflow-hidden active:scale-[0.98]"
                       >
                         <div className="flex items-center gap-3 z-10">
                            <span className="text-sm">{item.icon === 'markdown' ? 'M↓' : item.icon === 'text' ? 'Aa' : item.icon}</span>
                            <span>{item.label}</span>
                         </div>
                         <span className="text-[9px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-400 group-hover:bg-emerald-500 group-hover:text-white transition-all uppercase font-black z-10">{item.ext}</span>
                         <div className={clsx("absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity duration-300", item.color)} />
                       </button>
                     ))}
                   </div>
                 </motion.div>
               )}
             </AnimatePresence>
           </div>
        </div>
      )}

      {/* Messages Area */}
      <div 
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 space-y-6 scrollbar-hide"
      >
        {messages.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="h-full flex flex-col items-center justify-center p-8"
          >
            <div className="w-16 h-16 bg-gradient-to-br from-emerald-100 to-emerald-200 dark:from-emerald-900/30 dark:to-emerald-800/30 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-emerald-500/10 border border-emerald-500/5">
              <Sparkles size={32} strokeWidth={1.5} />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2 tracking-tight">How can I help you today?</h3>
            <p className="text-gray-400 dark:text-gray-500 text-sm mb-8 max-w-xs text-center">
              {backendStatus?.documents?.length > 0 ? `${backendStatus.documents.length} document(s) loaded — ready to analyze` : 'Upload a document or paste a URL to get started'}
            </p>

            {/* Smart Suggestion Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
              {[
                { icon: '📋', label: 'Summarize', prompt: 'Summarize the active documents in 5 concise bullet points.' },
                { icon: '🔍', label: 'Key Insights', prompt: 'What are the most important insights and findings from the documents?' },
                { icon: '❓', label: 'Key Questions', prompt: 'Generate 5 important questions that this document helps answer.' },
                { icon: '📝', label: 'Action Items', prompt: 'Extract all action items and tasks mentioned in the documents.' },
              ].map(({ icon, label, prompt }) => (
                <button
                  key={label}
                  onClick={() => {
                    setInput(prompt);
                    document.querySelector('textarea')?.focus();
                  }}
                  className="group flex items-center gap-3 p-4 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-surface-darker/50 hover:border-emerald-500/30 hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10 text-left transition-all shadow-sm hover:shadow-md active:scale-[0.98]"
                >
                  <span className="text-2xl">{icon}</span>
                  <div>
                    <div className="text-sm font-semibold text-gray-800 dark:text-gray-200 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">{label}</div>
                    <div className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 line-clamp-1">{prompt}</div>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        ) : (
          <div className="max-w-4xl mx-auto flex flex-col justify-end min-h-full">
            <div className="space-y-6 lg:space-y-8 pb-4">
              <AnimatePresence mode="popLayout" initial={false}>
                {messages.map((msg, index) => (
                  <motion.div
                    key={msg.id || msg._id || index}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <MessageBubble 
                      id={msg.id}
                      _id={msg._id}
                      index={index}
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
                      timestamp={msg.timestamp || msg.createdAt}
                      from_database={msg.from_database}
                      needsFallback={msg.needsFallback}
                      onProceed={(mode) => onProceed && onProceed(msg.id || msg._id, mode)}
                      onEdit={onEditMessage}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
              {isLoading && (
                <div className="flex justify-start w-full animate-fade-in pl-1">
                   <motion.div 
                     initial={{ opacity: 0, x: -10 }}
                     animate={{ opacity: 1, x: 0 }}
                     className="flex flex-col gap-2"
                   >
                     <div className="flex items-center gap-3 px-4 py-2.5 bg-white/40 dark:bg-emerald-500/5 backdrop-blur-md border border-emerald-500/20 rounded-2xl rounded-tl-sm shadow-sm relative overflow-hidden group">
                        {/* Brain Pulse Orb */}
                        <div className="relative flex items-center justify-center w-5 h-5">
                          <motion.div 
                            animate={{ scale: [1, 1.4, 1], opacity: [0.3, 0.6, 0.3] }}
                            transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                            className="absolute inset-0 bg-emerald-500 rounded-full blur-md"
                          />
                          <motion.div 
                            animate={{ rotate: 360 }}
                            transition={{ repeat: Infinity, duration: 3, ease: "linear" }}
                            className="w-3 h-3 border-2 border-t-emerald-500 border-r-emerald-500/30 border-b-emerald-500/10 border-l-emerald-500/50 rounded-full"
                          />
                        </div>
                        
                        {/* Shimmering Status Text */}
                        <div className="flex flex-col">
                          <motion.span 
                            animate={{ opacity: [0.6, 1, 0.6] }}
                            transition={{ repeat: Infinity, duration: 2 }}
                            className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest"
                          >
                            {currentStatus || 'Synthesizing Response'}
                          </motion.span>
                          <span className="text-[9px] text-gray-400 dark:text-gray-500 font-medium">Neural engine processing...</span>
                        </div>

                        {/* Background Shimmer Flare */}
                        <motion.div 
                          animate={{ x: [-100, 200] }}
                          transition={{ repeat: Infinity, duration: 3, ease: "linear" }}
                          className="absolute inset-0 bg-gradient-to-r from-transparent via-emerald-500/5 to-transparent w-20 skew-x-12"
                        />
                     </div>
                   </motion.div>
                </div>
              )}
              <div ref={messagesEndRef} className="h-4" />
            </div>
          </div>
        )}
      </div>

      <div className="p-4 md:px-6 lg:px-8 pb-6 bg-gradient-to-t from-surface-light via-surface-light to-transparent dark:from-surface-darker dark:via-surface-darker dark:to-transparent pt-6">
        <div className="max-w-4xl mx-auto relative animate-fade-in shadow-xl dark:shadow-emerald-900/10 rounded-[20px] transition-all">
          <VoiceOverlay 
            isListening={isListening} 
            onStop={toggleListen} 
            transcript={input} 
          />
          {showPrompts && (
            <div 
              ref={promptMenuRef}
               className="absolute bottom-[calc(100%+12px)] left-0 w-72 bg-white/95 dark:bg-surface-darker/95 backdrop-blur-xl border border-gray-300 dark:border-gray-600 rounded-2xl shadow-2xl z-20 overflow-hidden transform transition-all dark:shadow-black/50"
            >
               <div className="flex items-center justify-between px-4 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest bg-gray-50/80 dark:bg-surface-darker border-b border-gray-200 dark:border-gray-700">
                <span>Prompts</span>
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
                      Frequent
                    </div>
                    {topPrompts.map((prompt, idx) => (
                       <li key={`top-${idx}`} className="group relative border-b border-gray-200 dark:border-gray-700 last:border-0 hover:bg-amber-50/50 dark:hover:bg-amber-500/5 transition-colors">
                        <button
                          type="button"
                          onClick={() => {
                            setInput(prev => prev ? `${prev} ${prompt}` : prompt);
                            setShowPrompts(false);
                            document.querySelector('textarea')?.focus();
                          }}
                          className="w-full text-left px-4 py-3 text-sm text-gray-700 dark:text-gray-300 group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors font-medium italic pr-10"
                        >
                          {prompt}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => deleteTopPrompt(e, prompt)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 shadow-sm"
                          title="Remove from Frequent"
                        >
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                     <div className="px-4 py-2 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest bg-gray-50/30 dark:bg-surface-darker/30 border-y border-gray-200 dark:border-gray-700">
                      Library
                    </div>
                  </>
                )}

                {promptTemplates
                  .filter(p => !topPrompts.includes(p)) // Remove redundant text: Don't show if already in Frequent
                    .map((prompt) => {
                    const originalIdx = promptTemplates.indexOf(prompt);
                    const isEditing = editingPromptIndex === originalIdx;

                    return (
                      <li key={originalIdx} className="group relative border-b border-gray-200 dark:border-gray-700 last:border-0 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors">
                        {isEditing ? (
                          <div className="flex items-center gap-2 px-4 py-3 bg-emerald-50/30 dark:bg-emerald-900/10">
                            <input
                              type="text"
                              value={editingPromptText}
                              onChange={(e) => setEditingPromptText(e.target.value)}
                              className="flex-1 text-sm bg-white dark:bg-gray-900 border border-emerald-300 dark:border-emerald-700 rounded px-2 py-1 outline-none focus:ring-1 focus:ring-emerald-500"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveEdit();
                                if (e.key === 'Escape') setEditingPromptIndex(null);
                              }}
                            />
                            <button onClick={saveEdit} className="p-1.5 text-emerald-600 hover:bg-emerald-100 rounded" title="Save Changes">
                              <Check size={16} />
                            </button>
                            <button onClick={() => setEditingPromptIndex(null)} className="p-1.5 text-gray-500 hover:bg-gray-100 rounded" title="Cancel">
                              <X size={16} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handlePromptClick(prompt)}
                              className="w-full text-left px-4 py-4 text-sm text-gray-700 dark:text-gray-300 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors pr-20 font-medium"
                            >
                              {prompt}
                            </button>
                            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                              <button
                                type="button"
                                onClick={(e) => startEditing(e, originalIdx, prompt)}
                                className="p-2 text-gray-400 hover:text-emerald-500 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/30"
                                title="Edit prompt"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => deletePrompt(e, originalIdx)}
                                className="p-2 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30"
                                title="Delete prompt"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </>
                        )}
                      </li>
                    );
                  })}
                {promptTemplates.length === 0 && topPrompts.length === 0 && !isAddingPrompt && (
                   <li className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400 border border-dashed border-gray-300 dark:border-gray-700 m-3 rounded-xl bg-gray-50/50 dark:bg-surface-darker/50">
                    No custom prompts yet. Click the + icon to add your favorites.
                  </li>
                )}
              </ul>
            </div>
          )}

           <form onSubmit={handleSubmit} className="relative flex items-end gap-2 lg:gap-3 bg-white dark:bg-surface-darker border border-gray-200 dark:border-gray-800 rounded-[24px] p-2 focus-within:ring-4 focus-within:ring-emerald-500/10 focus-within:border-emerald-500/50 transition-all shadow-2xl shadow-black/5 dark:shadow-none">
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
                <div className="flex flex-col gap-3">
                  <input 
                    type="url" 
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/article"
                     className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-100 text-sm rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all placeholder:text-gray-400"
                    required
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (urlInput.trim()) {
                          onUrlIngest(urlInput.trim());
                          setUrlInput('');
                          setShowUrlInput(false);
                        }
                      }
                    }}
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
                      type="button"
                      onClick={() => {
                        if (urlInput.trim()) {
                          onUrlIngest(urlInput.trim());
                          setUrlInput('');
                          setShowUrlInput(false);
                        }
                      }}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 text-xs font-bold rounded-[10px] transition-all shadow-md active:scale-95"
                    >
                      Process URL
                    </button>
                  </div>
                </div>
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
