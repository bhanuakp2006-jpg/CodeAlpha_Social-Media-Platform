const express = require('express');
const db = require('../database');
const { authenticateToken } = require('./auth');

const router = express.Router();

// Get User Profile
router.get('/:username', (req, res) => {
    const username = req.params.username;
    const currentUserId = req.query.currentUserId;
    
    db.get(`SELECT id, username, email, bio, created_at FROM users WHERE username = ?`, [username], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(404).json({ error: 'User not found' });
        
        // Get follower count and following count
        const profile = { ...user };
        
        db.get(`SELECT COUNT(*) as followers FROM follows WHERE following_id = ?`, [user.id], (err, row) => {
            profile.followers = row.followers;
            db.get(`SELECT COUNT(*) as following FROM follows WHERE follower_id = ?`, [user.id], (err, row) => {
                profile.following = row.following;
                
                if (currentUserId) {
                    db.get(`SELECT * FROM follows WHERE follower_id = ? AND following_id = ?`, [currentUserId, user.id], (err, row) => {
                        profile.is_following = !!row;
                        res.json(profile);
                    });
                } else {
                    profile.is_following = false;
                    res.json(profile);
                }
            });
        });
    });
});

// Follow / Unfollow User
router.post('/:username/follow', authenticateToken, (req, res) => {
    const followerId = req.user.id;
    const targetUsername = req.params.username;

    db.get(`SELECT id FROM users WHERE username = ?`, [targetUsername], (err, targetUser) => {
        if (err || !targetUser) return res.status(404).json({ error: 'User not found' });
        
        const followingId = targetUser.id;
        
        if (followerId === followingId) {
            return res.status(400).json({ error: 'You cannot follow yourself' });
        }

        // Check if already following
        db.get(`SELECT * FROM follows WHERE follower_id = ? AND following_id = ?`, [followerId, followingId], (err, row) => {
            if (row) {
                // Unfollow
                db.run(`DELETE FROM follows WHERE follower_id = ? AND following_id = ?`, [followerId, followingId], (err) => {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({ message: 'Unfollowed user' });
                });
            } else {
                // Follow
                db.run(`INSERT INTO follows (follower_id, following_id) VALUES (?, ?)`, [followerId, followingId], (err) => {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({ message: 'Followed user' });
                });
            }
        });
    });
});

module.exports = router;
