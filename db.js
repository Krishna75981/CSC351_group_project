/*
  Name:       Noah Xu
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    MySQL connection pool, plus queries used on more than one page.
*/
const mysql = require('mysql2/promise');
const { PLATFORMS } = require('./helpers');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'chess_club_finder',
  connectionLimit: 10,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
});

// One user with their city and state, or null.
async function getUser(userId) {
  const [rows] = await pool.execute(
    `SELECT u.user_id, u.first_name, u.last_name, u.email, u.zip, u.created_at,
            z.city, z.state, z.latitude, z.longitude
       FROM Users u
       JOIN ZipCodes z ON z.zip = u.zip
      WHERE u.user_id = ?`,
    [userId]
  );
  return rows[0] || null;
}

// A user's linked chess accounts.
async function getAccounts(userId) {
  const [rows] = await pool.execute(
    `SELECT account_id, platform, handle, rating
       FROM ChessAccounts
      WHERE user_id = ?
      ORDER BY FIELD(platform, 'chess.com', 'Lichess', 'USCF', 'FIDE')`,
    [userId]
  );
  return rows.map((a) => ({
    ...a,
    label: PLATFORMS[a.platform].label,
    url: PLATFORMS[a.platform].url(a.handle),
  }));
}

// Clubs a user belongs to, with their role and the member count.
async function getClubs(userId) {
  const [rows] = await pool.execute(
    `SELECT c.club_id, c.name, z.city, z.state, cm.role,
            (SELECT COUNT(*) FROM ClubMembers m WHERE m.club_id = c.club_id) AS member_count
       FROM ClubMembers cm
       JOIN Clubs c    ON c.club_id = cm.club_id
       JOIN ZipCodes z ON z.zip = c.zip
      WHERE cm.user_id = ?
      ORDER BY cm.role = 'organizer' DESC, c.name`,
    [userId]
  );
  return rows;
}

// Clubs a user organizes (for the Invite to club buttons).
async function getOrganizedClubs(userId) {
  const [rows] = await pool.execute(
    `SELECT c.club_id, c.name
       FROM ClubMembers cm
       JOIN Clubs c ON c.club_id = cm.club_id
      WHERE cm.user_id = ? AND cm.role = 'organizer'
      ORDER BY c.name`,
    [userId]
  );
  return rows;
}

module.exports = { pool, getUser, getAccounts, getClubs, getOrganizedClubs };
