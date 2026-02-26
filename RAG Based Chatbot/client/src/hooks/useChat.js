import { useState, useRef, useCallback } from 'react';
import { apiService } from '../services/apiService';

export function useChat(currentSessionId, setCurrentSessionId, settings, activeDocuments) {
    const [messages, setMessages] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [currentStatus, setCurrentStatus] = useState('');
    const abortControllerRef = useRef(null);

    const loadSession = useCallback(async (sessionId) => {
        if (!sessionId) return;
        setIsLoading(true);
        try {
            const data = await apiService.getSession(sessionId);
            setMessages(data.messages || []);
        } catch (e) {
            console.error("Load session error", e);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const sendMessage = useCallback(async (text, quotedContext = null, forceGeneral = false) => {
        const userMsg = { role: 'user', content: text, id: 'user-' + Date.now(), quotedContext, timestamp: new Date().toISOString() };
        setMessages(prev => [...prev, userMsg]);
        setIsLoading(true);

        const activeSessionId = currentSessionId || ('sess-' + Date.now());
        if (!currentSessionId) setCurrentSessionId(activeSessionId);

        abortControllerRef.current = new AbortController();

        try {
            const stream = apiService.chatStream({
                query: text,
                sessionId: activeSessionId,
                model: settings.model,
                systemPrompt: settings.systemPrompt,
                activeDocuments: forceGeneral ? [] : activeDocuments,
                quotedContext
            }, abortControllerRef.current.signal);

            let aiContent = "";
            let aiMsgId = 'ai-' + Date.now();
            let assistantMsgCreated = false;

            for await (const data of stream) {
                if (data.type === 'chunk') {
                    // Safety filter to prevent internal metadata keywords from showing in the UI
                    const cleanText = data.text.replace(/NEEDS_FALLBACK: true|RELEVANT: false|FROM_DATABASE: (true|false)/g, '');
                    aiContent += cleanText;
                    setMessages(prev => {
                        const aiMsgExists = prev.find(msg => msg.id === aiMsgId);
                        if (!assistantMsgCreated || !aiMsgExists) {
                            assistantMsgCreated = true;
                            // Resilient insertion: add it back if it's missing from state
                            const filtered = prev.filter(m => m.id !== aiMsgId);
                            return [...filtered, { role: 'assistant', content: aiContent, id: aiMsgId, timestamp: new Date().toISOString() }];
                        }
                        return prev.map(msg => msg.id === aiMsgId ? { ...msg, content: aiContent } : msg);
                    });
                } else if (data.type === 'metadata') {
                    setMessages(prev => {
                        const aiMsgExists = prev.find(msg => msg.id === aiMsgId);
                        if (!assistantMsgCreated || !aiMsgExists) {
                            assistantMsgCreated = true;
                            const filtered = prev.filter(m => m.id !== aiMsgId);
                            return [...filtered, {
                                role: 'assistant',
                                content: data.answer || aiContent,
                                id: aiMsgId,
                                sources: data.sources,
                                followups: data.followups,
                                from_database: data.from_database,
                                needsFallback: data.needsFallback
                            }];
                        }
                        return prev.map(msg =>
                            msg.id === aiMsgId ? { ...msg, content: data.answer || msg.content, sources: data.sources, followups: data.followups, from_database: data.from_database, needsFallback: data.needsFallback } : msg
                        );
                    });
                } else if (data.type === 'status') {
                    setCurrentStatus(data.text);
                } else if (data.type === 'error') {
                    console.error("Server stream error:", data.error);
                    setMessages(prev => {
                        const aiMsgExists = prev.find(msg => msg.id === aiMsgId);
                        if (!aiMsgExists) {
                            return [...prev, { role: 'assistant', content: "Error: " + data.error, id: aiMsgId, error: true }];
                        }
                        return prev.map(msg => msg.id === aiMsgId ? { ...msg, content: msg.content + "\n\nError: " + data.error, error: true } : msg);
                    });
                }
            }
        } catch (error) {
            if (error.name !== 'AbortError') {
                console.error("Chat error", error);
                setMessages(prev => [...prev, { role: 'assistant', content: "Error: " + error.message, error: true }]);
            }
        } finally {
            setIsLoading(false);
            setCurrentStatus('');
            abortControllerRef.current = null;
        }
    }, [currentSessionId, setCurrentSessionId, settings, activeDocuments]);

    const stopGeneration = useCallback(() => {
        if (abortControllerRef.current) abortControllerRef.current.abort();
    }, []);

    const giveFeedback = useCallback(async (messageContent, feedback) => {
        setMessages(prev => prev.map(msg => msg.content === messageContent ? { ...msg, feedback } : msg));
        if (currentSessionId) {
            await apiService.saveFeedback(currentSessionId, messageContent, feedback);
        }
    }, [currentSessionId]);

    return { messages, setMessages, isLoading, currentStatus, sendMessage, stopGeneration, giveFeedback, loadSession };
}
