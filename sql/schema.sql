-- ============================================================================
-- Name:       Noah [last name]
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
