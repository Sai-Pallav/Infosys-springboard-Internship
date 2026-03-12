import { API_BASE } from '../config';

class APIService {
    // --- Sessions ---
    async getSessions() {
        const res = await fetch(`${API_BASE}/sessions`);
        if (!res.ok) throw new Error('Failed to load sessions');
        return res.json();
    }

    async getSession(id) {
        const res = await fetch(`${API_BASE}/sessions/${id}`);
        if (!res.ok) throw new Error('Failed to load session');
        return res.json();
    }

    async deleteSession(id) {
        const res = await fetch(`${API_BASE}/sessions/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete session');
        return res.json();
    }

    async renameSession(id, title) {
        const res = await fetch(`${API_BASE}/sessions/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title })
        });
        if (!res.ok) throw new Error('Failed to rename session');
        return res.json();
    }

    async togglePinSession(id, isPinned) {
        const res = await fetch(`${API_BASE}/sessions/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isPinned })
        });
        if (!res.ok) throw new Error('Failed to pin/unpin session');
        return res.json();
    }

    async deleteSessions(sessionIds) {
        const res = await fetch(`${API_BASE}/sessions/clear`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionIds })
        });
        if (!res.ok) throw new Error('Failed to bulk delete sessions');
        return res.json();
    }

    async saveFeedback(sessionId, messageContent, feedback) {
        const res = await fetch(`${API_BASE}/sessions/${sessionId}/message/feedback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messageContent, feedback })
        });
        if (!res.ok) throw new Error('Failed to save feedback');
        return res.json();
    }

    async saveTranslation(sessionId, messageContent, translation) {
        const res = await fetch(`${API_BASE}/sessions/${sessionId}/message/translation`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: messageContent, translation })
        });
        if (!res.ok) throw new Error('Failed to save translation');
        return res.json();
    }

    // --- Documents ---
    async getDocuments() {
        const url = `${API_BASE}/documents`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Failed to load documents');
        return res.json();
    }

    async deleteDocument(filename) {
        const url = `${API_BASE}/documents/${filename}`;
        const res = await fetch(url, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete document');
        return res.json();
    }

    async renameDocument(filename, newFilename) {
        const url = `${API_BASE}/documents/${filename}`;
        const res = await fetch(url, { 
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ newFilename })
        });
        if (!res.ok) throw new Error('Failed to rename document');
        return res.json();
    }

    async uploadFile(file) {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch(`${API_BASE}/documents/upload`, {
            method: 'POST',
            body: formData
        });
        if (!res.ok) throw new Error('Upload failed');
        return res.json();
    }

    async ingestUrl(url, isDeep = false) {
        const res = await fetch(`${API_BASE}/documents/ingest-url`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url, isDeep })
        });
        if (!res.ok) {
            let errMsg = 'URL ingestion failed';
            try {
                const errData = await res.json();
                errMsg = errData.error || errMsg;
                // Clean up verbose Python error messages
                if (errMsg.includes('Python script') && errMsg.includes('Stderr:')) {
                    const stderrMatch = errMsg.match(/Stderr: (.+)/);
                    if (stderrMatch) errMsg = stderrMatch[1].trim();
                }
            } catch (_) { }
            throw new Error(errMsg);
        }
        return res.json();
    }

    // --- Chat & AI ---
    async *chatStream(payload, abortSignal) {
        const response = await fetch(`${API_BASE}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: abortSignal
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(errText || 'Chat request failed');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = "";

        while (true) {
            const { value, done } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n\n');
            buffer = lines.pop() || "";

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    try {
                        yield JSON.parse(line.slice(6));
                    } catch (e) {
                        console.warn("SSE parse error", e);
                    }
                }
            }
        }
    }

    async translate(text, language) {
        const res = await fetch(`${API_BASE}/chat/translate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, language })
        });
        if (!res.ok) throw new Error('Translation failed');
        return res.json();
    }

    async contextSearch(payload) {
        const res = await fetch(`${API_BASE}/chat/context-search`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('Context search failed');
        return res.json();
    }
}

export const apiService = new APIService();
