const express = require('express');
const router = express.Router();
const Conversation = require('../models/Conversation');
const ragService = require('../services/aiService');

// POST /api/chat - Streaming Chat Endpoint
router.post('/', async (req, res, next) => {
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
            conversation = await Conversation.findOneAndUpdate(
                { sessionId: sessionId || ('anonymous-' + Date.now()) },
                { $setOnInsert: { sessionId, title, messages: [] } },
                { upsert: true, new: true }
            );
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
                const freshConv = await Conversation.findOne({ sessionId }) || conversation;
                freshConv.messages.push({ role: 'user', content: query, quotedContext: quotedContext });
                freshConv.messages.push({
                    role: 'assistant',
                    content: metadata.answer || ' ', // Prevent Mongoose validation error
                    sources: metadata.sources || [],
                    followups: metadata.followups || [],
                    needsFallback: metadata.needs_fallback || false
                });
                freshConv.lastUpdated = new Date();
                await freshConv.save();

                res.write(`data: ${JSON.stringify({
                    type: 'metadata',
                    answer: metadata.answer || '',
                    sources: metadata.sources || [],
                    followups: metadata.followups || [],
                    from_database: metadata.from_database || false,
                    needsFallback: metadata.needs_fallback || false
                })}\n\n`);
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
        next(error);
    }
});

// POST /api/chat/translate - Direct translation endpoint
router.post('/translate', async (req, res, next) => {
    try {
        const { text, language } = req.body;
        if (!text || !language) return res.status(400).json({ error: "Missing text or language" });
        const result = await ragService.translateText(text, language);
        res.json(result);
    } catch (error) {
        next(error);
    }
});

// POST /api/chat/context-search - Context search for selections
router.post('/context-search', async (req, res, next) => {
    try {
        const { selectedText, query, model, activeDocuments } = req.body;
        if (!selectedText || !query) return res.status(400).json({ error: "Missing selection or query" });
        const result = await ragService.generateContextualAnswer(selectedText, query, model, activeDocuments);
        res.json(result);
    } catch (error) {
        next(error);
    }
});

module.exports = router;
