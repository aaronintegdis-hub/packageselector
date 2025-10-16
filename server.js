#!/usr/bin/env node
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { promises: fsPromises } = fs;
const crypto = require('crypto');

let pdfParse;
try {
    pdfParse = require('pdf-parse');
} catch (error) {
    pdfParse = null;
    console.warn('[Blueprint Processor] pdf-parse not installed, falling back to basic text extraction.');
}

let visionClient = null;
try {
    const vision = require('@google-cloud/vision');
    visionClient = new vision.ImageAnnotatorClient();
} catch (error) {
    visionClient = null;
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        console.warn('[Blueprint Processor] Google Vision client failed to initialize:', error.message);
    }
}

let S3Client;
let PutObjectCommand;
try {
    ({ S3Client, PutObjectCommand } = require('@aws-sdk/client-s3'));
} catch (error) {
    S3Client = null;
    PutObjectCommand = null;
}

const PORT = process.env.PORT || 3000;
const MAX_FILE_SIZE = parseInt(process.env.BLUEPRINT_MAX_BYTES || 15 * 1024 * 1024, 10);
const uploadsDir = path.join(__dirname, 'uploads');
const dataDir = path.join(__dirname, 'data');
const dataFilePath = path.join(dataDir, 'quotes.json');
const app = express();

const useS3 = Boolean(process.env.S3_BUCKET && S3Client);
const s3Client = useS3 ? new S3Client({ region: process.env.AWS_REGION || 'us-east-1' }) : null;

app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
    if (req.method === 'OPTIONS') {
        return res.sendStatus(204);
    }
    next();
});
app.use('/uploads', express.static(uploadsDir));

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE },
    fileFilter: (req, file, cb) => {
        const allowedExtensions = ['.pdf', '.png'];
        const allowedMime = ['application/pdf', 'image/png'];
        const ext = path.extname(file.originalname || '').toLowerCase();
        if (!allowedExtensions.includes(ext) || !allowedMime.includes(file.mimetype)) {
            const error = new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname);
            error.message = 'Blueprints must be uploaded as PDF or PNG files.';
            return cb(error);
        }
        cb(null, true);
    }
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.post('/api/quotes/:quoteId/blueprints', upload.single('blueprint'), async (req, res, next) => {
    try {
        const quoteId = sanitizeQuoteId(req.params.quoteId || req.body.quoteId);
        if (!quoteId) {
            return res.status(400).json({ message: 'A valid quote identifier is required.' });
        }
        if (!req.file) {
            return res.status(400).json({ message: 'Blueprint file is required.' });
        }

        const note = typeof req.body.note === 'string' ? req.body.note.trim() : null;
        const storageKey = buildStorageKey(quoteId, req.file.originalname);
        const fileUrl = await persistBlueprintFile(storageKey, req.file);
        const processing = await processBlueprint(req.file);

        const blueprintRecord = {
            id: crypto.randomUUID(),
            quoteId,
            storageKey,
            url: fileUrl,
            originalName: req.file.originalname,
            fileSize: req.file.size,
            mimeType: req.file.mimetype,
            uploadedAt: new Date().toISOString(),
            note: note || null,
            status: 'Processed',
            processing
        };

        const store = await loadQuoteStore();
        if (!store.quotes[quoteId]) {
            store.quotes[quoteId] = { blueprints: [], updatedAt: null };
        }
        store.quotes[quoteId].blueprints.unshift(blueprintRecord);
        store.quotes[quoteId].updatedAt = new Date().toISOString();
        await saveQuoteStore(store);

        res.status(201).json({ blueprint: blueprintRecord });
    } catch (error) {
        next(error);
    }
});

app.get('/api/quotes/:quoteId/blueprints', async (req, res, next) => {
    try {
        const quoteId = sanitizeQuoteId(req.params.quoteId);
        if (!quoteId) {
            return res.status(400).json({ message: 'Invalid quote identifier.' });
        }
        const store = await loadQuoteStore();
        const record = store.quotes[quoteId];
        res.json({
            quoteId,
            blueprints: record ? record.blueprints : []
        });
    } catch (error) {
        next(error);
    }
});

app.get('/api/quotes/:quoteId/blueprints/:blueprintId', async (req, res, next) => {
    try {
        const quoteId = sanitizeQuoteId(req.params.quoteId);
        const blueprintId = req.params.blueprintId;
        if (!quoteId || !blueprintId) {
            return res.status(400).json({ message: 'Invalid blueprint reference.' });
        }
        const store = await loadQuoteStore();
        const blueprint = store.quotes[quoteId]?.blueprints.find(item => item.id === blueprintId);
        if (!blueprint) {
            return res.status(404).json({ message: 'Blueprint not found.' });
        }
        res.json({ blueprint });
    } catch (error) {
        next(error);
    }
});

app.patch('/api/quotes/:quoteId/blueprints/:blueprintId/reconcile', async (req, res, next) => {
    try {
        const quoteId = sanitizeQuoteId(req.params.quoteId);
        const blueprintId = req.params.blueprintId;
        if (!quoteId || !blueprintId) {
            return res.status(400).json({ message: 'Invalid blueprint reference.' });
        }
        const store = await loadQuoteStore();
        const quoteRecord = store.quotes[quoteId];
        if (!quoteRecord) {
            return res.status(404).json({ message: 'Quote not found.' });
        }
        const blueprint = quoteRecord.blueprints.find(item => item.id === blueprintId);
        if (!blueprint) {
            return res.status(404).json({ message: 'Blueprint not found.' });
        }

        const manualCounts = sanitizeCounts(req.body?.manualCounts);
        const reconciledCounts = sanitizeCounts(req.body?.reconciledCounts);
        const note = typeof req.body?.note === 'string' ? req.body.note.trim() : undefined;

        if (manualCounts) blueprint.reviewedManualCounts = manualCounts;
        if (reconciledCounts) blueprint.reconciledCounts = reconciledCounts;
        blueprint.status = 'Reconciled';
        blueprint.reconciledAt = new Date().toISOString();
        if (note !== undefined) blueprint.note = note.length ? note : null;

        quoteRecord.updatedAt = new Date().toISOString();
        await saveQuoteStore(store);

        res.json({ blueprint });
    } catch (error) {
        next(error);
    }
});

app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).json({ message: err.message || 'File upload failed.' });
    }
    console.error('[Blueprint API Error]', err);
    res.status(err.statusCode || 500).json({ message: err.message || 'Unexpected server error.' });
});

async function processBlueprint(file) {
    const warnings = [];
    let text = '';
    if (file.mimetype === 'application/pdf') {
        if (pdfParse) {
            try {
                const parsed = await pdfParse(file.buffer);
                text = parsed.text || '';
            } catch (error) {
                warnings.push('Failed to parse PDF contents, using fallback text extraction.');
                text = file.buffer.toString('utf8');
            }
        } else {
            warnings.push('pdf-parse module is not installed; using fallback text extraction.');
            text = file.buffer.toString('utf8');
        }
    } else if (file.mimetype === 'image/png') {
        if (visionClient) {
            try {
                const [result] = await visionClient.documentTextDetection({ image: { content: file.buffer } });
                text = result?.fullTextAnnotation?.text || '';
            } catch (error) {
                warnings.push('OCR processing failed, using fallback binary to text.');
                text = file.buffer.toString('utf8');
            }
        } else {
            warnings.push('Google Vision OCR is not configured; using fallback binary to text.');
            text = file.buffer.toString('utf8');
        }
    } else {
        text = file.buffer.toString('utf8');
    }

    const parsedCounts = analyzeBlueprintText(text);
    return {
        parsedAt: new Date().toISOString(),
        parsedCounts,
        textPreview: text ? text.substring(0, 2000) : null,
        extractionMethod: determineExtractionMethod(file.mimetype),
        warnings
    };
}

function analyzeBlueprintText(text) {
    const counts = {
        interiorDoors: null,
        exteriorDoors: null,
        windows: null,
        trimLinearFeet: null
    };
    if (!text) return counts;

    const normalized = text.replace(/\r/g, '');
    counts.interiorDoors = findNumericValue(normalized, [
        /interior\s+doors?\D+(\d{1,4})/i,
        /int\.?\s+doors?\D+(\d{1,4})/i,
        /doors?\s*\(int\.?\)\D+(\d{1,4})/i
    ]);
    counts.exteriorDoors = findNumericValue(normalized, [
        /exterior\s+doors?\D+(\d{1,4})/i,
        /ext\.?\s+doors?\D+(\d{1,4})/i,
        /garage\s+doors?\D+(\d{1,4})/i
    ]);
    counts.windows = findNumericValue(normalized, [
        /windows?\D+(\d{1,4})/i,
        /glazing\D+(\d{1,4})/i
    ]);

    const trimMatches = [
        /trim\s*(?:lf|linear\s*feet|ft)\D+([\d,.]+)/i,
        /baseboard\s*(?:lf|linear\s*feet|ft)\D+([\d,.]+)/i,
        /casing\s*(?:lf|linear\s*feet|ft)\D+([\d,.]+)/i
    ];
    const trimValue = findNumericValue(normalized, trimMatches, true);
    if (trimValue !== null) {
        counts.trimLinearFeet = trimValue;
    }

    if (counts.interiorDoors === null) {
        const doorMentions = normalized.match(/interior\s+door/gi) || [];
        if (doorMentions.length) counts.interiorDoors = doorMentions.length;
    }
    if (counts.exteriorDoors === null) {
        const extMentions = normalized.match(/exterior\s+door/gi) || [];
        if (extMentions.length) counts.exteriorDoors = extMentions.length;
    }
    if (counts.windows === null) {
        const windowMentions = normalized.match(/window/gi) || [];
        if (windowMentions.length) counts.windows = windowMentions.length;
    }

    return counts;
}

function findNumericValue(text, patterns, allowFloat = false) {
    for (const pattern of patterns) {
        const match = text.match(pattern);
        if (match && match[1]) {
            const cleaned = match[1].replace(/,/g, '').trim();
            const value = allowFloat ? parseFloat(cleaned) : parseInt(cleaned, 10);
            if (!Number.isNaN(value)) return value;
        }
    }
    return null;
}

function determineExtractionMethod(mimeType) {
    if (mimeType === 'application/pdf' && pdfParse) return 'pdf-parse';
    if (mimeType === 'image/png' && visionClient) return 'vision-ocr';
    return 'fallback-buffer';
}

function sanitizeCounts(rawCounts) {
    if (!rawCounts || typeof rawCounts !== 'object') return null;
    const cleaned = {};
    ['interiorDoors', 'exteriorDoors', 'windows', 'trimLinearFeet'].forEach(key => {
        if (rawCounts[key] === undefined || rawCounts[key] === null) return;
        const value = Number(rawCounts[key]);
        if (!Number.isNaN(value)) cleaned[key] = value;
    });
    return Object.keys(cleaned).length ? cleaned : null;
}

function sanitizeQuoteId(value) {
    if (!value || typeof value !== 'string') return null;
    const cleaned = value.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    return cleaned.length ? cleaned : null;
}

function buildStorageKey(quoteId, originalName = '') {
    const safeName = originalName.replace(/[^a-zA-Z0-9.-]/g, '_');
    const ext = path.extname(safeName) || '.dat';
    return path.join(quoteId, `${Date.now()}-${crypto.randomUUID()}${ext.toLowerCase()}`);
}

async function persistBlueprintFile(storageKey, file) {
    if (useS3 && s3Client && PutObjectCommand) {
        const command = new PutObjectCommand({
            Bucket: process.env.S3_BUCKET,
            Key: storageKey,
            Body: file.buffer,
            ContentType: file.mimetype,
            ACL: process.env.S3_ACL || 'private'
        });
        await s3Client.send(command);
        const region = process.env.AWS_REGION || 'us-east-1';
        return `https://${process.env.S3_BUCKET}.s3.${region}.amazonaws.com/${storageKey}`;
    }

    const absolutePath = path.join(uploadsDir, storageKey);
    await fsPromises.mkdir(path.dirname(absolutePath), { recursive: true });
    await fsPromises.writeFile(absolutePath, file.buffer);
    return `/uploads/${storageKey.replace(/\\/g, '/')}`;
}

async function loadQuoteStore() {
    await ensureStorage();
    try {
        const raw = await fsPromises.readFile(dataFilePath, 'utf8');
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : { quotes: {} };
    } catch (error) {
        if (error.code === 'ENOENT') {
            await fsPromises.writeFile(dataFilePath, JSON.stringify({ quotes: {} }, null, 2));
            return { quotes: {} };
        }
        throw error;
    }
}

async function saveQuoteStore(store) {
    await ensureStorage();
    const payload = JSON.stringify(store, null, 2);
    await fsPromises.writeFile(dataFilePath, payload, 'utf8');
}

async function ensureStorage() {
    await fsPromises.mkdir(uploadsDir, { recursive: true });
    await fsPromises.mkdir(dataDir, { recursive: true });
    try {
        await fsPromises.access(dataFilePath, fs.constants.F_OK);
    } catch (error) {
        if (error.code === 'ENOENT') {
            await fsPromises.writeFile(dataFilePath, JSON.stringify({ quotes: {} }, null, 2), 'utf8');
        } else {
            throw error;
        }
    }
}

async function start() {
    await ensureStorage();
    app.listen(PORT, () => {
        console.log(`Blueprint intake API listening on port ${PORT}`);
    });
}

start().catch(error => {
    console.error('Failed to start blueprint intake API', error);
    process.exit(1);
});
