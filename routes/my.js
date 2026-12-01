/*
  Name:       Jackson [last name]
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    "My" pages for the logged-in user. /my/clubs lists the clubs
              they belong to. (/my/meetups belongs to the Meetups feature.)
*/
const express = require('express');

const { getClubs } = require('../db');
const h = require('../helpers');

const router = express.Router();
router.use(h.requireLogin);

router.get('/clubs', async (req, res, next) => {
  try {
    const clubs = await getClubs(req.session.userId);
    res.render('my/clubs', { clubs });
  } catch (err) { next(err); }
});

module.exports = router;
