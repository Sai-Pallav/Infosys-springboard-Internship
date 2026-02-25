const express = require('express');
const router = express.Router();
const Conversation = require('../models/Conversation');

// GET /api/sessions - Get recent sessions
router.get('/', async (req, res, next) => {
    try {
        const conversations = await Conversation.find({}, 'sessionId title lastUpdated isPinned messages')
            .sort({ lastUpdated: -1 })
            .limit(50);
        res.json(conversations);
    } catch (error) {
        next(error);
    }
});

// GET /api/sessions/:id - Get specific session
router.get('/:id', async (req, res, next) => {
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
        next(error);
    }
});

// GET /api/sessions/public/:id - Get specific session publicly
router.get('/public/:id', async (req, res, next) => {
    try {
        const conversation = await Conversation.findOne({ sessionId: req.params.id });
        if (!conversation) return res.status(404).json({ error: "Session not found" });
        res.json(conversation);
    } catch (error) {
        next(error);
    }
});

// POST /api/sessions/clone - Clone session (Forking feature)
router.post('/clone', async (req, res, next) => {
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
        next(error);
    }
});

// PATCH /api/sessions/:id - Rename session
router.patch('/:id', async (req, res, next) => {
    try {
        const { title, isPinned } = req.body;
        const update = {};
        if (title !== undefined) update.title = title;
        if (isPinned !== undefined) update.isPinned = isPinned;

        const result = await Conversation.updateOne({ sessionId: req.params.id }, { $set: update });
        if (result.matchedCount === 0) return res.status(404).json({ error: "Session not found" });
        res.json({ success: true });
    } catch (error) {
        next(error);
    }
});

// DELETE /api/sessions/:id - Delete specific session
router.delete('/:id', async (req, res, next) => {
    try {
        const result = await Conversation.deleteOne({ sessionId: req.params.id });
        res.json({ message: "Session deleted or not found", success: true });
    } catch (error) {
        next(error);
    }
});

// POST /api/sessions/clear - Bulk delete sessions
router.post('/clear', async (req, res, next) => {
    try {
        const { sessionIds } = req.body;
        if (!sessionIds || !Array.isArray(sessionIds)) {
            return res.status(400).json({ error: "Invalid sessionIds" });
        }
        await Conversation.deleteMany({ sessionId: { $in: sessionIds } });
        res.json({ message: "Sessions deleted successfully" });
    } catch (error) {
        next(error);
    }
});

// POST /api/sessions/:id/message/feedback - Save feedback
router.post('/:id/message/feedback', async (req, res, next) => {
    try {
        const { messageContent, feedback } = req.body;
        const sessionId = req.params.id;

        let conversation = await Conversation.findOne({ sessionId });
        if (!conversation) {
            // Create prospective session if it doesn't exist
            conversation = new Conversation({
                sessionId,
                messages: [{ role: 'assistant', content: messageContent }]
            });
        }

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
        next(error);
    }
});

// POST /api/sessions/:id/message/translation - Save translation
router.post('/:id/message/translation', async (req, res, next) => {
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
            res.json({ success: true });
        } else {
            res.status(404).json({ error: "Message not found" });
        }
    } catch (error) {
        next(error);
    }
});

module.exports = router;
