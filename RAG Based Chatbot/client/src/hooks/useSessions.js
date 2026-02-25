import { useState, useCallback, useEffect } from 'react';
import { apiService } from '../services/apiService';

export function useSessions(currentSessionId, setCurrentSessionId) {
    const [sessions, setSessions] = useState([]);

    const fetchSessions = useCallback(async () => {
        try {
            const data = await apiService.getSessions();
            const mapped = data.map(s => ({
                id: s.sessionId,
                title: s.title || `Chat ${new Date(s.lastUpdated).toLocaleString()}`,
                lastUpdated: s.lastUpdated,
                isPinned: s.isPinned || false,
                messages: s.messages || []
            }));
            setSessions(mapped);
        } catch (error) {
            console.error("Fetch sessions error", error);
        }
    }, []);

    useEffect(() => {
        fetchSessions();
    }, [fetchSessions]);

    const deleteSession = useCallback(async (id, createNewSession) => {
        // Optimistic update
        setSessions(prev => prev.filter(s => s.id !== id));
        if (currentSessionId === id && createNewSession) {
            createNewSession();
        }

        try {
            await apiService.deleteSession(id);
        } catch (e) {
            console.error("Delete session error", e);
            // Optionally fetch sessions again to sync if it really failed
            fetchSessions();
        }
    }, [currentSessionId, fetchSessions]);

    const renameSession = useCallback(async (id, newTitle) => {
        try {
            await apiService.renameSession(id, newTitle);
            setSessions(prev => prev.map(s => s.id === id ? { ...s, title: newTitle } : s));
        } catch (e) {
            console.error("Rename session error", e);
        }
    }, []);

    const togglePin = useCallback(async (id, currentPinned) => {
        try {
            const newPinned = !currentPinned;
            await apiService.togglePinSession(id, newPinned);
            setSessions(prev => prev.map(s => s.id === id ? { ...s, isPinned: newPinned } : s));
        } catch (e) {
            console.error("Toggle pin error", e);
        }
    }, []);

    const clearAllSessions = useCallback(async (createNewSession) => {
        try {
            const ids = sessions.map(s => s.id);
            if (ids.length > 0) {
                await apiService.deleteSessions(ids);
            }
            setSessions([]);
            if (createNewSession) createNewSession();
        } catch (e) {
            console.error("Clear all error", e);
        }
    }, [sessions]);

    return { sessions, setSessions, fetchSessions, deleteSession, renameSession, togglePin, clearAllSessions };
}
