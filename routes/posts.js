const express = require('express');
const db = require('../database');
const { authenticateToken } = require('./auth');

const router = express.Router();

// Get all posts (Global Feed)
router.get('/', (req, res) => {
    const query = `
        SELECT posts.id, posts.content, posts.created_at, users.username, users.id as user_id,
               (SELECT COUNT(*) FROM likes WHERE likes.post_id = posts.id) as like_count,
               (SELECT COUNT(*) FROM comments WHERE comments.post_id = posts.id) as comment_count
        FROM posts
        JOIN users ON posts.user_id = users.id
        ORDER BY posts.created_at DESC
    `;
    db.all(query, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Create a new post
router.post('/', authenticateToken, (req, res) => {
    const { content } = req.body;
    const userId = req.user.id;

    if (!content) return res.status(400).json({ error: 'Content is required' });

    db.run(
        `INSERT INTO posts (user_id, content) VALUES (?, ?)`,
        [userId, content],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ message: 'Post created', postId: this.lastID });
        }
    );
});

// Like / Unlike a post
router.post('/:id/like', authenticateToken, (req, res) => {
    const postId = req.params.id;
    const userId = req.user.id;

    // Check if like exists
    db.get(`SELECT * FROM likes WHERE user_id = ? AND post_id = ?`, [userId, postId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });

        if (row) {
            // Unlike
            db.run(`DELETE FROM likes WHERE user_id = ? AND post_id = ?`, [userId, postId], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: 'Post unliked' });
            });
        } else {
            // Like
            db.run(`INSERT INTO likes (user_id, post_id) VALUES (?, ?)`, [userId, postId], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: 'Post liked' });
            });
        }
    });
});

// Get comments for a post
router.get('/:id/comments', (req, res) => {
    const postId = req.params.id;
    const query = `
        SELECT comments.id, comments.content, comments.created_at, users.username 
        FROM comments
        JOIN users ON comments.user_id = users.id
        WHERE comments.post_id = ?
        ORDER BY comments.created_at ASC
    `;
    db.all(query, [postId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Add a comment to a post
router.post('/:id/comments', authenticateToken, (req, res) => {
    const postId = req.params.id;
    const userId = req.user.id;
    const { content } = req.body;

    if (!content) return res.status(400).json({ error: 'Content is required' });

    db.run(
        `INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`,
        [postId, userId, content],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ message: 'Comment added', commentId: this.lastID });
        }
    );
});

module.exports = router;
