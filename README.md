# CSC351_group_project

Chess Club Finder: a web app for finding chess clubs, players and meetups nearby.
Node.js + Express + EJS + MySQL 8.

| Feature | Who | Status |
| --- | --- | --- |
| Layout, nav, shared CSS, form-error pattern | Jackson | Done |
| Accounts, profiles, Find players, home page, app architecture | Noah | Done |
| Clubs, My clubs, Invitations | Jackson (pages), back end built on Noah's architecture | Done |
| Meetups, Venues, My meetups | Krishna | Done |

Every feature is built. The nav has no dead links left.

## Latest update: Meetups, Venues and My meetups (Dec 2, 2026)

The last three nav links now work, and the "Upcoming meetups" boxes that the
home page and the club page had been leaving empty are filled with real rows.

**Database (`sql/`)** — five new tables:

- `Venues`: name, address, ZIP, type (cafe / library / club hall / other) and
  `added_by`. Deleting the person who added it keeps the venue.
- `Events`: title, start time, capacity, venue, host, optional club
  (`NULL` means it isn't a club meetup) and type.
- `Tournaments` and `CasualMeetups`: subtypes of `Events`. `event_id` is both
  the primary key and a foreign key, so an event has at most one row in each.
  Tournaments add time control, rounds and an optional rating cap; casual
  meetups add skill level and whether boards are provided.
- `RSVPs`: one row per person per event (`PRIMARY KEY (event_id, user_id)`),
  with status going / maybe / not going.
- `seed.sql` adds 6 venues, 8 meetups and 39 RSVPs. Event dates are relative
  to when you load the seed, so there are always upcoming meetups to see.
  One meetup is in the past, and one is full, to show those cases.
- **Rerun `schema.sql`, `zipcodes.sql` and `seed.sql`** to get the new tables.

**New routes**

- `routes/meetups.js`: find meetups (ZIP, distance, type, date, spots left),
  the meetup page, create, edit, cancel, RSVP and remove an RSVP.
- `routes/venues.js`: find venues, add, edit, delete.
- `routes/my.js`: My meetups, split into ones you host and ones you're going to.
- `queries/meetups.js`: the two small queries the home page and the club page
  use for their "Upcoming meetups" boxes, so that SQL isn't written twice.
- `app.js`: 2 lines to register the routes, and the home page now passes
  `meetups` to the view.

**Rules**

- Only the host can edit or cancel a meetup, and only before it starts.
- Capacity is 2 to 500, and you can't lower it below the number already going.
- RSVPs close once a meetup has started. "Going" is refused when the meetup is
  full, but pressing Going again when you're already going still works.
- The full check runs inside a transaction with `SELECT ... FOR UPDATE`, so two
  people claiming the last seat at the same time can't both get in.
- A meetup can only be attached to a club you organize.
- Only the person who added a venue can edit it, and a venue can't be deleted
  while meetups still use it.

## Previous update: Clubs & Invitations (Dec 1, 2026)

The Clubs and Invitations pages, which used to run on fake data in
`layout-preview/`, were connected to the real Express + MySQL app.

- New `Invitations` table: `club_id`, `sender_id`, `recipient_id`, `status`
  (pending / accepted / declined), `sent_at`, `responded_at`, with one
  invitation per player per club.
- `routes/clubs.js` (find, create, view, join, leave, edit, delete, manage
  members), `routes/invitations.js` (send, accept, decline) and
  `routes/my.js` (My clubs).
- A club always keeps at least one organizer. Only organizers can edit or
  delete a club, manage members, or invite. No inviting yourself, an existing
  member, or someone who already has a pending invite.

Full notes: [`docs/clubs-and-invitations.md`](docs/clubs-and-invitations.md).

## Run it

Requirements: Node.js 18 or newer, MySQL 8 and MySQL Workbench.

1. Install the packages from the repo root:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and put in your MySQL password.
3. In MySQL Workbench, open and run these three files, in this order:
   `sql/schema.sql`, `sql/zipcodes.sql`, `sql/seed.sql`.
   Running them again resets the database. **If you loaded the database
   before the meetup tables were added, run all three again**, or the home
   page and the meetup pages will fail.
4. Start the app and open http://localhost:3000:
   ```bash
   npm start
   ```

Every sample user's password is `chess1234`. Try `noah@example.com`
and `jackson@example.com`.

## What to try

### Accounts and players

| Page | URL | What to check |
| --- | --- | --- |
| Home | `/` | Logged out: landing page. Logged in: My clubs, Upcoming meetups, Players near you |
| Register | `/register` | Submit it empty, or with `noah@example.com`, to see form errors |
| Log in | `/login` | A wrong password shows one generic message |
| My profile | `/profile` | Your details, chess accounts and clubs |
| Edit profile | `/profile/edit` | Edit details, link or remove accounts, change password, delete account |
| Find players | `/players` | Change distance, platform and rating range; try min 2000 and max 1000 |
| Player profile | `/players/7` | "Invite to club" shows if you organize a club they're not in |

- Log in as `jackson@example.com` and try deleting the account: it's blocked,
  because he's the only organizer of a club with other members.
- Open `/profile` while logged out: you're sent to log in, then brought back.

### Clubs and invitations

| Page | URL | What to check |
| --- | --- | --- |
| Find clubs | `/clubs` | Works logged out (type a ZIP like `19131`). Logged in, it starts from your ZIP. Try keyword `endgame`, or 100 miles |
| Club page | `/clubs/1` | Members with ratings, and the club's upcoming meetups. Buttons change: organizer, member, not a member, logged out |
| Create club | `/clubs/new` | Submit it empty, or with the name `Hawk Hill Chess Club`, to see form errors |
| Edit club | `/clubs/1/edit` | Organizers only. Edit details, or delete the club |
| Manage members | `/clubs/1/members` | Organizers only. Make organizer, make member, remove; see open and declined invites |
| My clubs | `/my/clubs` | Clubs you belong to, with your role |
| Invitations | `/invitations` | Accept adds you to the club; Decline keeps a record |

- Log in as `jackson@example.com`: two pending invitations (Hawk Hill, Main
  Line Endgame). Accept one, and he shows up in that club's member list.
- As `noah@example.com`, go to `/players`, find Ana Ruiz and click Invite.
  Log in as `ana@example.com` to see it.
- As `jackson@example.com`, try Leave on University City Knights: blocked,
  because he's its only organizer.

### Meetups and venues

| Page | URL | What to check |
| --- | --- | --- |
| Find meetups | `/meetups` | Type a ZIP like `19131`. Filter by type, by date, or tick "only with spots left" |
| Meetup page | `/meetups/1` | A tournament: time control, rounds, rating cap, who's coming, and the RSVP buttons |
| Meetup page | `/meetups/3` | A casual meetup: skill level and whether boards are provided |
| Create meetup | `/meetups/new` | Submit it empty. Pick Tournament and Casual to see the extra fields swap |
| Edit meetup | `/meetups/3/edit` | Hosts only. Log in as `jackson@example.com`, who hosts this one |
| My meetups | `/my/meetups` | Split into "Hosting" and "Going or maybe" |
| Find venues | `/venues` | Type a ZIP. Each venue shows its type, distance and next meetup |
| Add venue | `/venues/new` | Submit it empty, or with a ZIP outside PA/NJ/DE/NY/MD |

- Coffee and Chess is full (6 of 6). Log in as `mei@example.com`, who answered
  Maybe, and open `/meetups/5`: Going is greyed out, with "This meetup is full,
  so you can't answer Going." Jackson is already one of the six, so for him the
  button stays live. The server checks again on submit, so a stale page can't
  get round it.
- On `/meetups/3/edit` as `jackson@example.com`, try setting capacity to 1:
  it's refused, because four people are already going.
- As `jackson@example.com`, open `/venues` and edit University City Club Hall,
  which he added. The other venues have no Edit button. Try deleting it: it's
  refused, because a meetup is booked there.
- Search `/meetups` with a past date in "On or after": November Blitz Night
  still won't appear, because search only shows upcoming meetups.

## What's in the repo

| Path | What it is |
| --- | --- |
| `app.js` | Starts the server: sessions, home page, routes, error page |
| `db.js` | MySQL connection and shared queries |
| `helpers.js` | `requireLogin`, `setFlash` and form validation |
| `queries/meetups.js` | The meetup queries the home page and club page share |
| `routes/` | `auth.js`, `profile.js`, `players.js` (Noah); `clubs.js`, `invitations.js`, `my.js` (Jackson); `meetups.js`, `venues.js` (Krishna) |
| `views/partials/` | Shared header, footer and form-error partials |
| `views/auth/`, `views/profile/`, `views/players/` | Account and player pages |
| `views/clubs/`, `views/invitations/`, `views/my/` | Club, invitation, My clubs and My meetups pages |
| `views/meetups/`, `views/venues/` | Meetup and venue pages |
| `views/home.ejs`, `views/error.ejs` | Home page and the 404/500 page |
| `public/css/style.css`, `public/js/nav.js` | Shared styles and the phone menu |
| `public/js/validate.js` | Client-side validation for forms marked `data-validate` |
| `sql/` | `schema.sql`, `zipcodes.sql` (PA, NJ, DE, NY, MD), `seed.sql` |
| `docs/clubs-and-invitations.md` | Notes on what the Clubs & Invitations work added and why |

## Conventions

- **Header:** every view starts with `include('../partials/header', { title })`
  and ends with `include('../partials/footer')`. `app.js` sets
  `currentUser`, `currentPath` and `message` for it.
- **Form errors:** when validation fails, re-render the same view with
  `errors: { fieldName: 'Message', _form: 'Message for the whole form' }`
  and `values` (what the user typed). When it succeeds, `setFlash` and
  redirect.
- **SQL:** always `?` placeholders, never string-built values.
- **Distance:** `ST_Distance_Sphere` against the `ZipCodes` table, divided by
  1609.344 for miles. Filter it in `HAVING`, not `WHERE`.
- **Routes:** `express.Router()` in `routes/`, registered in `app.js` with
  `app.use('/thing', require('./routes/thing'));`. Use
  `const { pool } = require('../db');` and
  `const { requireLogin, setFlash } = require('../helpers');`.
  The logged-in user's id is `req.session.userId`.

## Still to do

- On Find players, the Invite button still shows for players who already have
  a pending invite. The server stops the duplicate.
- On the meetup page, "Your response" prints above the "Your RSVP" heading, so
  it reads as if it belongs to the section before it.
