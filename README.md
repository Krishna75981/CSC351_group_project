# CSC351_group_project

Chess Club Finder: a web app for finding chess clubs, players and meetups nearby.
Node.js + Express + EJS + MySQL 8.

| Feature | Who | Status |
| --- | --- | --- |
| Layout, nav, shared CSS, form-error pattern | Jackson | Done |
| Accounts, profiles, Find players, home page, app architecture | Noah | Done |
| Clubs, My clubs, Invitations | Jackson (pages), back end built on Noah's architecture | Done |
| Meetups, Venues, My meetups | — | Not built yet (nav links show the 404 page) |

## Latest update: Clubs & Invitations connected to the back end (Dec 1, 2026)

Branch `Jackson_dev_brand`. Noah's `Noah_dev` was merged in (no conflicts),
and the Clubs and Invitations pages, which used to run on fake data in
`layout-preview/`, now run on the real Express + MySQL app.

**Database (`sql/`)**
- New `Invitations` table: `club_id`, `sender_id`, `recipient_id`, `status`
  (pending / accepted / declined), `sent_at`, `responded_at`.
- One invitation per player per club (`UNIQUE (club_id, recipient_id)`).
  Inviting someone again after they declined sets it back to pending.
- Deleting a club deletes its invitations; deleting the sender's account
  keeps the invitation and shows "A former member".
- `seed.sql` adds 5 sample invitations.
- **Rerun `schema.sql`, `zipcodes.sql` and `seed.sql`** to get the new table.

**New routes**
- `routes/clubs.js`: find clubs (keyword, ZIP, distance), create, view,
  join, leave, and for organizers: edit, delete, manage members (make
  organizer, make member, remove).
- `routes/invitations.js`: My invitations, send (Noah's "Invite to club"
  buttons post here), accept (adds you to the club), decline.
- `routes/my.js`: My clubs.
- `app.js`: 3 lines added to register them. Nothing else of Noah's changed.

**Rules**
- A club always keeps at least one organizer: the last organizer can't
  leave or step down.
- Only organizers can edit or delete a club, manage members, or invite.
- No inviting yourself, an existing member, or someone with a pending
  invite. You can only answer your own invitations.

**Pages**
- New: `views/clubs/edit.ejs` (edit or delete a club) and
  `views/clubs/members.ejs` (manage members, see invites).
- Updated: Find clubs gets a ZIP field and errors; the club page gets an
  Accept/Decline banner when you're invited, and "Log in to join" brings
  you back to the club after logging in.
- Removed: `layout-preview/` and `test.txt`.

**Tested** in the browser against the seed data: every page, the error
cases and the blocked actions above. Full notes are in
[`docs/clubs-and-invitations.md`](docs/clubs-and-invitations.md).

**Still to do:** Meetups, Venues and My meetups. On Find players, the
Invite button still shows for players who already have a pending invite;
the server stops the duplicate.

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
   before the Invitations table was added, run all three again.**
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
| Home | `/` | Logged out: landing page. Logged in: My clubs, Players near you |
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
| Club page | `/clubs/1` | Members with ratings. Buttons change: organizer, member, not a member, logged out |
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
- Click "Log in to join" on a club while logged out: after logging in you
  come back to that club.

## What's in the repo

| Path | What it is |
| --- | --- |
| `app.js` | Starts the server: sessions, home page, routes, error page |
| `db.js` | MySQL connection and shared queries |
| `helpers.js` | `requireLogin`, `setFlash` and form validation |
| `routes/` | `auth.js`, `profile.js`, `players.js` (Noah); `clubs.js`, `invitations.js`, `my.js` (Jackson) |
| `views/partials/` | Shared header, footer and form-error partials |
| `views/auth/`, `views/profile/`, `views/players/` | Account and player pages |
| `views/clubs/`, `views/invitations/`, `views/my/` | Club and invitation pages |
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

## Adding another feature

- Create `routes/meetups.js` (etc.) with `express.Router()` and add
  `app.use('/meetups', require('./routes/meetups'));` in `app.js`.
- `const { pool } = require('../db');` for queries, and
  `const { requireLogin, setFlash } = require('../helpers');`.
  The logged-in user's id is `req.session.userId`.
- Add new tables to `sql/schema.sql`.
- The club page already has an "Upcoming meetups" box: pass real rows as
  `meetups: [{ event_id, title, starts_at, venue_name }]` from
  `GET /clubs/:id` in `routes/clubs.js`. `/my/meetups` can go in `routes/my.js`.
