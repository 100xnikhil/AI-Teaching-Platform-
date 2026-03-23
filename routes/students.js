const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db');

// Get all students for a class
router.get('/:classId', auth, async (req, res) => {
  try {
    const students = await db.query(
      'SELECT s.* FROM students s JOIN classes c ON s.class_id = c.id WHERE s.class_id = $1 AND c.teacher_id = $2 ORDER BY s.name ASC',
      [req.params.classId, req.user.id]
    );
    res.json(students.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server Error' });
  }
});

// Add a student to a class
router.post('/', auth, async (req, res) => {
  try {
    const { name, class_id, performance_score } = req.body;

    // Verify ownership
    const classCheck = await db.query('SELECT * FROM classes WHERE id = $1 AND teacher_id = $2', [class_id, req.user.id]);
    if (classCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Unauthorized to add to this class' });
    }

    const result = await db.query(
      'INSERT INTO students (name, class_id, performance_score) VALUES ($1, $2, $3) RETURNING *',
      [name, class_id, performance_score]
    );
    
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server Error' });
  }
});

// Generate AI Analytical insights for a class
router.get('/:classId/insights', auth, async (req, res) => {
  try {
    // Ensure ownership
    const classCheck = await db.query('SELECT * FROM classes WHERE id = $1 AND teacher_id = $2', [req.params.classId, req.user.id]);
    if (classCheck.rows.length === 0) return res.status(403).json({ error: 'Unauthorized' });

    const students = await db.query(
        'SELECT name, performance_score FROM students WHERE class_id = $1',
        [req.params.classId]
    );

    const stats = {
        total: students.rows.length,
        average: students.rows.length ? (students.rows.reduce((a, b) => a + parseFloat(b.performance_score), 0) / students.rows.length).toFixed(1) : 0,
        weakestTopics: ['Integration', 'Cellular Biology'], // AI placeholder logic
        topStudents: students.rows.filter(s => parseFloat(s.performance_score) > 80).map(s => s.name)
    };

    res.json(stats);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server Error' });
  }
});

module.exports = router;
