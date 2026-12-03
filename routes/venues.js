/*
  Name:       Krishna Santhosh
  Course:     CSC351 Database Management
  Date:       2026-12-02
  Assignment: Semester project
  Purpose:    Venues: find venues near a ZIP code with their upcoming meetups,
              add a venue, and edit or delete a venue you added. A venue that
              still has meetups can't be deleted.
*/
const express = require('express');

const { pool, getUser } = require('../db');
const h = require('../helpers');

const router = express.Router();

const DISTANCES = [5, 10, 25, 50, 100];
const VENUE_TYPES = ['cafe', 'library', 'club hall', 'other'];
const UNKNOWN_ZIP = "We don't recognize that ZIP code. We currently cover PA, NJ, DE, NY and MD.";

// ---------- Find venues ----------
// Open to everyone. Logged-in users search from their own ZIP by default.

router.get('/', async (req, res, next) => {
  try {
    const me = req.session.userId ? await getUser(req.session.userId) : null;
    const raw = h.clean(req.query, ['zip', 'distance', 'type']);
    const filters = {
      zip: raw.zip || (me ? me.zip : ''),
      distance: DISTANCES.includes(Number(raw.distance)) ? Number(raw.distance) : 25,
      type: VENUE_TYPES.includes(raw.type) ? raw.type : '',
    };
    const page = { filters, errors: {}, origin: null, venues: [], distances: DISTANCES, types: VENUE_TYPES, userId: req.session.userId || null };

    if (!filters.zip) return res.render('venues/index', page);

    const zipError = h.checkZip(filters.zip);
    if (zipError) page.errors.zip = zipError;
    else {
      const [z] = await pool.execute('SELECT zip, city, state, latitude, longitude FROM ZipCodes WHERE zip = ?', [filters.zip]);
      page.origin = z[0] || null;
      if (!page.origin) page.errors.zip = UNKNOWN_ZIP;
    }
    if (Object.keys(page.errors).length) return res.status(400).render('venues/index', page);

    // The "upcoming only" test is in the LEFT JOIN's ON clause, not in WHERE.
    // In WHERE it would throw away venues with no upcoming meetups; in ON they
    // stay in the list with a count of 0.
    const params = [page.origin.longitude, page.origin.latitude];
    let where = '1 = 1';
    if (filters.type) { where += ' AND v.venue_type = ?'; params.push(filters.type); }
    params.push(filters.distance);

    const [venues] = await pool.query(
      `SELECT v.venue_id, v.name, v.address, v.venue_type, v.added_by,
              z.city, z.state, z.zip,
              ST_Distance_Sphere(POINT(z.longitude, z.latitude), POINT(?, ?)) / 1609.344 AS distance_miles,
              COUNT(e.event_id) AS upcoming,
              MIN(e.starts_at) AS next_start
         FROM Venues v
         JOIN ZipCodes z ON z.zip = v.zip
         LEFT JOIN Events e ON e.venue_id = v.venue_id AND e.starts_at > NOW()
        WHERE ${where}
        GROUP BY v.venue_id, v.name, v.address, v.venue_type, v.added_by,
                 z.city, z.state, z.zip, z.longitude, z.latitude
       HAVING distance_miles <= ?
        ORDER BY distance_miles, v.name
        LIMIT 100`,
      params
    );
    page.venues = venues.map((v) => ({
      ...v,
      distance_miles: Number(v.distance_miles),
      upcoming: Number(v.upcoming),
    }));
    res.render('venues/index', page);
  } catch (err) { next(err); }
});

// ---------- Add and edit ----------

function readForm(body) {
  const v = h.clean(body, ['name', 'address', 'zip', 'venue_type']);
  v.name = v.name.replace(/\s+/g, ' ');
  v.address = v.address.replace(/\s+/g, ' ');
  return v;
}

// Returns { errors }. The ZIP must be one of the ZIP codes we know, because the
// venue's city, state and distance all come from the ZipCodes table.
async function checkForm(v) {
  const errors = {};
  if (!v.name) errors.name = 'Name is required.';
  else if (v.name.length > 100) errors.name = 'Name can be up to 100 characters.';
  if (!v.address) errors.address = 'Address is required.';
  else if (v.address.length > 200) errors.address = 'Address can be up to 200 characters.';
  const zipError = h.checkZip(v.zip);
  if (zipError) errors.zip = zipError;
  else {
    const [z] = await pool.execute('SELECT zip FROM ZipCodes WHERE zip = ?', [v.zip]);
    if (z.length === 0) errors.zip = UNKNOWN_ZIP;
  }
  if (!VENUE_TYPES.includes(v.venue_type)) errors.venue_type = 'Choose a venue type.';
  return errors;
}

// The venue plus how many meetups (past or upcoming) use it.
async function loadVenue(id) {
  const [rows] = await pool.execute(
    `SELECT v.venue_id, v.name, v.address, v.zip, v.venue_type, v.added_by,
            (SELECT COUNT(*) FROM Events e WHERE e.venue_id = v.venue_id) AS meetups
       FROM Venues v
      WHERE v.venue_id = ?`,
    [id]
  );
  return rows[0] ? { ...rows[0], meetups: Number(rows[0].meetups) } : null;
}

// Only the person who added a venue can change it. Returns true when handled.
function refuse(req, res, venue) {
  if (venue.added_by !== req.session.userId) {
    h.setFlash(req, 'error', 'Only the person who added this venue can change it.');
    res.redirect('/venues');
    return true;
  }
  return false;
}

function renderForm(res, status, venue, values, errors, deleteErrors) {
  res.status(status).render('venues/form', { venue, values, errors, deleteErrors, types: VENUE_TYPES });
}

router.get('/new', h.requireLogin, (req, res) => {
  const values = { name: '', address: '', zip: '', venue_type: 'cafe' };
  renderForm(res, 200, null, values, {}, {});
});

router.post('/', h.requireLogin, async (req, res, next) => {
  try {
    const v = readForm(req.body);
    const errors = await checkForm(v);
    if (Object.keys(errors).length) return renderForm(res, 400, null, v, errors, {});

    await pool.execute(
      'INSERT INTO Venues (name, address, zip, venue_type, added_by) VALUES (?, ?, ?, ?, ?)',
      [v.name, v.address, v.zip, v.venue_type, req.session.userId]
    );
    h.setFlash(req, 'success', `${v.name} was added.`);
    res.redirect(`/venues?zip=${v.zip}`);
  } catch (err) { next(err); }
});

router.get('/:id/edit', h.requireLogin, async (req, res, next) => {
  try {
    const id = h.toId(req.params.id);
    if (!id) return next();   // 404
    const venue = await loadVenue(id);
    if (!venue) return next();   // 404
    if (refuse(req, res, venue)) return;
    renderForm(res, 200, venue, { name: venue.name, address: venue.address, zip: venue.zip, venue_type: venue.venue_type }, {}, {});
  } catch (err) { next(err); }
});

router.post('/:id/edit', h.requireLogin, async (req, res, next) => {
  try {
    const id = h.toId(req.params.id);
    if (!id) return next();   // 404
    const venue = await loadVenue(id);
    if (!venue) return next();   // 404
    if (refuse(req, res, venue)) return;

    const v = readForm(req.body);
    const errors = await checkForm(v);
    if (Object.keys(errors).length) return renderForm(res, 400, venue, v, errors, {});

    await pool.execute(
      'UPDATE Venues SET name = ?, address = ?, zip = ?, venue_type = ? WHERE venue_id = ? AND added_by = ?',
      [v.name, v.address, v.zip, v.venue_type, id, req.session.userId]
    );
    h.setFlash(req, 'success', 'Venue updated.');
    res.redirect(`/venues?zip=${v.zip}`);
  } catch (err) { next(err); }
});

// A venue can only be deleted when no meetup uses it. The foreign key from
// Events is ON DELETE RESTRICT, so the database refuses too; we check first to
// give a clear message, and still catch the database's refusal in case a
// meetup is created at the same moment.
router.post('/:id/delete', h.requireLogin, async (req, res, next) => {
  try {
    const id = h.toId(req.params.id);
    if (!id) return next();   // 404
    const venue = await loadVenue(id);
    if (!venue) return next();   // 404
    if (refuse(req, res, venue)) return;

    const values = { name: venue.name, address: venue.address, zip: venue.zip, venue_type: venue.venue_type };
    if (venue.meetups > 0) {
      return renderForm(res, 400, venue, values, {},
        { _form: `${venue.name} is used by ${venue.meetups} ${venue.meetups === 1 ? 'meetup' : 'meetups'}, so it can't be deleted. Cancel or move those meetups first.` });
    }
    if (h.str(req.body.confirm) !== 'yes') {
      return renderForm(res, 400, venue, values, {}, { confirm: 'Tick the box to confirm you want to delete the venue.' });
    }
    try {
      await pool.execute('DELETE FROM Venues WHERE venue_id = ? AND added_by = ?', [id, req.session.userId]);
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        return renderForm(res, 400, venue, values, {}, { _form: "A meetup was just created at this venue, so it can't be deleted." });
      }
      throw err;
    }
    h.setFlash(req, 'success', `${venue.name} was deleted.`);
    res.redirect('/venues');
  } catch (err) { next(err); }
});

module.exports = router;
