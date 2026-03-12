import { useState, useEffect, useCallback, useRef } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import KnowledgeBase from './components/KnowledgeBase';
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
    backendStatus, checkBackendStatus,
    currentSessionId, setCurrentSessionId, 
    showToast 
  } = useApp();

  const {
    documents, setDocuments,
    activeDocuments, setActiveDocuments,
    isIngesting, setIsIngesting,
    handleFileUpload, removeDocument, renameDocument,
    ingestUrl, fetchDocuments
  } = useDocuments(currentSessionId, showToast);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  // Modular Logic Hooks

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
    } catch {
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
    <div className="flex h-screen bg-rag-bg-main dark:bg-celestial-950 overflow-hidden transition-colors duration-500">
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
        backendStatus={backendStatus}
        onRefreshStatus={checkBackendStatus}
      />

      <div className="flex-1 flex flex-col relative min-w-0">
        <header className="lg:hidden bg-white/80 dark:bg-celestial-950/80 backdrop-blur-xl border-b border-rag-border dark:border-primary-500/10 p-4 flex items-center justify-between transition-colors z-20 shadow-sm">
          <div className="flex items-center gap-3">
             <button onClick={() => setIsSidebarOpen(true)} className="p-2 -ml-2 text-rag-blue hover:text-blue-700 dark:hover:text-primary-400 hover:bg-rag-blue-light dark:hover:bg-primary-900/20 rounded-xl transition-all active:scale-95">
               <Menu size={24} strokeWidth={2} />
             </button>
             <div className="flex items-center gap-2">
                <div className="w-8 h-8 flex items-center justify-center bg-rag-blue rounded-lg text-white text-sm shadow-md shadow-rag-blue/20">A</div>
                <span className="font-bold text-rag-text-primary dark:text-primary-50 tracking-tight font-display">Assistant</span>
             </div>
          </div>
        </header>

        <ChatWindow 
          messages={messages} 
          currentSessionId={currentSessionId}
          onSendMessage={sendMessage}
          onFileUpload={handleFileUpload}
          onUrlIngest={ingestUrl}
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

      <div className="hidden xl:flex flex-shrink-0">
        <KnowledgeBase 
          documents={documents}
          activeDocuments={activeDocuments}
          setActiveDocuments={setActiveDocuments}
          onRemoveDocument={removeDocument}
          onRenameDocument={renameDocument}
          onUrlIngest={ingestUrl}
          isIngesting={isIngesting}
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
