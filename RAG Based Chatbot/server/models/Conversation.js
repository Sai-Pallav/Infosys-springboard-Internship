const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
    role: {
        type: String,
        required: true,
        enum: ['user', 'assistant']
    },
    content: {
        type: String,
        required: true
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    sources: {
        type: Array,
        default: []
    },
    translations: [{
        selectedText: String,
        translatedText: String,
        language: String
    }],
    contextSearches: [{
        query: String,
        answer: String,
        selection: String
    }],
    feedback: {
        type: String,
        enum: ['up', 'down', null],
        default: null
    },
    quotedContext: {
        type: String,
        default: null
    }
});

const ConversationSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        unique: true
    },
    title: {
        type: String,
        default: 'New Conversation'
    },
    messages: [MessageSchema],
    lastUpdated: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Conversation', ConversationSchema);
