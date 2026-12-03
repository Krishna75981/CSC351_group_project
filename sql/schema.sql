-- ============================================================================
-- Name:       Jackson Le, Krishna Santhosh, Noah Xu
-- Course:     CSC351 Database Management
-- Date:       2026-12-01
-- Assignment: Semester project
-- Purpose:    Tables for Chess Club Finder (Invitations table added by Jackson). Run this first, then
--             zipcodes.sql, then seed.sql. Needs MySQL 8.0.16 or newer.
-- ============================================================================

DROP DATABASE IF EXISTS chess_club_finder;
CREATE DATABASE chess_club_finder
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;   -- case-insensitive, so Bob@x.com = bob@x.com
USE chess_club_finder;

-- ZipCodes: city, state and center point of each ZIP code, for distance search.
CREATE TABLE ZipCodes (
  zip        CHAR(5)        NOT NULL,
  city       VARCHAR(60)    NOT NULL,
  state      CHAR(2)        NOT NULL,
  latitude   DECIMAL(8, 5)  NOT NULL,
  longitude  DECIMAL(8, 5)  NOT NULL,
  CONSTRAINT pk_zipcodes PRIMARY KEY (zip),
  CONSTRAINT chk_zip_format CHECK (zip REGEXP '^[0-9]{5}$'),
  CONSTRAINT chk_zip_lat    CHECK (latitude  BETWEEN -90  AND 90),
  CONSTRAINT chk_zip_lng    CHECK (longitude BETWEEN -180 AND 180)
);

-- Users: registered players. password_hash is a bcrypt hash, never the password.
CREATE TABLE Users (
  user_id        INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  first_name     VARCHAR(50)   NOT NULL,
  last_name      VARCHAR(50)   NOT NULL,
  email          VARCHAR(100)  NOT NULL,
  password_hash  CHAR(60)      NOT NULL,
  zip            CHAR(5)       NOT NULL,
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_users       PRIMARY KEY (user_id),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT fk_users_zip   FOREIGN KEY (zip) REFERENCES ZipCodes (zip)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_users_first CHECK (CHAR_LENGTH(TRIM(first_name)) > 0),
  CONSTRAINT chk_users_last  CHECK (CHAR_LENGTH(TRIM(last_name)) > 0),
  CONSTRAINT chk_users_email CHECK (email LIKE '%_@_%._%')
);

-- ChessAccounts: linked accounts, at most one per platform per user.
CREATE TABLE ChessAccounts (
  account_id  INT UNSIGNED       NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED       NOT NULL,
  platform    ENUM('chess.com', 'Lichess', 'USCF', 'FIDE') NOT NULL,
  handle      VARCHAR(30)        NOT NULL,
  rating      SMALLINT UNSIGNED  NULL,          -- NULL means unrated
  added_at    DATETIME           NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_chessaccounts PRIMARY KEY (account_id),
  CONSTRAINT uq_chessaccounts_user_platform UNIQUE (user_id, platform),
  CONSTRAINT fk_chessaccounts_user FOREIGN KEY (user_id) REFERENCES Users (user_id)
    ON DELETE CASCADE,
  CONSTRAINT chk_chessaccounts_rating CHECK (rating IS NULL OR rating BETWEEN 100 AND 3500),
  CONSTRAINT chk_chessaccounts_uscf   CHECK (platform <> 'USCF' OR handle REGEXP '^[0-9]{8}$'),
  CONSTRAINT chk_chessaccounts_fide   CHECK (platform <> 'FIDE' OR handle REGEXP '^[0-9]{4,10}$')
);

-- Clubs: created_by becomes NULL if that user deletes their account.
CREATE TABLE Clubs (
  club_id      INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  name         VARCHAR(80)    NOT NULL,
  description  VARCHAR(1000)  NULL,
  zip          CHAR(5)        NOT NULL,
  created_by   INT UNSIGNED   NULL,
  created_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_clubs      PRIMARY KEY (club_id),
  CONSTRAINT uq_clubs_name UNIQUE (name),
  CONSTRAINT fk_clubs_zip  FOREIGN KEY (zip) REFERENCES ZipCodes (zip)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_clubs_creator FOREIGN KEY (created_by) REFERENCES Users (user_id)
    ON DELETE SET NULL,
  CONSTRAINT chk_clubs_name CHECK (CHAR_LENGTH(TRIM(name)) >= 3)
);

-- ClubMembers: who belongs to which club, and their role.
CREATE TABLE ClubMembers (
  club_id    INT UNSIGNED  NOT NULL,
  user_id    INT UNSIGNED  NOT NULL,
  role       ENUM('organizer', 'member') NOT NULL DEFAULT 'member',
  joined_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_clubmembers PRIMARY KEY (club_id, user_id),
  CONSTRAINT fk_clubmembers_club FOREIGN KEY (club_id) REFERENCES Clubs (club_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_clubmembers_user FOREIGN KEY (user_id) REFERENCES Users (user_id)
    ON DELETE CASCADE
);

-- For looking up a user's clubs
CREATE INDEX idx_clubmembers_user ON ClubMembers (user_id);

-- Invitations: an organizer invites a player to a club. One row per club and
-- player; inviting again after a decline sets it back to pending.
-- sender_id becomes NULL if the sender deletes their account.
-- (MySQL doesn't allow a CHECK on a column with ON DELETE SET NULL, so the
-- app stops people from inviting themselves.)
CREATE TABLE Invitations (
  invite_id     INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  club_id       INT UNSIGNED  NOT NULL,
  sender_id     INT UNSIGNED  NULL,
  recipient_id  INT UNSIGNED  NOT NULL,
  status        ENUM('pending', 'accepted', 'declined') NOT NULL DEFAULT 'pending',
  sent_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  responded_at  DATETIME      NULL,
  CONSTRAINT pk_invitations PRIMARY KEY (invite_id),
  CONSTRAINT uq_invitations_club_recipient UNIQUE (club_id, recipient_id),
  CONSTRAINT fk_invitations_club FOREIGN KEY (club_id) REFERENCES Clubs (club_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_invitations_sender FOREIGN KEY (sender_id) REFERENCES Users (user_id)
    ON DELETE SET NULL,
  CONSTRAINT fk_invitations_recipient FOREIGN KEY (recipient_id) REFERENCES Users (user_id)
    ON DELETE CASCADE,
  CONSTRAINT chk_invitations_responded CHECK ((status = 'pending') = (responded_at IS NULL))
);

-- For looking up a user's invitations
CREATE INDEX idx_invitations_recipient ON Invitations (recipient_id, status);

-- ============================================================================
-- Meetups & Venues (Krishna). Five tables, added after the Invitations table.
-- ============================================================================

-- Venues: places where meetups happen. added_by becomes NULL if that user
-- deletes their account, so other people's events keep their venue.
CREATE TABLE Venues (
  venue_id    INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100)  NOT NULL,
  address     VARCHAR(200)  NOT NULL,
  zip         CHAR(5)       NOT NULL,
  venue_type  ENUM('cafe', 'library', 'club hall', 'other') NOT NULL,
  added_by    INT UNSIGNED  NULL,
  CONSTRAINT pk_venues PRIMARY KEY (venue_id),
  CONSTRAINT fk_venues_zip FOREIGN KEY (zip) REFERENCES ZipCodes (zip)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_venues_added_by FOREIGN KEY (added_by) REFERENCES Users (user_id)
    ON DELETE SET NULL,
  CONSTRAINT chk_venues_name    CHECK (CHAR_LENGTH(TRIM(name)) > 0),
  CONSTRAINT chk_venues_address CHECK (CHAR_LENGTH(TRIM(address)) > 0)
);

-- For "venues near me" lookups by ZIP
CREATE INDEX idx_venues_zip ON Venues (zip);

-- Events: every meetup. event_type says which subtype table holds the rest
-- (Tournaments or CasualMeetups): the EER specialization.
-- venue_id has no cascade, so a venue that still has events cannot be deleted
-- (the route shows a friendly message). host_id and club_id cascade, so
-- deleting a host's account or a club also deletes its meetups and RSVPs.
-- "Starts in the future" can't be a CHECK (NOW() isn't allowed there), so the
-- route checks it.
CREATE TABLE Events (
  event_id    INT UNSIGNED       NOT NULL AUTO_INCREMENT,
  title       VARCHAR(150)       NOT NULL,
  starts_at   DATETIME           NOT NULL,
  capacity    SMALLINT UNSIGNED  NOT NULL,
  venue_id    INT UNSIGNED       NOT NULL,
  host_id     INT UNSIGNED       NOT NULL,
  club_id     INT UNSIGNED       NULL,                 -- NULL = not a club meetup
  event_type  ENUM('tournament', 'casual') NOT NULL,
  CONSTRAINT pk_events PRIMARY KEY (event_id),
  CONSTRAINT fk_events_venue FOREIGN KEY (venue_id) REFERENCES Venues (venue_id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_events_host  FOREIGN KEY (host_id)  REFERENCES Users (user_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_events_club  FOREIGN KEY (club_id)  REFERENCES Clubs (club_id)
    ON DELETE CASCADE,
  CONSTRAINT chk_events_title    CHECK (CHAR_LENGTH(TRIM(title)) > 0),
  CONSTRAINT chk_events_capacity CHECK (capacity BETWEEN 2 AND 500)
);

-- For "upcoming meetups" searches, and a host's meetups
CREATE INDEX idx_events_starts_at ON Events (starts_at);
CREATE INDEX idx_events_host      ON Events (host_id);
CREATE INDEX idx_events_club      ON Events (club_id);

-- Tournaments: subtype of Events. event_id is both the primary key and a
-- foreign key, so each event has at most one Tournaments row.
CREATE TABLE Tournaments (
  event_id      INT UNSIGNED       NOT NULL,
  time_control  VARCHAR(10)        NOT NULL,        -- minutes, or minutes+increment: 15+10
  rounds        TINYINT UNSIGNED   NOT NULL,
  rating_cap    SMALLINT UNSIGNED  NULL,            -- NULL means no cap
  CONSTRAINT pk_tournaments PRIMARY KEY (event_id),
  CONSTRAINT fk_tournaments_event FOREIGN KEY (event_id) REFERENCES Events (event_id)
    ON DELETE CASCADE,
  CONSTRAINT chk_tournaments_time   CHECK (time_control REGEXP '^[0-9]{1,3}([+][0-9]{1,3})?$'),
  CONSTRAINT chk_tournaments_rounds CHECK (rounds BETWEEN 1 AND 12),
  CONSTRAINT chk_tournaments_cap    CHECK (rating_cap IS NULL OR rating_cap BETWEEN 100 AND 3500)
);

-- CasualMeetups: the other subtype of Events.
CREATE TABLE CasualMeetups (
  event_id         INT UNSIGNED  NOT NULL,
  skill_level      ENUM('beginner', 'intermediate', 'advanced', 'all levels') NOT NULL,
  boards_provided  BOOLEAN       NOT NULL DEFAULT FALSE,
  CONSTRAINT pk_casualmeetups PRIMARY KEY (event_id),
  CONSTRAINT fk_casualmeetups_event FOREIGN KEY (event_id) REFERENCES Events (event_id)
    ON DELETE CASCADE
);

-- RSVPs: one row per user per event (composite primary key), so nobody can
-- RSVP twice; changing your answer is an UPDATE.
CREATE TABLE RSVPs (
  event_id      INT UNSIGNED  NOT NULL,
  user_id       INT UNSIGNED  NOT NULL,
  status        ENUM('going', 'maybe', 'not going') NOT NULL,
  responded_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
                              ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT pk_rsvps PRIMARY KEY (event_id, user_id),
  CONSTRAINT fk_rsvps_event FOREIGN KEY (event_id) REFERENCES Events (event_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_rsvps_user  FOREIGN KEY (user_id)  REFERENCES Users (user_id)
    ON DELETE CASCADE
);

-- For "My meetups" (events a user has RSVPed to)
CREATE INDEX idx_rsvps_user ON RSVPs (user_id);
