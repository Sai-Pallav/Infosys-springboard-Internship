import { useState, useCallback } from 'react';
import { apiService } from '../services/apiService';

export function useDocuments() {
    const [isIngesting, setIsIngesting] = useState(false);
    const [documents, setDocuments] = useState([]);
    const [activeDocuments, setActiveDocuments] = useState([]);

    const fetchDocuments = useCallback(async () => {
        try {
            const data = await apiService.getDocuments();
            setDocuments(data);
            setActiveDocuments(data);
        } catch (e) {
            console.error("Load docs error", e);
        }
    }, []);

    const uploadFile = useCallback(async (file) => {
        setIsIngesting(true);
        try {
            const res = await apiService.uploadFile(file);
            await fetchDocuments();
            return res;
        } catch (e) {
            console.error("Upload error", e);
            throw e;
        } finally {
            setIsIngesting(false);
        }
    }, [fetchDocuments]);

    const ingestUrl = useCallback(async (url, isDeep = false) => {
        setIsIngesting(true);
        try {
            const res = await apiService.ingestUrl(url, isDeep);
            await fetchDocuments();
            return res;
        } catch (e) {
            console.error("Ingest error", e);
            throw e;
        } finally {
            setIsIngesting(false);
        }
    }, [fetchDocuments]);

    const removeDocument = useCallback(async (filename) => {
        try {
            await apiService.deleteDocument(filename);
            setDocuments(prev => prev.filter(d => d !== filename));
            setActiveDocuments(prev => prev.filter(d => d !== filename));
        } catch (e) {
            console.error("Delete doc error", e);
        }
    }, []);

    const renameDocument = useCallback(async (filename, newFilename) => {
        try {
            await apiService.renameDocument(filename, newFilename);
            setDocuments(prev => prev.map(d => d === filename ? newFilename : d));
            setActiveDocuments(prev => prev.map(d => d === filename ? newFilename : d));
        } catch (e) {
            console.error("Rename doc error", e);
        }
    }, []);

    return { documents, setDocuments, activeDocuments, setActiveDocuments, fetchDocuments, uploadFile, ingestUrl, removeDocument, renameDocument, isIngesting };
}
