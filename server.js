/**
 * Express Server with MongoDB for Smart Station Material Upload
 * Uses existing MongoDB models and config
 */
const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const pdf = require("pdf-parse");
const fs = require('fs');
const cors = require('cors');
const connectDB = require('./config/db');

// Load models
const Material = require('./models/Material');
const Subject = require('./models/Subject');
const User = require('./models/User');

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 16 * 1024 * 1024 }, // 16MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = /pdf|doc|docx/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (extname && mimetype) {
            return cb(null, true);
        } else {
            cb(new Error('Only PDF, DOC, and DOCX files are allowed'));
        }
    }
});

// ==================== ROUTES ====================

// Get all materials
app.get('/api/materials', async (req, res) => {
    try {
        const materials = await Material.find()
            .populate('subject', 'name code')
            .populate('uploadedBy', 'name email')
            .sort({ createdAt: -1 });
        res.json({ success: true, data: materials });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get single material
app.get('/api/materials/:id', async (req, res) => {
    try {
        const material = await Material.findById(req.params.id)
            .populate('subject', 'name code')
            .populate('uploadedBy', 'name email');
        
        if (!material) {
            return res.status(404).json({ success: false, message: 'Material not found' });
        }
        res.json({ success: true, data: material });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/// Upload material
app.post('/api/materials', upload.single('file'), async (req, res) => {

    console.log("🔥 Upload route triggered");
    console.log("Body:", req.body);
    console.log("File:", req.file);

    try {

        const { title, description, subjectId, uploadedBy } = req.body;

        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }

        if (!title) {
            fs.unlinkSync(req.file.path);
            return res.status(400).json({
                success: false,
                message: 'Title is required'
            });
        }

        // Find subject by provided subjectId or use default
        let subject;
        if (subjectId) {
            subject = await Subject.findById(subjectId);
        }
        
        // If subject not found by ID, try finding by name
        if (!subject && subjectId) {
            subject = await Subject.findOne({ name: subjectId });
        }
        
        // If still not found, create a default subject
        if (!subject) {
            subject = await Subject.findOne({ name: 'General' });
            if (!subject) {
                subject = await Subject.create({
                    name: 'General',
                    code: 'GEN',
                    department: 'General',
                    year: '1st Year'
                });
            }
        }

        // Find user
        let user = uploadedBy
            ? await User.findById(uploadedBy)
            : await User.findOne();

        if (!user) {
            user = await User.create({
                name: 'Admin',
                email: 'admin@smartstation.com',
                password: 'admin123',
                role: 'admin'
            });
        }

        // 🔥 Extract PDF text
        let extractedText = '';

        if (req.file.mimetype === 'application/pdf') {
            const dataBuffer = fs.readFileSync(req.file.path);
            const pdfData = await pdf(dataBuffer);
            extractedText = pdfData.text;
        }

        // 🔥 Save material with extracted text
        const material = new Material({
            title,
            description: description || '',
            subject: subject._id,
            uploadedBy: user._id,
            fileName: req.file.filename,
            originalFileName: req.file.originalname,
            filePath: req.file.path,
            fileSize: req.file.size,
            mimeType: req.file.mimetype,
            status: 'approved',   // for testing
            extractedText: extractedText
        });

        await material.save();

        await material.populate('subject', 'name code');
        await material.populate('uploadedBy', 'name email');

        res.status(201).json({
            success: true,
            message: 'Material uploaded and text extracted successfully',
            data: material
        });

    } catch (error) {
        if (req.file && req.file.path) {
            try {
                fs.unlinkSync(req.file.path);
            } catch (e) {}
        }

        console.error("Upload Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
});
// ================= GENERATE STUDY MATERIAL (NO API) =================

app.post('/api/materials/:id/generate', async (req, res) => {
  try {
    const material = await Material.findById(req.params.id);

    if (!material) {
      return res.status(404).json({ success: false, message: "Material not found" });
    }

    if (!material.extractedText || material.extractedText.length < 50) {
      return res.status(400).json({ success: false, message: "Not enough syllabus content to generate material" });
    }

    const text = material.extractedText;

    // Simple AI logic (structured formatting)
    const introduction = text.substring(0, 600);

    const sentences = text.split(".");
    const keyPoints = sentences.slice(0, 8).map(s => "- " + s.trim()).join("\n");

    const generatedContent = `
📘 TITLE: ${material.title}

📌 INTRODUCTION:
${introduction}

📌 KEY POINTS:
${keyPoints}

📌 SUMMARY:
This study material was automatically generated from the uploaded syllabus using internal AI processing logic.

--- Smart Station AI Module ---
`;

    material.generatedContent = generatedContent;
    material.status = "generated";

    await material.save();

    res.json({
      success: true,
      message: "Study material generated successfully",
      data: material
    });

  } catch (error) {
    console.error("Generation Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});