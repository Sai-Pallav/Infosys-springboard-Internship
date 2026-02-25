import { useState, useEffect, useCallback, useRef } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import SettingsModal from './components/SettingsModal';
import ConfirmationModal from './components/ConfirmationModal';
import KeyboardShortcutsModal from './components/KeyboardShortcutsModal';
import { Toaster } from 'react-hot-toast';

import { AppProvider } from './context/AppContext';
import { useApp } from './context/AppContextCore';
import { useChat } from './hooks/useChat';
import { useDocuments } from './hooks/useDocuments';
import { useSessions } from './hooks/useSessions';
import { apiService } from './services/apiService';

function App() {
  const { 
    settings, setSettings, 
    backendStatus, 
    currentSessionId, setCurrentSessionId, 
    showToast 
  } = useApp();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  // Modular Logic Hooks
  const { 
    documents, setDocuments, activeDocuments, setActiveDocuments, 
    fetchDocuments, uploadFile, ingestUrl, removeDocument, isIngesting 
  } = useDocuments();

  const { 
    messages, setMessages, isLoading, currentStatus,
    sendMessage, stopGeneration, giveFeedback, loadSession 
  } = useChat(currentSessionId, setCurrentSessionId, settings, activeDocuments);

  const { 
    sessions, setSessions, fetchSessions, 
    deleteSession, renameSession, togglePin, clearAllSessions 
  } = useSessions(currentSessionId, setCurrentSessionId);

  const handleSelectSession = (id) => {
    if (id === currentSessionId) return;
    setCurrentSessionId(id);
    loadSession(id);
  };

  // One-time initial load sync
  useEffect(() => {
    if (isInitialLoad.current && currentSessionId && messages.length === 0 && !isLoading) {
      loadSession(currentSessionId);
      isInitialLoad.current = false;
    }
  }, [currentSessionId, loadSession]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const isInitialLoad = useRef(true);

  const handleNewChat = useCallback(() => {
    const newId = 'sess-' + Date.now();
    setCurrentSessionId(newId);
    setMessages([]);
    if (window.innerWidth < 1024) setIsSidebarOpen(false);
  }, [setCurrentSessionId, setMessages]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';
      
      if (e.ctrlKey && e.key === 'n') { e.preventDefault(); handleNewChat(); }
      if (e.ctrlKey && e.key === 'b') { e.preventDefault(); setIsSidebarOpen(prev => !prev); }
      if (e.ctrlKey && e.key === 'k') { e.preventDefault(); document.getElementById('sidebar-search')?.focus(); }
      if (e.key === '?' && !isTyping) { setShowShortcuts(prev => !prev); }
      if (e.key === 'Escape') { setShowShortcuts(false); setShowClearConfirm(false); setIsSettingsOpen(false); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleNewChat]);


  const handleFileUpload = async (file) => {
    try {
      await uploadFile(file);
      showToast('success', 'Document processed successfully');
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `✅ **File Uploaded Successfully:** ${file.name}\n\nI have processed the document. You can now ask questions about it.` 
      }]);
    } catch (e) {
      showToast('error', 'Upload failed');
    }
  };

  const handleUrlIngestion = async (url, isDeep = false) => {
    try {
      const data = await ingestUrl(url, isDeep);
      showToast('success', 'URL processed successfully');
      
      let numPages = 1;
      try {
        if (data.details && typeof data.details === 'string') {
          const parsed = JSON.parse(data.details);
          if (parsed.pages) numPages = parsed.pages;
        } else if (data.details?.pages) {
          numPages = data.details.pages;
        }
      } catch {}

      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `✅ **Webpage Ingested Successfully!**\n\nI have read ${numPages > 1 ? `**${numPages} pages** from` : 'the contents from'}: \`${url}\`. You can now ask me questions about it.` 
      }]);
    } catch (e) {
      const errMsg = e?.message || 'Failed to ingest URL';
      showToast('error', errMsg);
    }
  };

  const handleTranslateMessage = async (selectedText, language, messageContent) => {
    try {
      const data = await apiService.translate(selectedText, language);
      const newEntry = { selectedText, translatedText: data.translatedText, language };

      setMessages(prev => prev.map(msg =>
        msg.content === messageContent
          ? { ...msg, translations: [...(msg.translations || []).filter(t => t.language !== language), newEntry] }
          : msg
      ));

      if (currentSessionId) {
        await apiService.saveTranslation(currentSessionId, messageContent, newEntry);
      }
    } catch (error) {
       showToast('error', 'Translation failed');
    }
  };

  const handleContextSearch = async (messageId, selectedText, query) => {
    try {
      const data = await apiService.contextSearch({ 
        selectedText, query, model: settings.model, activeDocuments 
      });
      
      setMessages(prev => prev.map(msg => {
        if (msg.id === messageId || msg._id === messageId) {
            const searches = msg.contextSearches || [];
            return { ...msg, contextSearches: [...searches, { query, answer: data.answer, selection: selectedText, source: data.source }] };
        }
        return msg;
      }));

      return data.answer;
    } catch (error) {
      showToast('error', 'Context search failed');
      throw error;
    }
  };

  const handleProceedFallback = async (messageId, mode) => {
    const msg = messages.find(m => m.id === messageId || m._id === messageId);
    if (!msg) return;

    // Find the corresponding user query (last one before this assistant msg)
    const msgIndex = messages.findIndex(m => m.id === messageId || m._id === messageId);
    const userMsg = [...messages.slice(0, msgIndex)].reverse().find(m => m.role === 'user');
    
    if (!userMsg) return;

    if (mode === 'ai') {
      // Send a new message but with NO documents active for this specific call
      // We can do this by calling sendMessage with temporarily empty docs
      showToast('info', 'Switching to General AI Knowledge...');
      sendMessage(userMsg.content, null, true); // true = force general
    } else if (mode === 'web') {
      showToast('info', 'Searching in Web...');
      // Implement a web search prefix or special flag
      sendMessage(`[WEB_SEARCH] ${userMsg.content}`);
    }
  };

  const handleEditMessage = (index, newContent) => {
    if (isLoading) return;
    
    // Truncate messages to this point
    const truncatedMessages = messages.slice(0, index);
    setMessages(truncatedMessages);
    
    // Send the new content as a new message
    sendMessage(newContent);
  };

  return (
    <div className="flex h-screen bg-surface-light dark:bg-surface-darker overflow-hidden transition-colors duration-300">
      <Sidebar 
        isOpen={isSidebarOpen} 
        setIsOpen={setIsSidebarOpen}
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onDeleteSession={(id) => deleteSession(id, handleNewChat)}
        onRenameSession={renameSession}
        onTogglePin={togglePin}
        onClearAllSessions={() => setShowClearConfirm(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        settings={settings}
        onSaveSettings={setSettings}
        documents={documents}
        setDocuments={setDocuments}
        activeDocuments={activeDocuments}
        setActiveDocuments={setActiveDocuments}
        onRemoveDocument={removeDocument}
        onUrlIngest={handleUrlIngestion}
        backendStatus={backendStatus}
        isIngesting={isIngesting}
      />

      <div className="flex-1 flex flex-col relative w-full">
        <header className="lg:hidden bg-white/80 dark:bg-surface-darker/80 backdrop-blur-md border-b border-gray-200/50 dark:border-gray-800/50 p-4 flex items-center justify-between transition-colors z-20 shadow-sm">
          <div className="flex items-center gap-3">
             <button onClick={() => setIsSidebarOpen(true)} className="p-2 -ml-2 text-gray-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-xl transition-all active:scale-95">
               <Menu size={24} strokeWidth={2} />
             </button>
             <div className="flex items-center gap-2">
                <div className="w-8 h-8 flex items-center justify-center bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-lg text-white text-sm shadow-md shadow-emerald-500/20">✨</div>
                <span className="font-bold text-gray-800 dark:text-gray-100 tracking-tight">RAG AI</span>
             </div>
          </div>
        </header>

        <ChatWindow 
          messages={messages} 
          currentSessionId={currentSessionId}
          onSendMessage={sendMessage}
          onFileUpload={handleFileUpload}
          onUrlIngest={handleUrlIngestion}
          isLoading={isLoading}
          isIngesting={isIngesting}
          currentStatus={currentStatus}
          isSidebarOpen={isSidebarOpen}
          onStopGeneration={stopGeneration}
          settings={settings}
          onTranslate={handleTranslateMessage}
          onContextSearch={handleContextSearch}
          onMessageFeedback={giveFeedback}
          onProceed={handleProceedFallback}
          backendStatus={backendStatus}
          onEditMessage={handleEditMessage}
        />
      </div>

      <SettingsModal 
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        currentSettings={settings}
        onSave={setSettings}
        status={backendStatus}
      />

      <ConfirmationModal 
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={() => clearAllSessions(handleNewChat)}
        title="Clear All History"
        message="This will permanently delete all your chat conversations. This action cannot be undone."
        confirmText="Clear Everything"
        type="danger"
      />
      <KeyboardShortcutsModal 
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
      <Toaster position="top-right" />
    </div>
  );
}

export default App;
