# CSC351_group_project

Chess Club Finder: a web app for finding chess clubs, players and meetups nearby.

## Branch `Jackson_dev_brand`: layout and Clubs draft

This branch contains Jackson's draft of the shared layout (header, nav,
footer, CSS) and the Clubs & Invitations pages. It runs on a small
**preview server with fake data**: no database, no real login. It's for
trying out the look and feel before the real `app.js` exists.

### Requirements

- [Node.js](https://nodejs.org/) 18 or newer (check with `node -v`)
- Git

### Run it

1. Get the branch.

   If you haven't cloned the repo yet:
   ```bash
   git clone -b Jackson_dev_brand https://github.com/Krishna75981/CSC351_group_project.git
   cd CSC351_group_project
   ```

   If you already have it:
   ```bash
   git fetch origin
   git checkout Jackson_dev_brand
   ```

2. Install and start the preview server:
   ```bash
   cd layout-preview
   npm install
   npm start
   ```

3. Open http://localhost:3000 in your browser.

4. Stop the server with `Ctrl + C` in the terminal.

If port 3000 is taken, pick another port:
```bash
PORT=3001 npm start                         # macOS, Linux, Git Bash
$env:PORT=3001; npm start                   # Windows PowerShell
```

### What to try

| Page | URL | What to check |
| --- | --- | --- |
| Find clubs | `/clubs` | Search by keyword and distance |
| Club detail | `/clubs/1`, `/clubs/2`, `/clubs/3` | Buttons change by role: organizer, member, not a member |
| Create club | `/clubs/new` | Submit it empty, or with the name `Queens Knights`, to see form errors |
| My clubs | `/my/clubs` | Clubs you belong to, with your role |
| Invitations | `/invitations` | Accept or Decline shows a banner |

- **Log out** in the nav shows the logged-out header. **Log in** switches back. Neither asks for a password.
- Make the window narrower than 1000px to see the phone menu.
- Meetups, Venues, Players and Profile show a "Not built yet" page. They belong to other features.
- Join, Leave, Accept, Decline and Create show a success message but don't save anything.

### What's in this branch

| Path | What it is |
| --- | --- |
| `views/partials/header.ejs`, `footer.ejs` | Shared page shell and nav, used by every page |
| `views/partials/form-errors.ejs`, `field-error.ejs` | Shared way to show form errors |
| `public/css/style.css` | Shared stylesheet |
| `public/js/nav.js` | Phone menu toggle |
| `views/clubs/`, `views/invitations/`, `views/my/clubs.ejs` | Draft Clubs & Invitations pages |
| `layout-preview/` | Throwaway preview server with fake data. Delete once the real app runs. |

`layout-preview/README.md` describes what the header expects from
`app.js` and the team's form-error convention.

---

## Branch `Noah_dev`: the real app, with Accounts & Players

The working Express + MySQL app: register, log in, profiles, linked chess
accounts, Find players and the home page. It uses the layout and CSS from
`Jackson_dev_brand`.

### Requirements

- Node.js 18 or newer
- MySQL 8 and MySQL Workbench

### Run it

1. Install the packages from the repo root:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and put in your MySQL password.
3. In MySQL Workbench, open and run these three files, in this order:
   `sql/schema.sql`, `sql/zipcodes.sql`, `sql/seed.sql`.
   Running them again resets the database.
4. Start the app and open http://localhost:3000:
   ```bash
   npm start
   ```

Every sample user's password is `chess1234`. Try `noah@example.com`.

### What to try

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

### What's in this branch

| Path | What it is |
| --- | --- |
| `app.js` | Starts the server: sessions, home page, error page |
| `db.js` | MySQL connection and shared queries |
| `helpers.js` | `requireLogin`, `setFlash` and form validation |
| `routes/` | `auth.js`, `profile.js`, `players.js` |
| `views/auth/`, `views/profile/`, `views/players/` | Pages for those routes |
| `views/home.ejs`, `views/error.ejs` | Home page and the 404/500 page |
| `public/js/validate.js` | Client-side validation for forms marked `data-validate` |
| `sql/` | `schema.sql`, `zipcodes.sql` (PA, NJ, DE, NY, MD), `seed.sql` |

### Adding another feature

- Create `routes/clubs.js` (etc.) with `express.Router()` and add
  `app.use('/clubs', require('./routes/clubs'));` in `app.js`.
- `const { pool } = require('../db');` for queries, and
  `const { requireLogin, setFlash } = require('../helpers');`.
  The logged-in user's id is `req.session.userId`.
- Add new tables to `sql/schema.sql`.
