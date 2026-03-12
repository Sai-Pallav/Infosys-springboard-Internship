const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const PythonShell = require('../utils/pythonShell');

// --- File Upload Setup ---
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_'));
    }
});

const upload = multer({ storage: storage });

// GET /api/documents - Get unique documents
router.get('/', async (req, res, next) => {
    try {
        const collection = mongoose.connection.collection('vectorStore');
        const uniqueDocs = await collection.distinct('source');
        res.json(uniqueDocs);
    } catch (error) {
        next(error);
    }
});

// DELETE /api/documents/:filename - Delete document chunks
router.delete('/:filename', async (req, res, next) => {
    try {
        const filename = req.params.filename;
        const collection = mongoose.connection.collection('vectorStore');
        const result = await collection.deleteMany({ source: filename });
        res.json({ message: `Deleted ${result.deletedCount} chunks for ${filename}` });
    } catch (error) {
        next(error);
    }
});

// PATCH /api/documents/:filename - Rename document chunks
router.patch('/:filename', async (req, res, next) => {
    try {
        const filename = req.params.filename;
        const { newFilename } = req.body;
        if (!newFilename) return res.status(400).json({ error: "New filename required" });

        const collection = mongoose.connection.collection('vectorStore');
        const result = await collection.updateMany(
            { source: filename },
            { $set: { source: newFilename } }
        );
        res.json({ message: `Renamed ${result.modifiedCount} chunks from ${filename} to ${newFilename}` });
    } catch (error) {
        next(error);
    }
});

// POST /api/documents/upload - Upload and ingest file
router.post('/upload', upload.single('file'), async (req, res, next) => {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const filePath = req.file.path;

    try {
        const output = await PythonShell.run('ingest.py', [filePath]);
        // Clean up file after processing
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        res.json({ message: "File processed successfully", details: output });
    } catch (error) {
        // Clean up file if it exists
        if (fs.existsSync(filePath)) try { fs.unlinkSync(filePath); } catch (e) { }
        next(error);
    }
});

// POST /api/documents/ingest-url - Ingest Web URL
router.post('/ingest-url', async (req, res, next) => {
    const { url, isDeep } = req.body;
    if (!url) return res.status(400).json({ error: "No URL provided" });

    const args = [url];
    if (isDeep) args.push('--deep');

    try {
        const output = await PythonShell.run('scrape.py', args, null, 300000); // 5 min timeout
        try {
            const parsedOutput = JSON.parse(output);
            res.json({ message: parsedOutput.message || "URL processed successfully", details: parsedOutput });
        } catch (e) {
            res.json({ message: "URL processed successfully", details: output });
        }
    } catch (error) {
        next(error);
    }
});

module.exports = router;
