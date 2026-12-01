/*
  Name:       Noah [last name]
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    Find players near you, and view a player's profile.
*/
const express = require('express');

const { pool, getUser, getAccounts, getClubs, getOrganizedClubs } = require('../db');
const h = require('../helpers');

const router = express.Router();
router.use(h.requireLogin);

const DISTANCES = [5, 10, 25, 50, 100];

// ---------- Find players ----------

router.get('/', async (req, res, next) => {
  try {
    const me = await getUser(req.session.userId);
    if (!me) return res.redirect('/login');

    const raw = h.clean(req.query, ['zip', 'distance', 'platform', 'min_rating', 'max_rating', 'q']);
    const filters = {
      zip: raw.zip || me.zip,
      distance: DISTANCES.includes(Number(raw.distance)) ? Number(raw.distance) : 25,
      platform: raw.platform,
      min_rating: raw.min_rating,
      max_rating: raw.max_rating,
      q: raw.q.slice(0, 50),
    };

    const errors = h.onlyErrors({
      zip: h.checkZip(filters.zip),
      platform: filters.platform && !h.PLATFORMS[filters.platform] ? 'Choose one of the listed platforms.' : null,
      min_rating: h.checkRating(filters.min_rating),
      max_rating: h.checkRating(filters.max_rating),
    });
    if (!errors.min_rating && !errors.max_rating && filters.min_rating && filters.max_rating
        && Number(filters.min_rating) > Number(filters.max_rating)) {
      errors.max_rating = 'Maximum rating must be at least the minimum rating.';
    }

    let origin = null;
    if (!errors.zip) {
      const [z] = await pool.execute('SELECT zip, city, state, latitude, longitude FROM ZipCodes WHERE zip = ?', [filters.zip]);
      origin = z[0] || null;
      if (!origin) errors.zip = "We don't recognize that ZIP code. We currently cover PA, NJ, DE, NY and MD.";
    }

    const page = {
      filters,
      errors,
      origin,
      players: [],
      platforms: h.PLATFORMS,
      distances: DISTANCES,
      ratingMin: h.RATING_MIN,
      ratingMax: h.RATING_MAX,
    };
    if (Object.keys(errors).length) return res.status(400).render('players/index', page);

    // Build the query from the filters that were filled in. All values go in
    // params as ? placeholders. With a platform picked, the rating range uses
    // that platform's rating; otherwise the player's best rating.
    const params = [origin.longitude, origin.latitude];
    let ratingCol = 'best_rating';
    let platformCols = '';
    if (filters.platform) {
      platformCols = `, MAX(CASE WHEN ca.platform = ? THEN ca.rating END) AS platform_rating,
                        SUM(ca.platform = ?) AS has_platform`;
      params.push(filters.platform, filters.platform);
      ratingCol = 'platform_rating';
    }

    let where = 'u.user_id <> ?';
    params.push(me.user_id);
    if (filters.q) {
      where += " AND CONCAT(u.first_name, ' ', u.last_name) LIKE ?";
      params.push(`%${filters.q.replace(/[\\%_]/g, '\\$&')}%`);
    }

    let having = 'distance_miles <= ?';
    params.push(filters.distance);
    if (filters.platform) having += ' AND has_platform > 0';
    if (filters.min_rating) { having += ` AND ${ratingCol} >= ?`; params.push(Number(filters.min_rating)); }
    if (filters.max_rating) { having += ` AND ${ratingCol} <= ?`; params.push(Number(filters.max_rating)); }

    const [players] = await pool.query(
      `SELECT u.user_id, u.first_name, u.last_name, z.city, z.state,
              ST_Distance_Sphere(POINT(z.longitude, z.latitude), POINT(?, ?)) / 1609.344 AS distance_miles,
              COUNT(ca.account_id) AS account_count,
              MAX(ca.rating) AS best_rating,
              GROUP_CONCAT(CONCAT(ca.platform, ' ', IFNULL(ca.rating, 'unrated'))
                           ORDER BY FIELD(ca.platform, 'chess.com', 'Lichess', 'USCF', 'FIDE')
                           SEPARATOR ' · ') AS accounts_summary
              ${platformCols}
         FROM Users u
         JOIN ZipCodes z            ON z.zip = u.zip
         LEFT JOIN ChessAccounts ca ON ca.user_id = u.user_id
        WHERE ${where}
        GROUP BY u.user_id, u.first_name, u.last_name, z.city, z.state, z.longitude, z.latitude
       HAVING ${having}
        ORDER BY distance_miles, u.last_name, u.first_name
        LIMIT 100`,
      params
    );

    // My clubs, and who's already in them, for the Invite buttons
    const myClubs = await getOrganizedClubs(me.user_id);
    const inClub = new Set();
    if (myClubs.length) {
      const [rows] = await pool.query(
        'SELECT club_id, user_id FROM ClubMembers WHERE club_id IN (?)',
        [myClubs.map((c) => c.club_id)]
      );
      rows.forEach((r) => inClub.add(`${r.club_id}-${r.user_id}`));
    }

    page.players = players.map((p) => ({
      ...p,
      distance_miles: Number(p.distance_miles),
      accounts_summary: (p.accounts_summary || '').replace(/chess\.com/g, 'Chess.com'),
      inviteClubs: myClubs.filter((c) => !inClub.has(`${c.club_id}-${p.user_id}`)),
    }));
    res.render('players/index', page);
  } catch (err) { next(err); }
});

// ---------- Player profile ----------

router.get('/:id', async (req, res, next) => {
  try {
    const id = h.toId(req.params.id);
    const player = id ? await getUser(id) : null;
    if (!player) return next();   // 404

    const [accounts, clubs, myClubs] = await Promise.all([
      getAccounts(id), getClubs(id), getOrganizedClubs(req.session.userId),
    ]);
    const theirClubs = clubs.map((c) => c.club_id);
    const inviteClubs = myClubs.filter((c) => !theirClubs.includes(c.club_id));

    res.render('players/show', {
      player,
      accounts,
      clubs,
      inviteClubs,
      isMe: id === req.session.userId,
    });
  } catch (err) { next(err); }
});

module.exports = router;
