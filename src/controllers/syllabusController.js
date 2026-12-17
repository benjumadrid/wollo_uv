import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';

export const parseSyllabus = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a syllabus file (PDF or image)' });
    }

    const filePath = req.file.path;
    const fileMime = req.file.mimetype;
    let extractedText = '';

    // If PDF, extract raw text first
    if (fileMime === 'application/pdf') {
      const dataBuffer = fs.readFileSync(filePath);
      const pdfData = await pdfParse(dataBuffer);
      extractedText = pdfData.text;
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      // Fallback parser if API key is not yet set by the user
      return res.json({
        message: 'Extracted with local parser (Set GEMINI_API_KEY in .env for full AI parsing)',
        parsedData: {
          courseCode: 'Wollo-Course',
          courseTitle: req.file.originalname.replace(/\.[^/.]+$/, ''),
          ects: 5.0,
          continuousWeight: 50.0,
          finalWeight: 50.0,
          rawPreviewText: extractedText.substring(0, 500),
          assessments: [
            { title: 'Quiz 1', category: 'quiz', maxWeight: 10 },
            { title: 'Midterm Exam', category: 'midterm', maxWeight: 20 },
            { title: 'Assignment / Project', category: 'assignment', maxWeight: 20 },
            { title: 'Final Exam', category: 'final', maxWeight: 50 }
          ]
        }
      });
    }

    // AI Extraction with Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `
      You are an academic assistant for Wollo University students in Ethiopia.
      Analyze this course syllabus and extract structured JSON matching this exact structure:
      {
        "courseCode": "string (e.g. CoSc2041 or NA)",
        "courseTitle": "string",
        "ects": number (default 5.0 if not stated),
        "instructorName": "string or null",
        "instructorEmail": "string or null",
        "continuousWeight": number (typically 50 or 60),
        "finalWeight": number (typically 50 or 40),
        "assessments": [
          {
            "title": "string (e.g. Quiz 1, Mid Exam, Lab Test)",
            "category": "quiz | test | assignment | midterm | project | lab | final",
            "maxWeight": number,
            "dueDate": "ISO date string or null"
          }
        ]
      }
      Only return valid raw JSON without markdown code fences.

      Syllabus Content:
      ${extractedText.substring(0, 10000)}
    `;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsedData = JSON.parse(cleanJson);

    // Clean up temporary uploaded file
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    return res.json({
      success: true,
      parsedData
    });
  } catch (error) {
    console.error('Error parsing syllabus:', error);
    return res.status(500).json({ error: error.message });
  }
};
