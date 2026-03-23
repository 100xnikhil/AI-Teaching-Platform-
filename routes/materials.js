const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db');
const { GoogleGenAI } = require('@google/genai');

// Fallback logic if user hasn't set GEMINI_API_KEY
// They will need to set it in .env
let ai;
try {
  ai = new GoogleGenAI({}); 
} catch(e) {
  console.log("Warning: GoogleGenAI initialization failed. Needs GEMINI_API_KEY env var.");
}

// Get materials for a class
router.get('/:classId', auth, async (req, res) => {
  try {
    const materials = await db.query(
      'SELECT m.* FROM materials m JOIN classes c ON m.class_id = c.id WHERE m.class_id = $1 AND c.teacher_id = $2 ORDER BY m.created_at DESC',
      [req.params.classId, req.user.id]
    );
    res.json(materials.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server Error' });
  }
});

// Generate and save material
router.post('/generate', auth, async (req, res) => {
  try {
    const { topic, grade, type, context, class_id } = req.body;
    
    let generatedContent = '';

    if (!process.env.GEMINI_API_KEY) {
      // Mock Simulation Mode
      await new Promise(r => setTimeout(r, 1500));
      generatedContent = `## ${topic} Mock Output\n\nThis is a *simulated* AI generation because no \`GEMINI_API_KEY\` was found in \`backend/.env\`.\n\n### Target Audience\n- **Grade Level:** ${grade}\n- **Format Type:** ${type}\n\n### Key Concepts\n1. Introduction to ${topic}\n2. Core principles\n3. Practical applications\n\n> **Note:** To see real AI magic here, get a free key from [Google AI Studio](https://aistudio.google.com/app/apikey) and put it in your \`.env\` file!`;
    } else {
      // Real AI Mode
      const prompt = `You are an expert educator. Generate a structured ${type} for ${grade} students on the topic of "${topic}". 
      Additional context: ${context || 'None'}. 
      Please format the entire response in beautiful Markdown, using headings, bullet points, and clear sections.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      generatedContent = response.text;
    }

    const title = `${topic} - ${type}`;

    // Optionally save to DB if class_id is provided
    let savedMaterial = null;
    if (class_id) {
       const result = await db.query(
         'INSERT INTO materials (title, content, type, class_id) VALUES ($1, $2, $3, $4) RETURNING *',
         [title, generatedContent, type, class_id]
       );
       savedMaterial = result.rows[0];
    }

    res.json({ content: generatedContent, savedMaterial });

  } catch (err) {
    console.error('AI Generation Error:', err.message);
    res.status(500).json({ error: 'Failed to generate material. ' + err.message });
  }
});

module.exports = router;
