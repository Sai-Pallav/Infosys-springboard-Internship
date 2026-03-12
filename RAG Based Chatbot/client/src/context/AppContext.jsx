import { useState, useEffect, useRef } from 'react';
import { apiService } from '../services/apiService';
import { AppContext } from './AppContextCore';
import { API_BASE } from '../config';

export function AppProvider({ children }) {
    const [settings, setSettings] = useState(() => {
        const saved = localStorage.getItem('rag_settings');
        const defaultSettings = {
            model: 'llama-3.1-8b-instant',
            temperature: 0.7,
            top_p: 1.0,
            systemPrompt: '',
            darkMode: window.matchMedia('(prefers-color-scheme: dark)').matches
        };

        if (saved) {
            const parsed = JSON.parse(saved);
            // Migration: help users avoid decommissioned models
            const validModels = ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile'];
            if (!validModels.includes(parsed.model)) {
                parsed.model = 'llama-3.1-8b-instant';
            }
            return { ...defaultSettings, ...parsed };
        }
        return defaultSettings;
    });

    const [backendStatus, setBackendStatus] = useState('offline');
    const [currentSessionId, setCurrentSessionId] = useState(localStorage.getItem('rag_session_id') || '');
    const darkModeRef = useRef(settings.darkMode);

    useEffect(() => {
        localStorage.setItem('rag_settings', JSON.stringify(settings));
        darkModeRef.current = settings.darkMode;
        if (settings.darkMode) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [settings]);

    useEffect(() => {
        localStorage.setItem('rag_session_id', currentSessionId);
    }, [currentSessionId]);

    const checkBackendStatus = async () => {
        try {
            const healthUrl = `${apiService.API_BASE || API_BASE}/health`;
            const res = await fetch(healthUrl);
            if (res.ok) setBackendStatus('online');
            else setBackendStatus('error');
        } catch {
            setBackendStatus('offline');
        }
    };

    useEffect(() => {
        checkBackendStatus();
        const id = setInterval(checkBackendStatus, 30000);
        return () => clearInterval(id);
    }, []);

    const showToast = async (type, message) => {
        const { toast } = await import('react-hot-toast');
        if (type === 'success') toast.success(message);
        else if (type === 'error') toast.error(message);
        else toast(message);
    };

    return (
        <AppContext.Provider value={{
            settings, setSettings,
            backendStatus, setBackendStatus,
            currentSessionId, setCurrentSessionId,
            showToast,
            darkModeRef,
            checkBackendStatus
        }}>
            {children}
        </AppContext.Provider>
    );
}
