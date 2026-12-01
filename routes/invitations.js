/*
  Name:       Jackson [last name]
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    Club invitations: an organizer sends one (from Find players or
              a player's profile), and the player accepts or declines it.
*/
const express = require('express');

const { pool } = require('../db');
const h = require('../helpers');

const router = express.Router();
router.use(h.requireLogin);

// Where to go after sending an invite: back to the players page it came
// from (keeping the search), or the player's profile.
function backTo(req, recipientId) {
  try {
    const ref = new URL(req.get('Referer') || '', `http://${req.get('Host')}`);
    if (ref.host === req.get('Host') && ref.pathname.startsWith('/players')) return ref.pathname + ref.search;
  } catch (e) { /* bad Referer: use the default */ }
  return recipientId ? `/players/${recipientId}` : '/players';
}

// ---------- My invitations ----------

router.get('/', async (req, res, next) => {
  try {
    const [invitations] = await pool.execute(
      `SELECT i.invite_id, i.club_id, c.name AS club_name, i.status, i.sent_at,
              IFNULL(CONCAT(s.first_name, ' ', s.last_name), 'A former member') AS sender_name
         FROM Invitations i
         JOIN Clubs c      ON c.club_id = i.club_id
         LEFT JOIN Users s ON s.user_id = i.sender_id
        WHERE i.recipient_id = ?
        ORDER BY i.status = 'pending' DESC, i.sent_at DESC`,
      [req.session.userId]
    );
    res.render('invitations/index', { invitations });
  } catch (err) { next(err); }
});

// ---------- Send ----------
// Only organizers can invite, and only players who aren't already members.
// Inviting again after a decline sets the same row back to pending.

router.post('/', async (req, res, next) => {
  try {
    const clubId = h.toId(req.body.club_id);
    const recipientId = h.toId(req.body.recipient_id);
    const back = backTo(req, recipientId);
    const fail = (text) => { h.setFlash(req, 'error', text); res.redirect(back); };

    if (!clubId || !recipientId) return fail('Choose a club and a player to invite.');
    if (recipientId === req.session.userId) return fail("You can't invite yourself.");

    const [[club]] = await pool.execute(
      `SELECT c.name,
              (SELECT role FROM ClubMembers WHERE club_id = c.club_id AND user_id = ?) AS my_role,
              (SELECT role FROM ClubMembers WHERE club_id = c.club_id AND user_id = ?) AS their_role
         FROM Clubs c WHERE c.club_id = ?`,
      [req.session.userId, recipientId, clubId]
    );
    const [[player]] = await pool.execute('SELECT first_name, last_name FROM Users WHERE user_id = ?', [recipientId]);
    if (!club || !player) return fail("That club or player doesn't exist any more.");
    if (club.my_role !== 'organizer') return fail(`Only organizers of ${club.name} can invite players.`);
    const name = `${player.first_name} ${player.last_name}`;
    if (club.their_role) return fail(`${name} is already in ${club.name}.`);

    const [[existing]] = await pool.execute(
      'SELECT status FROM Invitations WHERE club_id = ? AND recipient_id = ?',
      [clubId, recipientId]
    );
    if (existing && existing.status === 'pending') {
      h.setFlash(req, 'info', `${name} already has an invitation to ${club.name}.`);
      return res.redirect(back);
    }

    await pool.execute(
      `INSERT INTO Invitations (club_id, sender_id, recipient_id) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE status = 'pending', sender_id = VALUES(sender_id),
                               sent_at = NOW(), responded_at = NULL`,
      [clubId, req.session.userId, recipientId]
    );
    h.setFlash(req, 'success', `Invitation to ${club.name} sent to ${name}.`);
    res.redirect(back);
  } catch (err) { next(err); }
});

// ---------- Accept or decline ----------

// One of my own pending invitations, or null.
async function findMyPending(conn, req) {
  const id = h.toId(req.params.id);
  if (!id) return null;
  const [rows] = await conn.execute(
    `SELECT i.invite_id, i.club_id, c.name AS club_name
       FROM Invitations i JOIN Clubs c ON c.club_id = i.club_id
      WHERE i.invite_id = ? AND i.recipient_id = ? AND i.status = 'pending'`,
    [id, req.session.userId]
  );
  return rows[0] || null;
}

// Accepting adds the membership in the same transaction.
router.post('/:id/accept', async (req, res, next) => {
  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();
    const invite = await findMyPending(conn, req);
    if (!invite) {
      await conn.rollback();
      h.setFlash(req, 'error', 'That invitation is no longer open.');
      return res.redirect('/invitations');
    }
    await conn.execute(
      "UPDATE Invitations SET status = 'accepted', responded_at = NOW() WHERE invite_id = ?",
      [invite.invite_id]
    );
    await conn.execute(
      "INSERT IGNORE INTO ClubMembers (club_id, user_id, role) VALUES (?, ?, 'member')",
      [invite.club_id, req.session.userId]
    );
    await conn.commit();
    h.setFlash(req, 'success', `Invitation accepted. Welcome to ${invite.club_name}!`);
    res.redirect(`/clubs/${invite.club_id}`);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
});

router.post('/:id/decline', async (req, res, next) => {
  try {
    const invite = await findMyPending(pool, req);
    if (!invite) {
      h.setFlash(req, 'error', 'That invitation is no longer open.');
      return res.redirect('/invitations');
    }
    await pool.execute(
      "UPDATE Invitations SET status = 'declined', responded_at = NOW() WHERE invite_id = ?",
      [invite.invite_id]
    );
    h.setFlash(req, 'info', `Invitation to ${invite.club_name} declined.`);
    res.redirect('/invitations');
  } catch (err) { next(err); }
});

module.exports = router;
