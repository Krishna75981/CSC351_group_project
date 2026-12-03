/*
  Name:       Jackson [last name]
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    Clubs: find clubs near a ZIP code, view a club, create one,
              join and leave, and the organizer pages (edit, delete,
              manage members).
*/
const express = require('express');

const { pool, getUser } = require('../db');
const h = require('../helpers');
const { upcomingForClub } = require('../queries/meetups');

const router = express.Router();

const DISTANCES = [5, 10, 25, 50, 100];
const UNKNOWN_ZIP = "We don't recognize that ZIP code. We currently cover PA, NJ, DE, NY and MD.";

// ---------- Helpers ----------

// One club with its city and state, or null.
async function getClub(clubId) {
  const [rows] = await pool.execute(
    `SELECT c.club_id, c.name, c.description, c.zip, c.created_at, z.city, z.state
       FROM Clubs c
       JOIN ZipCodes z ON z.zip = c.zip
      WHERE c.club_id = ?`,
    [clubId]
  );
  return rows[0] || null;
}

// 'organizer', 'member', or null when the user isn't in the club.
async function getRole(clubId, userId) {
  if (!userId) return null;
  const [rows] = await pool.execute(
    'SELECT role FROM ClubMembers WHERE club_id = ? AND user_id = ?',
    [clubId, userId]
  );
  return rows[0] ? rows[0].role : null;
}

// Loads the club in the URL, or sends a 404. Organizer-only pages also
// send a 403-style message if the user isn't an organizer.
async function loadClub(req, res, next, { organizerOnly = false } = {}) {
  const id = h.toId(req.params.id);
  const club = id ? await getClub(id) : null;
  if (!club) { next(); return null; }   // 404
  club.myRole = await getRole(club.club_id, req.session.userId);
  if (organizerOnly && club.myRole !== 'organizer') {
    h.setFlash(req, 'error', 'Only the club\'s organizers can do that.');
    res.redirect(`/clubs/${club.club_id}`);
    return null;
  }
  return club;
}

// Members with their linked accounts, organizers first.
async function getMembers(clubId) {
  const [rows] = await pool.execute(
    `SELECT u.user_id, u.first_name, u.last_name, cm.role, cm.joined_at,
            ca.platform, ca.rating
       FROM ClubMembers cm
       JOIN Users u               ON u.user_id = cm.user_id
       LEFT JOIN ChessAccounts ca ON ca.user_id = u.user_id
      WHERE cm.club_id = ?
      ORDER BY cm.role = 'organizer' DESC, u.last_name, u.first_name,
               FIELD(ca.platform, 'chess.com', 'Lichess', 'USCF', 'FIDE')`,
    [clubId]
  );
  // One row per account -> one member with an accounts list
  const members = [];
  for (const r of rows) {
    let m = members[members.length - 1];
    if (!m || m.user_id !== r.user_id) {
      m = { user_id: r.user_id, first_name: r.first_name, last_name: r.last_name,
        role: r.role, joined_at: r.joined_at, accounts: [] };
      members.push(m);
    }
    if (r.platform) m.accounts.push({ platform: h.PLATFORMS[r.platform].label, rating: r.rating });
  }
  return members;
}

// Checks the create/edit club form. Returns { values, errors }.
async function checkClubForm(body) {
  const values = h.clean(body, ['name', 'description', 'zip']);
  values.name = values.name.replace(/\s+/g, ' ');
  const errors = h.onlyErrors({
    name: !values.name ? 'Club name is required.'
      : values.name.length < 3 || values.name.length > 80 ? 'Club name must be 3 to 80 characters.' : null,
    description: values.description.length > 1000 ? 'Description can be up to 1,000 characters.' : null,
    zip: h.checkZip(values.zip),
  });
  if (!errors.zip) {
    const [z] = await pool.execute('SELECT zip FROM ZipCodes WHERE zip = ?', [values.zip]);
    if (z.length === 0) errors.zip = UNKNOWN_ZIP;
  }
  return { values, errors };
}

// ---------- Find clubs ----------
// Open to everyone. Logged-in users search from their own ZIP by default.

router.get('/', async (req, res, next) => {
  try {
    const me = req.session.userId ? await getUser(req.session.userId) : null;
    const raw = h.clean(req.query, ['zip', 'distance', 'q']);
    const filters = {
      zip: raw.zip || (me ? me.zip : ''),
      distance: DISTANCES.includes(Number(raw.distance)) ? Number(raw.distance) : 25,
      q: raw.q.slice(0, 50),
    };
    const page = { filters, errors: {}, origin: null, clubs: [], distances: DISTANCES };

    // Logged out with no ZIP yet: just show the search form.
    if (!filters.zip) return res.render('clubs/index', page);

    const zipError = h.checkZip(filters.zip);
    if (zipError) page.errors.zip = zipError;
    else {
      const [z] = await pool.execute('SELECT zip, city, state, latitude, longitude FROM ZipCodes WHERE zip = ?', [filters.zip]);
      page.origin = z[0] || null;
      if (!page.origin) page.errors.zip = UNKNOWN_ZIP;
    }
    if (page.errors.zip) return res.status(400).render('clubs/index', page);

    const params = [page.origin.longitude, page.origin.latitude];
    let where = '1 = 1';
    if (filters.q) {
      const like = `%${filters.q.replace(/[\\%_]/g, '\\$&')}%`;
      where = '(c.name LIKE ? OR c.description LIKE ?)';
      params.push(like, like);
    }
    params.push(filters.distance);

    const [clubs] = await pool.query(
      `SELECT c.club_id, c.name, c.description, z.city, z.state,
              ST_Distance_Sphere(POINT(z.longitude, z.latitude), POINT(?, ?)) / 1609.344 AS distance_miles,
              (SELECT COUNT(*) FROM ClubMembers m WHERE m.club_id = c.club_id) AS member_count
         FROM Clubs c
         JOIN ZipCodes z ON z.zip = c.zip
        WHERE ${where}
       HAVING distance_miles <= ?
        ORDER BY distance_miles, c.name
        LIMIT 100`,
      params
    );
    page.clubs = clubs.map((c) => ({ ...c, distance_miles: Number(c.distance_miles) }));
    res.render('clubs/index', page);
  } catch (err) { next(err); }
});

// ---------- Create club ----------

router.get('/new', h.requireLogin, async (req, res, next) => {
  try {
    const me = await getUser(req.session.userId);
    res.render('clubs/new', { values: { zip: me ? me.zip : '' }, errors: {} });
  } catch (err) { next(err); }
});

// The club and its first organizer are saved together, so a club can't
// exist without an organizer.
router.post('/', h.requireLogin, async (req, res, next) => {
  let conn;
  try {
    const { values, errors } = await checkClubForm(req.body);
    if (Object.keys(errors).length) return res.status(400).render('clubs/new', { values, errors });

    conn = await pool.getConnection();
    await conn.beginTransaction();
    let clubId;
    try {
      const [result] = await conn.execute(
        'INSERT INTO Clubs (name, description, zip, created_by) VALUES (?, ?, ?, ?)',
        [values.name, values.description || null, values.zip, req.session.userId]
      );
      clubId = result.insertId;
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        await conn.rollback();
        return res.status(400).render('clubs/new', { values, errors: { name: 'That club name is already taken.' } });
      }
      throw err;
    }
    await conn.execute(
      "INSERT INTO ClubMembers (club_id, user_id, role) VALUES (?, ?, 'organizer')",
      [clubId, req.session.userId]
    );
    await conn.commit();

    h.setFlash(req, 'success', 'Club created. You are its organizer.');
    res.redirect(`/clubs/${clubId}`);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
});

// ---------- Club page ----------

router.get('/:id', async (req, res, next) => {
  try {
    const club = await loadClub(req, res, next);
    if (!club) return;
    const members = await getMembers(club.club_id);
    let pendingInvite = null;
    if (req.session.userId && !club.myRole) {
      const [rows] = await pool.execute(
        "SELECT invite_id FROM Invitations WHERE club_id = ? AND recipient_id = ? AND status = 'pending'",
        [club.club_id, req.session.userId]
      );
      pendingInvite = rows[0] || null;
    }
    
    const meetups = await upcomingForClub(club.club_id);
    res.render('clubs/show', { club, members, meetups, myRole: club.myRole, pendingInvite });
  } catch (err) { next(err); }
});

// ---------- Join and leave ----------

// "Log in to join" links here: requireLogin sends a logged-out user to log
// in, then back to this URL, which returns them to the club page.
router.get('/:id/join', h.requireLogin, (req, res) => {
  res.redirect(`/clubs/${h.toId(req.params.id) || ''}`);
});

// Joining also accepts a pending invitation to this club, if there is one.
router.post('/:id/join', h.requireLogin, async (req, res, next) => {
  let conn;
  try {
    const club = await loadClub(req, res, next);
    if (!club) return;
    if (club.myRole) {
      h.setFlash(req, 'info', 'You are already a member of this club.');
      return res.redirect(`/clubs/${club.club_id}`);
    }
    conn = await pool.getConnection();
    await conn.beginTransaction();
    await conn.execute(
      "INSERT IGNORE INTO ClubMembers (club_id, user_id, role) VALUES (?, ?, 'member')",
      [club.club_id, req.session.userId]
    );
    await conn.execute(
      `UPDATE Invitations SET status = 'accepted', responded_at = NOW()
        WHERE club_id = ? AND recipient_id = ? AND status = 'pending'`,
      [club.club_id, req.session.userId]
    );
    await conn.commit();
    h.setFlash(req, 'success', `You joined ${club.name}.`);
    res.redirect(`/clubs/${club.club_id}`);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
});

// The last organizer can't leave: a club always keeps at least one.
router.post('/:id/leave', h.requireLogin, async (req, res, next) => {
  try {
    const club = await loadClub(req, res, next);
    if (!club) return;
    if (!club.myRole) return res.redirect(`/clubs/${club.club_id}`);

    if (club.myRole === 'organizer') {
      const [[counts]] = await pool.execute(
        "SELECT COUNT(*) AS members, SUM(role = 'organizer') AS organizers FROM ClubMembers WHERE club_id = ?",
        [club.club_id]
      );
      if (Number(counts.organizers) === 1) {
        h.setFlash(req, 'error', Number(counts.members) === 1
          ? "You're the only member. To close the club, delete it from Edit club."
          : "You're the only organizer. Make another member an organizer before you leave.");
        return res.redirect(`/clubs/${club.club_id}`);
      }
    }
    await pool.execute('DELETE FROM ClubMembers WHERE club_id = ? AND user_id = ?',
      [club.club_id, req.session.userId]);
    h.setFlash(req, 'info', `You left ${club.name}.`);
    res.redirect(`/clubs/${club.club_id}`);
  } catch (err) { next(err); }
});

// ---------- Edit and delete (organizers) ----------

router.get('/:id/edit', h.requireLogin, async (req, res, next) => {
  try {
    const club = await loadClub(req, res, next, { organizerOnly: true });
    if (!club) return;
    res.render('clubs/edit', {
      club,
      values: { name: club.name, description: club.description || '', zip: club.zip },
      errors: {},
      deleteErrors: {},
    });
  } catch (err) { next(err); }
});

router.post('/:id/edit', h.requireLogin, async (req, res, next) => {
  try {
    const club = await loadClub(req, res, next, { organizerOnly: true });
    if (!club) return;
    const { values, errors } = await checkClubForm(req.body);
    const render = (errs) => res.status(400).render('clubs/edit', { club, values, errors: errs, deleteErrors: {} });
    if (Object.keys(errors).length) return render(errors);

    try {
      await pool.execute(
        'UPDATE Clubs SET name = ?, description = ?, zip = ? WHERE club_id = ?',
        [values.name, values.description || null, values.zip, club.club_id]
      );
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') return render({ name: 'That club name is already taken.' });
      throw err;
    }
    h.setFlash(req, 'success', 'Club details saved.');
    res.redirect(`/clubs/${club.club_id}`);
  } catch (err) { next(err); }
});

// Members and invitations go too, through ON DELETE CASCADE.
router.post('/:id/delete', h.requireLogin, async (req, res, next) => {
  try {
    const club = await loadClub(req, res, next, { organizerOnly: true });
    if (!club) return;
    if (req.body.confirm !== 'yes') {
      return res.status(400).render('clubs/edit', {
        club,
        values: { name: club.name, description: club.description || '', zip: club.zip },
        errors: {},
        deleteErrors: { confirm: 'Tick the box to confirm you want to delete the club.' },
      });
    }
    await pool.execute('DELETE FROM Clubs WHERE club_id = ?', [club.club_id]);
    h.setFlash(req, 'info', `${club.name} was deleted.`);
    res.redirect('/my/clubs');
  } catch (err) { next(err); }
});

// ---------- Manage members (organizers) ----------

router.get('/:id/members', h.requireLogin, async (req, res, next) => {
  try {
    const club = await loadClub(req, res, next, { organizerOnly: true });
    if (!club) return;
    const [members, [invites]] = await Promise.all([
      getMembers(club.club_id),
      pool.execute(
        `SELECT i.invite_id, i.status, i.sent_at, i.responded_at,
                r.user_id, r.first_name, r.last_name,
                CONCAT(s.first_name, ' ', s.last_name) AS sender_name
           FROM Invitations i
           JOIN Users r      ON r.user_id = i.recipient_id
           LEFT JOIN Users s ON s.user_id = i.sender_id
          WHERE i.club_id = ? AND i.status <> 'accepted'
          ORDER BY i.status = 'pending' DESC, i.sent_at DESC`,
        [club.club_id]
      ),
    ]);
    const organizers = members.filter((m) => m.role === 'organizer').length;
    res.render('clubs/members', { club, members, invites, organizers, myId: req.session.userId });
  } catch (err) { next(err); }
});

// Change a member's role, or remove them. A club always keeps at least one
// organizer, so the last organizer can't be made a member.
router.post('/:id/members/:userId', h.requireLogin, async (req, res, next) => {
  try {
    const club = await loadClub(req, res, next, { organizerOnly: true });
    if (!club) return;
    const back = `/clubs/${club.club_id}/members`;
    const userId = h.toId(req.params.userId);
    const action = req.body.action;
    const [[target]] = await pool.execute(
      `SELECT cm.role, u.first_name, u.last_name
         FROM ClubMembers cm JOIN Users u ON u.user_id = cm.user_id
        WHERE cm.club_id = ? AND cm.user_id = ?`,
      [club.club_id, userId]
    );
    if (!target) return next();
    const name = `${target.first_name} ${target.last_name}`;

    if (action === 'promote' && target.role === 'member') {
      await pool.execute("UPDATE ClubMembers SET role = 'organizer' WHERE club_id = ? AND user_id = ?", [club.club_id, userId]);
      h.setFlash(req, 'success', `${name} is now an organizer.`);
    } else if (action === 'demote' && target.role === 'organizer') {
      const [[c]] = await pool.execute("SELECT COUNT(*) AS n FROM ClubMembers WHERE club_id = ? AND role = 'organizer'", [club.club_id]);
      if (Number(c.n) === 1) {
        h.setFlash(req, 'error', 'A club needs at least one organizer.');
      } else {
        await pool.execute("UPDATE ClubMembers SET role = 'member' WHERE club_id = ? AND user_id = ?", [club.club_id, userId]);
        h.setFlash(req, 'info', `${name} is now a member.`);
        if (userId === req.session.userId) return res.redirect(`/clubs/${club.club_id}`);
      }
    } else if (action === 'remove' && userId !== req.session.userId) {
      await pool.execute('DELETE FROM ClubMembers WHERE club_id = ? AND user_id = ?', [club.club_id, userId]);
      h.setFlash(req, 'info', `${name} was removed from the club.`);
    } else {
      h.setFlash(req, 'error', "That change isn't allowed.");
    }
    res.redirect(back);
  } catch (err) { next(err); }
});

module.exports = router;
