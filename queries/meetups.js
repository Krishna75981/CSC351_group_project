/*
  Name:       Krishna Santhosh
  Course:     CSC351 Database Management
  Date:       2026-12-02
  Assignment: Semester project
  Purpose:    Two small meetup queries for panels on other people's pages: the
              home page's "Upcoming meetups" and the club page's meetup list.
              Each returns [{ event_id, title, starts_at, venue_name }], the
              shape those views already expect.
*/
const { pool } = require('../db');

// The next meetups within 25 miles of this user, soonest first. `me` is the
// row from getUser (it has longitude and latitude from the ZipCodes join).
async function upcomingNear(me, limit = 5) {
  const [rows] = await pool.query(
    `SELECT e.event_id, e.title, e.starts_at, v.name AS venue_name,
            ST_Distance_Sphere(POINT(z.longitude, z.latitude), POINT(?, ?)) / 1609.344 AS distance_miles
       FROM Events e
       JOIN Venues v   ON v.venue_id = e.venue_id
       JOIN ZipCodes z ON z.zip = v.zip
      WHERE e.starts_at > NOW()
     HAVING distance_miles <= 25
      ORDER BY e.starts_at, e.event_id
      LIMIT ?`,
    [me.longitude, me.latitude, limit]
  );
  return rows;
}

// The next meetups hosted for one club, soonest first.
async function upcomingForClub(clubId, limit = 5) {
  const [rows] = await pool.query(
    `SELECT e.event_id, e.title, e.starts_at, v.name AS venue_name
       FROM Events e
       JOIN Venues v ON v.venue_id = e.venue_id
      WHERE e.club_id = ? AND e.starts_at > NOW()
      ORDER BY e.starts_at, e.event_id
      LIMIT ?`,
    [clubId, limit]
  );
  return rows;
}

module.exports = { upcomingNear, upcomingForClub };
