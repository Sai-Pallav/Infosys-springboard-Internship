const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const ragService = require('../services/aiService');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const Conversation = require('../models/Conversation');

// API Status
router.get('/status', (req, res) => {
    res.json({ status: 'API is running', timestamp: new Date() });
});

// Diagnostic Route
router.get('/test', (req, res) => {
    res.json({ message: 'Router is matching correctly' });
});

// Route List Diagnostic
router.get('/diag/routes', (req, res) => {
    const routes = [];
    router.stack.forEach((middleware) => {
        if (middleware.route) {
            routes.push({
                path: middleware.route.path,
                methods: Object.keys(middleware.route.methods)
            });
        }
    });
    res.json({ registeredRoutes: routes });
});

// Get recent sessions
router.get('/sessions', async (req, res) => {
    try {
        console.log(`[API] ${new Date().toISOString()} - GET /sessions called`);
        const conversations = await Conversation.find({}, 'sessionId title lastUpdated')
            .sort({ lastUpdated: -1 })
            .limit(20);
        res.json(conversations);
    } catch (error) {
        console.error("Error fetching sessions:", error);
        res.status(500).json({ error: "Failed to fetch sessions" });
    }
});

// Get specific session
router.get('/sessions/:id', async (req, res) => {
    try {
        const conversation = await Conversation.findOne({ sessionId: req.params.id });
        if (!conversation) {
            if (req.params.id && req.params.id.startsWith('sess-')) {
                return res.json({ sessionId: req.params.id, messages: [], title: 'New Conversation' });
            }
            return res.status(404).json({ error: "Session not found" });
        }
        res.json(conversation);
    } catch (error) {
        console.error("Error fetching session:", error);
        res.status(500).json({ error: "Failed to fetch session" });
    }
});

// Get specific session publicly (read-only for shared links)
router.get('/public/sessions/:id', async (req, res) => {
    try {
        const conversation = await Conversation.findOne({ sessionId: req.params.id });
        if (!conversation) return res.status(404).json({ error: "Session not found" });
        res.json(conversation);
    } catch (error) {
        console.error("Error fetching public session:", error);
        res.status(500).json({ error: "Failed to fetch public session" });
    }
});

// Clone session (Forking feature)
router.post('/clone', async (req, res) => {
    try {
        const { sessionId, messages, title } = req.body;
        if (!sessionId || !messages) return res.status(400).json({ error: "Missing required clone fields" });

        const newConversation = new Conversation({
            sessionId: sessionId,
            title: title || 'Forked Conversation',
            messages: messages,
            lastUpdated: new Date()
        });

        await newConversation.save();
        res.json({ success: true, sessionId });
    } catch (error) {
        console.error("Error cloning session:", error);
        res.status(500).json({ error: "Failed to clone session" });
    }
});

// Delete specific session
router.delete('/sessions/:id', async (req, res) => {
    try {
        const result = await Conversation.deleteOne({ sessionId: req.params.id });
        if (result.deletedCount === 0) return res.status(404).json({ error: "Session not found" });
        res.json({ message: "Session deleted successfully" });
    } catch (error) {
        console.error("Error deleting session:", error);
        res.status(500).json({ error: "Failed to delete session" });
    }
});

// Save feedback for a message
router.post('/sessions/:id/message/feedback', async (req, res) => {
    try {
        const { messageContent, feedback } = req.body;
        const conversation = await Conversation.findOne({ sessionId: req.params.id });
        if (!conversation) return res.status(404).json({ error: 'Session not found' });
        const msg = conversation.messages.find(m => m.content === messageContent);
        if (msg) { msg.feedback = feedback; await conversation.save(); }
        res.json({ success: true });
    } catch (error) {
        console.error('Error saving feedback:', error);
        res.status(500).json({ error: 'Failed to save feedback' });
    }
});

// Append a translation entry to a message (supports multiple translations per message)
router.post('/sessions/:id/message/translation', async (req, res) => {
    try {
        const { content, translation } = req.body;
        const conversation = await Conversation.findOne({ sessionId: req.params.id });
        if (!conversation) return res.status(404).json({ error: 'Session not found' });
        const msg = conversation.messages.find(m => m.content === content);
        if (msg) {
            if (!msg.translations) msg.translations = [];
            const idx = msg.translations.findIndex(t => t.language === translation.language);
            if (idx >= 0) msg.translations[idx] = translation;
            else msg.translations.push(translation);
            await conversation.save();
        }
        res.json({ success: true });
    } catch (error) {
        console.error('Error saving translation:', error);
        res.status(500).json({ error: 'Failed to save translation' });
    }
});

// Get unique documents (filtered by owner)
router.get('/documents', async (req, res) => {
    try {
        const { sessionId } = req.query;
        const collection = mongoose.connection.collection('vectorStore');
        const filter = sessionId ? { ownerId: sessionId } : {};
        const uniqueDocs = await collection.distinct('source', filter);
        res.json(uniqueDocs);
    } catch (error) {
        console.error("Error fetching documents:", error);
        res.status(500).json({ error: "Failed to fetch documents" });
    }
});

// Delete document chunks (filtered by owner)
router.delete('/documents/:filename', async (req, res) => {
    try {
        const filename = req.params.filename;
        const { sessionId } = req.query;
        const collection = mongoose.connection.collection('vectorStore');
        const filter = { source: filename };
        if (sessionId) filter.ownerId = sessionId;
        const result = await collection.deleteMany(filter);
        res.json({ message: `Deleted ${result.deletedCount} chunks for ${filename}` });
    } catch (error) {
        console.error("Error deleting document:", error);
        res.status(500).json({ error: "Failed to delete document" });
    }
});

// Streaming Chat Endpoint
router.post('/chat', async (req, res) => {
    try {
        const { query, sessionId, model, systemPrompt, activeDocuments, quotedContext } = req.body;
        if (!query) return res.status(400).json({ error: 'Query is required' });

        if (query.length > 2000) {
            return res.status(400).json({ error: 'Query too long. Max 2000 characters.' });
        }

        // Set headers for SSE
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        let conversation;
        if (sessionId) {
            conversation = await Conversation.findOne({ sessionId });
        }

        if (!conversation) {
            const title = query.length > 50 ? query.substring(0, 47) + '...' : query;
            try {
                conversation = await Conversation.findOneAndUpdate(
                    { sessionId: sessionId || ('anonymous-' + Date.now()) },
                    { $setOnInsert: { sessionId, title, messages: [] } },
                    { upsert: true, new: true }
                );
            } catch (dupErr) {
                if (dupErr.code === 11000) {
                    // Another request already created it — just fetch it
                    conversation = await Conversation.findOne({ sessionId });
                } else {
                    throw dupErr;
                }
            }
        }

        if (conversation.messages.length === 0 && (!conversation.title || conversation.title === 'New Conversation')) {
            conversation.title = query.length > 50 ? query.substring(0, 47) + '...' : query;
        }

        const history = conversation.messages.slice(-10).map(msg => ({
            role: msg.role,
            content: msg.content
        }));

        ragService.generateAnswerStream(query, history, { model, systemPrompt, activeDocuments, sessionId },
            (text) => {
                res.write(`data: ${JSON.stringify({ type: 'chunk', text })}\n\n`);
            },
            async (metadata) => {
                // Re-fetch conversation to avoid stale state conflicts
                const freshConv = await Conversation.findOne({ sessionId }) || conversation;
                freshConv.messages.push({ role: 'user', content: query, quotedContext: quotedContext });
                freshConv.messages.push({
                    role: 'assistant',
                    content: metadata.answer,
                    sources: metadata.sources || [],
                    followups: metadata.followups || []
                });
                freshConv.lastUpdated = new Date();
                await freshConv.save();

                res.write(`data: ${JSON.stringify({ type: 'metadata', sources: metadata.sources || [], followups: metadata.followups || [] })}\n\n`);
                res.end();
            },
            (status) => {
                res.write(`data: ${JSON.stringify({ type: 'status', text: status })}\n\n`);
            },
            (error) => {
                console.error("Stream Error:", error);
                res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
                res.end();
            }
        );

    } catch (error) {
        console.error("Chat Request Error:", error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// --- File Upload Setup ---
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        // Sanitize filename
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_'));
    }
});

const upload = multer({ storage: storage });

// Upload Endpoint
router.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
    }

    const filePath = req.file.path;
    console.log(`[Upload] Processing file: ${filePath}`);

    // Spawn Python ingestion script
    // Note: Assuming we are in server/ directory when running node
    const pythonScriptPath = path.join(__dirname, '../python_engine/ingest.py');

    // Use python3 (standard for Render/Linux) or custom path
    const pythonCommand = process.env.PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3');
    const sessionId = req.body.sessionId || 'global';
    const args = [pythonScriptPath, filePath, sessionId];
    const pythonProcess = spawn(pythonCommand, args);

    // Add a timeout for uploads (60 seconds)
    const timeout = setTimeout(() => {
        pythonProcess.kill();
        console.error(`[Upload] Python script timed out for file: ${filePath}`);
    }, 60000);

    let output = "";
    let errorOutput = "";

    pythonProcess.stdout.on('data', (data) => {
        output += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
        errorOutput += data.toString();
    });

    pythonProcess.on('error', (err) => {
        clearTimeout(timeout);
        console.error(`[Ingest Spawn Error]: ${err.message}`);
        errorOutput += `\nSpawn Error: ${err.message}`;
    });

    pythonProcess.on('close', (code) => {
        clearTimeout(timeout);
        const exitMessage = code === 0 ? "success" : `failed with code ${code}`;
        console.log(`[Upload] Python process finished with: ${exitMessage}`);

        if (code !== 0) {
            console.error(`[Upload Details] Stderr: ${errorOutput}`);
        }

        // Clean up file after processing
        try {
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                console.log(`[Upload] Cleaned up file: ${filePath}`);
            }
        } catch (cleanupErr) {
            console.error(`[Upload] Failed to delete file: ${filePath}`, cleanupErr);
        }

        if (code === 0) {
            res.json({ message: "File processed successfully", details: output });
        } else {
            console.error(`[Upload Failed] Code: ${code}, Error: ${errorOutput}`);
            res.status(500).json({
                error: "Ingestion failed",
                details: errorOutput || "Unknown python script error",
                exitCode: code
            });
        }
    });
});

// Ingest Web URL Endpoint
router.post('/ingest-url', async (req, res) => {
    const { url, isDeep } = req.body;
    if (!url) {
        return res.status(400).json({ error: "No URL provided" });
    }

    console.log(`[URL Ingest] Processing URL: ${url} (Deep: ${isDeep})`);

    const pythonScriptPath = path.join(__dirname, '../python_engine/scrape.py');
    const pythonCommand = process.env.PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3');

    const sessionId = req.body.sessionId || 'global';
    const args = [pythonScriptPath, url];
    if (isDeep) args.push('--deep');
    args.push(sessionId);

    const pythonProcess = spawn(pythonCommand, args);

    const timeout = setTimeout(() => {
        pythonProcess.kill();
        console.error(`[URL Ingest] Python script timed out for URL: ${url}`);
    }, 300000); // 5 minute timeout for large embeddings

    let output = "";
    let errorOutput = "";

    pythonProcess.stdout.on('data', (data) => {
        output += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
        errorOutput += data.toString();
    });

    pythonProcess.on('error', (err) => {
        clearTimeout(timeout);
        console.error(`[URL Ingest Spawn Error]: ${err.message}`);
        errorOutput += `\nSpawn Error: ${err.message}`;
    });

    pythonProcess.on('close', (code) => {
        clearTimeout(timeout);
        const exitMessage = code === 0 ? "success" : `failed with code ${code}`;
        console.log(`[URL Ingest] Python process finished with: ${exitMessage}`);

        if (code !== 0) {
            console.error(`[URL Ingest Details] Stderr: ${errorOutput}`);
        }

        if (code === 0) {
            try {
                const parsedOutput = JSON.parse(output.trim());
                res.json({ message: parsedOutput.message || "URL processed successfully", details: parsedOutput });
            } catch (e) {
                res.json({ message: "URL processed successfully, but output parsing failed", details: output });
            }
        } else {
            console.error(`[URL Ingest Failed] Code: ${code}, Error: ${errorOutput}`);
            res.status(500).json({
                error: "URL Ingestion failed",
                details: errorOutput || "Unknown python script error",
                exitCode: code
            });
        }
    });
});

// Translation Endpoint
router.post('/translate', async (req, res) => {
    try {
        const { text, language } = req.body;
        if (!text || !language) {
            return res.status(400).json({ error: "Missing text or language" });
        }

        const result = await ragService.translateText(text, language);
        res.json(result);
    } catch (error) {
        console.error("Translation Endpoint Error:", error);
        res.status(500).json({ error: "Failed to translate content" });
    }
});

// Update specific message translation
router.post('/sessions/:id/message/translation', async (req, res) => {
    try {
        const { id } = req.params;
        const { content, translation } = req.body;

        let conversation = await Conversation.findOne({ sessionId: id });
        if (!conversation) {
            conversation = new Conversation({ sessionId: id, messages: [{ content: content, role: 'assistant' }] });
            console.log(`[Persistence] Created prospective session for translation: ${id}`);
        }

        const message = conversation.messages.find(msg => msg.content === content);
        if (message) {
            message.translation = translation;
            await conversation.save();
            res.json({ success: true });
        } else {
            if (conversation.isNew) {
                conversation.messages[0].translation = translation;
                await conversation.save();
                return res.json({ success: true });
            }
            res.status(404).json({ error: "Message not found" });
        }
    } catch (error) {
        console.error("Persistence Error:", error);
        res.status(500).json({ error: "Failed to persist translation" });
    }
});

// Update specific message context search
router.post('/sessions/:id/message/context-search', async (req, res) => {
    try {
        const { id } = req.params;
        const { messageContent, contextSearch } = req.body;

        let conversation = await Conversation.findOne({ sessionId: id });
        if (!conversation) {
            conversation = new Conversation({ sessionId: id, messages: [{ content: messageContent, role: 'assistant' }] });
            console.log(`[Persistence] Created prospective session for context search: ${id}`);
        }

        const message = conversation.messages.find(msg => msg.content === messageContent);
        if (message) {
            if (!message.contextSearches) message.contextSearches = [];
            message.contextSearches.push(contextSearch);
            await conversation.save();
            res.json({ success: true });
        } else {
            if (conversation.isNew) {
                if (!conversation.messages[0].contextSearches) conversation.messages[0].contextSearches = [];
                conversation.messages[0].contextSearches.push(contextSearch);
                await conversation.save();
                return res.json({ success: true });
            }
            res.status(404).json({ error: "Message not found" });
        }
    } catch (error) {
        console.error("Context Search Persistence Error:", error);
        res.status(500).json({ error: "Failed to persist context search" });
    }
});

// Update specific message feedback
router.post('/sessions/:id/message/feedback', async (req, res) => {
    try {
        const { id } = req.params;
        const { messageContent, feedback } = req.body;
        console.log(`[API] ${new Date().toISOString()} - POST feedback for session: ${id}`);
        console.log(`[API] Body: ${JSON.stringify(req.body).substring(0, 100)}...`);

        let conversation = await Conversation.findOne({ sessionId: id });
        if (!conversation) {
            // Create prospective session if it doesn't exist to allow immediate feedback
            conversation = new Conversation({
                sessionId: id,
                messages: [{ role: 'assistant', content: messageContent }]
            });
            console.log(`[Persistence] Created prospective session for feedback: ${id}`);
        }

        // More robust matching: trim and handle slight variations
        const cleanedContent = messageContent.trim();
        const message = conversation.messages.find(msg =>
            msg.content.trim() === cleanedContent ||
            msg.content.includes(cleanedContent.substring(0, 50))
        );

        if (message) {
            message.feedback = feedback;
            await conversation.save();
            res.json({ success: true });
        } else {
            res.status(404).json({ error: "Message not found" });
        }
    } catch (error) {
        console.error("Feedback Persistence Error:", error);
        res.status(500).json({ error: "Failed to persist feedback" });
    }
});

// Selection Context Search Endpoint
router.post('/context-search', async (req, res) => {
    try {
        const { selectedText, query, model, activeDocuments } = req.body;
        if (!selectedText || !query) {
            return res.status(400).json({ error: "Missing selection or query" });
        }

        const result = await ragService.generateContextualAnswer(selectedText, query, model || 'llama-3.1-8b-instant', activeDocuments || []);
        res.json(result);
    } catch (error) {
        console.error("Context Search Error:", error);
        res.status(500).json({ error: "Failed to process selection search" });
    }
});

module.exports = router;
