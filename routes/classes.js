const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');

// Get all classes for the logged in user
router.get('/', auth, async (req, res) => {
  try {
    const classes = await db.query('SELECT * FROM classes WHERE teacher_id = $1 ORDER BY created_at DESC', [req.user.id]);
    res.json(classes.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Create a class
router.post('/', auth, async (req, res) => {
  try {
    const { name, schedule } = req.body;
    const newClass = await db.query(
      'INSERT INTO classes (name, teacher_id, schedule) VALUES ($1, $2, $3) RETURNING *',
      [name, req.user.id, schedule]
    );
    res.json(newClass.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
