# Clubs & Invitations: connecting the front end to the back end

**Branch:** `Jackson_dev_brand` · **Date:** December 1, 2026 · **Author:** Jackson

## Summary

Noah's `Noah_dev` branch (accounts, profiles, Find players, the app
architecture) is now merged into `Jackson_dev_brand`. On top of it, the
Clubs and Invitations pages that used to run on fake data now run on the
real Express + MySQL app, following Noah's patterns. The throwaway
`layout-preview/` server is gone.

Every page was tested in the browser against the seed data, including the
error cases. The server logged no errors.

## 1. Merge

- `Noah_dev` was built directly on top of `Jackson_dev_brand`, so the merge
  was a fast-forward with no conflicts. Noah's files are unchanged except
  for 3 lines in `app.js` that register the new routes.

## 2. Database changes (`sql/`)

**New table: `Invitations`** (end of `schema.sql`)

| Column | Type | Notes |
| --- | --- | --- |
| `invite_id` | INT UNSIGNED, PK | auto increment |
| `club_id` | FK → Clubs | ON DELETE CASCADE: deleting a club deletes its invites |
| `sender_id` | FK → Users, NULL | ON DELETE SET NULL: shown as "A former member" |
| `recipient_id` | FK → Users | ON DELETE CASCADE |
| `status` | ENUM pending / accepted / declined | default pending |
| `sent_at`, `responded_at` | DATETIME | `responded_at` is NULL only while pending (CHECK constraint) |

- `UNIQUE (club_id, recipient_id)`: one invitation per player per club.
  Inviting someone again after they declined sets the same row back to
  pending, so there's no pile-up of duplicates.
- Index `(recipient_id, status)` for the "my invitations" query.
- MySQL doesn't allow a CHECK on a column with `ON DELETE SET NULL`, so
  "you can't invite yourself" is checked in the app instead.
- `seed.sql` adds 5 sample invitations. Jackson has 2 pending ones, Noah has
  an accepted one, Sam a declined one, and Lucia a pending one.

**Everyone needs to reload the database:** run `schema.sql`,
`zipcodes.sql` and `seed.sql` again, in that order.

## 3. New routes

All of them use Noah's helpers: `requireLogin`, `setFlash`, `clean`,
`checkZip`, `onlyErrors` and `toId`. They use `?` placeholders for every
SQL value and follow the form-error convention (re-render with
`errors` and `values`; on success, flash a message and redirect).

### `routes/clubs.js` (mounted at `/clubs`)

| Method | URL | Who | What it does |
| --- | --- | --- | --- |
| GET | `/clubs` | anyone | Search by keyword, ZIP and distance (5 to 100 mi). Logged-in users start from their own ZIP. Uses the same `ST_Distance_Sphere` distance math as Find players. |
| GET | `/clubs/new` | logged in | Create club form, with the user's ZIP filled in |
| POST | `/clubs` | logged in | Creates the club **and** the creator's organizer membership in one transaction |
| GET | `/clubs/:id` | anyone | Club page: members with ratings, and Join / Leave / Log in to join. Shows an Accept/Decline banner if you have a pending invite. |
| GET | `/clubs/:id/join` | logged in | Where "Log in to join" points: after logging in, you come back to the club |
| POST | `/clubs/:id/join` | logged in | Join. Also marks a pending invite to that club as accepted. |
| POST | `/clubs/:id/leave` | member | Leave. The last organizer can't leave (see rules below). |
| GET/POST | `/clubs/:id/edit` | organizer | Edit name, description, ZIP |
| POST | `/clubs/:id/delete` | organizer | Delete the club, after ticking a confirm box. Members and invites go via CASCADE. |
| GET | `/clubs/:id/members` | organizer | Manage members, plus open and declined invitations |
| POST | `/clubs/:id/members/:userId` | organizer | `action` = `promote`, `demote` or `remove` |

### `routes/invitations.js` (mounted at `/invitations`, login required)

| Method | URL | What it does |
| --- | --- | --- |
| GET | `/invitations` | My invitations, pending first |
| POST | `/invitations` | Send one. This is where Noah's "Invite to club" buttons on Find players and player profiles were already posting. Afterwards you go back to the page you came from, with the search kept. |
| POST | `/invitations/:id/accept` | Marks it accepted and adds the membership, in one transaction |
| POST | `/invitations/:id/decline` | Marks it declined |

### `routes/my.js` (mounted at `/my`, login required)

| Method | URL | What it does |
| --- | --- | --- |
| GET | `/my/clubs` | Uses Noah's `getClubs()` from `db.js` |

## 4. Rules the back end enforces

- **A club always has at least one organizer.** The last organizer can't
  leave or step down to member. This matches Noah's rule that blocks
  deleting your account while you're the only organizer of a club with
  other members. If you're the club's only member, the message tells you to
  delete the club from Edit club instead.
- **Only organizers** can edit or delete a club, manage members, or send
  invites for it. Anyone else gets "Only the club's organizers can do
  that."
- **Invites:** you can't invite yourself, someone who's already a member,
  or someone who already has a pending invite. You can only accept or
  decline your own pending invitations: changing the id in the URL doesn't
  work.
- Club names are unique (the database checks this case-insensitively) and
  must be 3 to 80 characters. The ZIP must be in the ZipCodes table.

## 5. View changes

| View | Change |
| --- | --- |
| `clubs/index.ejs` | Added the Near ZIP field, ZIP errors, the 100-mile option, a "N clubs found" line and an empty state for logged-out users. Turned on `validate.js`. |
| `clubs/new.ejs` | Turned on `validate.js` client-side checks |
| `clubs/show.ejs` | Pending-invite banner; ratings use platform labels and show "unrated"; "Log in to join" returns you to the club |
| `clubs/edit.ejs` | **New.** Details form plus a delete form, laid out like Noah's Edit profile page |
| `clubs/members.ejs` | **New.** Members table with Make organizer, Make member and Remove; invitations table |
| `invitations/index.ejs`, `my/clubs.ejs` | Updated the header comments; "1 member" instead of "1 members" |

## 6. Removed

- `layout-preview/`: the fake-data preview server isn't needed now the real app runs
- `test.txt`

## 7. Testing

Tested against the seed data while logged out, as `jackson@example.com` and
as `marco@example.com`:

- Find clubs: no ZIP, a valid ZIP, an unknown ZIP, keyword search, a wider distance
- Create club: empty form, a duplicate name (different case), an unknown ZIP, a valid club
- Edit and delete: too-short name, valid edit, delete without the confirm box, delete
- Join, leave, and the last organizer / only member being blocked from leaving
- Manage members: promote, demote, demoting the last organizer (blocked), removing yourself (blocked)
- Invitations: accept, accepting twice, decline, someone else's invite, sending, duplicate, already a member, not an organizer, yourself, re-inviting after a decline
- Pages a non-organizer shouldn't reach, a club that doesn't exist (404), and pages that need login while logged out

## 8. Not done yet / for the team

- **Meetups, Venues, My meetups** aren't built. Their nav links show the 404
  page. The club page already has an "Upcoming meetups" box: pass
  `meetups: [{ event_id, title, starts_at, venue_name }]` from
  `GET /clubs/:id`. `/my/meetups` can go in `routes/my.js`.
- **For Noah (small):** on Find players and player profiles, the "Invite"
  button still shows for players who already have a pending invite. The
  server catches it ("already has an invitation"), but `inviteClubs` in
  `routes/players.js` could also leave out clubs with a pending invite.
- The old view comments said the Clubs back end was Krishna's. It's built
  now. Krishna, please review `routes/clubs.js` and `routes/invitations.js`
  if that was your part.
- There's no nav badge for pending invitations yet. That could be a small
  follow-up.
