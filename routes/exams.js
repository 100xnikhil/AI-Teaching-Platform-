const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db');
const { GoogleGenAI } = require('@google/genai');

let ai;
try {
  ai = new GoogleGenAI({}); 
} catch(e) {
  console.log("Warning: GoogleGenAI initialization failed. Needs GEMINI_API_KEY env var.");
}

// Get exams for a class
router.get('/:classId', auth, async (req, res) => {
  try {
    const exams = await db.query(
      'SELECT e.* FROM exams e JOIN classes c ON e.class_id = c.id WHERE e.class_id = $1 AND c.teacher_id = $2 ORDER BY e.created_at DESC',
      [req.params.classId, req.user.id]
    );
    res.json(exams.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server Error' });
  }
});

// Generate and save mock exam
router.post('/generate', auth, async (req, res) => {
  try {
    const { topic, totalQuestions, difficulty, mix, class_id } = req.body;
    
    let examData;

    if (!process.env.GEMINI_API_KEY) {
      // Mock Simulation Mode
      await new Promise(r => setTimeout(r, 1500));
      examData = [
         { id: 1, type: "mcq", question: `[Simulated] What is the core definition of ${topic}?`, options: ["Option A - Incorrect", "Option B - Correct", "Option C - Incorrect", "Option D - Incorrect"], correctOption: 1 },
         { id: 2, type: "descriptive", question: `[Simulated] Provide a detailed explanation of ${topic} and its major applications.` },
         { id: 3, type: "mcq", question: `[Simulated] Which of the following is an example of ${topic}?`, options: ["First Example", "Second Example", "Third Example", "Fourth Example"], correctOption: 0 }
      ];
    } else {
      // Real AI Mode
      const prompt = `You are an expert educator. Generate a mock exam on the topic of "${topic}". 
      Difficulty level: ${difficulty}. 
      Total questions: ${totalQuestions}. 
      Distribution: ${mix.mcq}% Multiple Choice, ${mix.descriptive}% Descriptive, ${mix.caseBased}% Case-Based.
      
      CRITICAL: YOU MUST RETURN ONLY A VALID JSON ARRAY. NO MARKDOWN FORMATTING OR BACKTICKS. DO NOT WRAP IN '\`\`\`json' tags. Just the raw JSON array.
      
      Schema for the array objects:
      {
        "id": 1,
        "type": "mcq" | "descriptive" | "caseBased",
        "question": "The question text",
        "options": ["A", "B", "C", "D"], // Only if type is mcq
        "correctOption": 0 // The zero-based index of the correct option (0, 1, 2, or 3). Only if type is mcq.
      }`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      let rawText = response.text.trim();
      if (rawText.startsWith('\`\`\`json')) {
        rawText = rawText.substring(7);
        if (rawText.endsWith('\`\`\`')) {
           rawText = rawText.substring(0, rawText.length - 3);
        }
      } else if (rawText.startsWith('\`\`\`')) {
        rawText = rawText.substring(3);
        if (rawText.endsWith('\`\`\`')) {
           rawText = rawText.substring(0, rawText.length - 3);
        }
      }
      examData = JSON.parse(rawText.trim());
    }

    const title = `${topic} Mock Exam`;

    let savedExam = null;
    if (class_id) {
       const result = await db.query(
         'INSERT INTO exams (title, content, class_id, topic, difficulty) VALUES ($1, $2, $3, $4, $5) RETURNING *',
         [title, JSON.stringify(examData), class_id, topic, difficulty]
       );
       savedExam = result.rows[0];
    }

    res.json({ content: examData, savedExam });

  } catch (err) {
    console.error('AI Generation Error:', err.message);
    res.status(500).json({ error: 'Failed to generate exam. Make sure context is accurate.' });
  }
});

module.exports = router;
