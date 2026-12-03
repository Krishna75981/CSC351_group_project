-- ============================================================================
-- Name:       Jackson Le, Krishna Santhosh, Noah Xu
-- Course:     CSC351 Database Management
-- Date:       2026-12-01
-- Assignment: Semester project
-- Purpose:    Sample data. Every sample user's password is chess1234.
-- ============================================================================

USE chess_club_finder;

-- ---- Users -----------------------------------------------------------------
INSERT INTO Users (user_id, first_name, last_name, email, password_hash, zip, created_at) VALUES
  (1,  'Noah',    'Demo',      'noah@example.com',    '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19131', '2026-09-02 10:00:00'),
  (2,  'Jackson', 'Demo',      'jackson@example.com', '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19104', '2026-09-03 11:30:00'),
  (3,  'Krishna', 'Demo',      'krishna@example.com', '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19096', '2026-09-05 09:15:00'),
  (4,  'Ana',     'Ruiz',      'ana@example.com',     '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19147', '2026-09-10 18:20:00'),
  (5,  'Sam',     'Lee',       'sam@example.com',     '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19103', '2026-09-12 14:05:00'),
  (6,  'Priya',   'Shah',      'priya@example.com',   '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19003', '2026-09-15 20:45:00'),
  (7,  'Marco',   'Bianchi',   'marco@example.com',   '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19010', '2026-09-20 16:00:00'),
  (8,  'Grace',   'Kim',       'grace@example.com',   '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19121', '2026-09-22 12:10:00'),
  (9,  'Tom',     'Walsh',     'tom@example.com',     '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '08002', '2026-10-01 08:30:00'),
  (10, 'Aisha',   'Okafor',    'aisha@example.com',   '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '08033', '2026-10-04 19:00:00'),
  (11, 'Dmitri',  'Volkov',    'dmitri@example.com',  '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19087', '2026-10-08 13:25:00'),
  (12, 'Lucia',   'Fernandez', 'lucia@example.com',   '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19143', '2026-10-11 10:40:00'),
  (13, 'Ben',     'Carter',    'ben@example.com',     '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19801', '2026-10-15 17:50:00'),
  (14, 'Mei',     'Chen',      'mei@example.com',     '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19128', '2026-10-20 09:05:00'),
  (15, 'Owen',    'O''Brien',  'owen@example.com',    '$2a$10$80eHQavkKDqowocpACQPu./2y6lfG3hkVfA7abINsRgQh6VeRx.FO', '19146', '2026-10-27 15:15:00');

-- ---- Linked chess accounts ---------------------------------------------------
INSERT INTO ChessAccounts (user_id, platform, handle, rating) VALUES
  (1,  'chess.com', 'noah_plays',      1450),
  (1,  'Lichess',   'NoahKnight',      1580),
  (2,  'Lichess',   'jackson_dev',     1720),
  (3,  'chess.com', 'krishna_gambit',  1610),
  (3,  'USCF',      '30551234',        1525),
  (4,  'USCF',      '12874455',        1840),
  (4,  'chess.com', 'ana_ruiz',        1910),
  (6,  'chess.com', 'priya_s',         1350),
  (7,  'FIDE',      '2810345',         2010),
  (7,  'USCF',      '13450981',        2055),
  (8,  'Lichess',   'grace_endgames',  2105),
  (9,  'chess.com', 'twalsh',          1205),
  (10, 'Lichess',   'aisha_o',         1480),
  (10, 'USCF',      '30987766',        NULL),
  (11, 'FIDE',      '24187221',        2250),
  (11, 'chess.com', 'volkov_d',        2310),
  (12, 'chess.com', 'lucia_fer',       980),
  (13, 'USCF',      '16620031',        1690),
  (14, 'Lichess',   'mei_chen',        1875),
  (15, 'chess.com', 'owen_ob',         1120);

-- ---- Clubs and members -------------------------------------------------------
INSERT INTO Clubs (club_id, name, description, zip, created_by, created_at) VALUES
  (1, 'Hawk Hill Chess Club', 'Weekly blitz nights on campus every Thursday and a monthly rapid tournament. All levels welcome.', '19131', 1, '2026-09-08 12:00:00'),
  (2, 'University City Knights', 'Casual games and opening study near Penn and Drexel. Boards provided.', '19104', 2, '2026-09-14 12:00:00'),
  (3, 'Main Line Endgame Society', 'Study group focused on endgames. Meets Saturday mornings in Bryn Mawr.', '19010', 7, '2026-09-25 12:00:00'),
  (4, 'South Jersey Rooks', 'Competitive club with USCF-rated events and team league play.', '08002', 9, '2026-10-02 12:00:00');

INSERT INTO ClubMembers (club_id, user_id, role, joined_at) VALUES
  (1, 1,  'organizer', '2026-09-08 12:00:00'),
  (1, 3,  'organizer', '2026-09-09 12:00:00'),
  (1, 5,  'member',    '2026-09-13 12:00:00'),
  (1, 14, 'member',    '2026-10-21 12:00:00'),
  (2, 2,  'organizer', '2026-09-14 12:00:00'),
  (2, 1,  'member',    '2026-09-16 12:00:00'),
  (2, 4,  'member',    '2026-09-18 12:00:00'),
  (2, 8,  'member',    '2026-09-23 12:00:00'),
  (3, 7,  'organizer', '2026-09-25 12:00:00'),
  (3, 6,  'member',    '2026-09-26 12:00:00'),
  (3, 11, 'member',    '2026-10-09 12:00:00'),
  (4, 9,  'organizer', '2026-10-02 12:00:00'),
  (4, 10, 'member',    '2026-10-05 12:00:00');

-- ---- Club invitations ----------------------------------------------------------
-- Jackson (2) has two pending invites; Noah (1) accepted his and is now a
-- member of club 2; Sam (5) declined one.
INSERT INTO Invitations (club_id, sender_id, recipient_id, status, sent_at, responded_at) VALUES
  (1, 1, 2,  'pending',  '2026-11-20 18:00:00', NULL),
  (3, 7, 2,  'pending',  '2026-11-27 10:30:00', NULL),
  (2, 2, 1,  'accepted', '2026-09-15 09:00:00', '2026-09-16 12:00:00'),
  (3, 7, 5,  'declined', '2026-10-12 14:00:00', '2026-10-13 08:45:00'),
  (1, 3, 12, 'pending',  '2026-11-25 16:20:00', NULL);

-- ---- Venues ---------------------------------------------------------------------
INSERT INTO Venues (venue_id, name, address, zip, venue_type, added_by) VALUES
  (1, 'Corner Pawn Cafe',                  '1830 Walnut Street',   '19103', 'cafe',      4),
  (2, 'Westside Library Community Room',   '4200 Parkside Avenue', '19131', 'library',   1),
  (3, 'University City Club Hall',         '3401 Market Street',   '19104', 'club hall', 2),
  (4, 'Bryn Mawr Community Center',        '825 Lancaster Avenue', '19010', 'other',     7),
  (5, 'Cherry Hill Library Meeting Room',  '1100 Kings Highway',   '08002', 'library',   9),
  (6, 'Wilmington Board Game Cafe',        '300 Market Street',    '19801', 'cafe',      13);

-- ---- Events ---------------------------------------------------------------------
-- Dates are relative to when the seed is loaded, so there are always upcoming
-- meetups to see. Event 8 is in the past, to show that search hides it.
-- Event 5 is small and ends up full, to show the capacity check.
INSERT INTO Events (event_id, title, starts_at, capacity, venue_id, host_id, club_id, event_type) VALUES
  (1, 'Hawk Hill Monthly Rapid',       TIMESTAMP(CURDATE() + INTERVAL 6 DAY,  '10:00:00'), 16, 2, 1,  1,    'tournament'),
  (2, 'Thursday Blitz Night',          TIMESTAMP(CURDATE() + INTERVAL 2 DAY,  '18:30:00'), 20, 2, 3,  1,    'casual'),
  (3, 'Beginner Basics and Open Play', TIMESTAMP(CURDATE() + INTERVAL 4 DAY,  '17:00:00'), 12, 3, 2,  2,    'casual'),
  (4, 'South Jersey Open',             TIMESTAMP(CURDATE() + INTERVAL 12 DAY, '09:30:00'), 32, 5, 9,  4,    'tournament'),
  (5, 'Coffee and Chess',              TIMESTAMP(CURDATE() + INTERVAL 3 DAY,  '19:00:00'),  6, 1, 4,  NULL, 'casual'),
  (6, 'Wayne Rapid Showdown',          TIMESTAMP(CURDATE() + INTERVAL 9 DAY,  '13:00:00'),  8, 4, 11, NULL, 'tournament'),
  (7, 'Saturday Endgame Study',        TIMESTAMP(CURDATE() + INTERVAL 5 DAY,  '09:00:00'), 10, 4, 7,  3,    'casual'),
  (8, 'November Blitz Night',           TIMESTAMP(CURDATE() - INTERVAL 10 DAY, '18:30:00'), 12, 2, 1,  1,    'casual');

-- Subtype rows: one per event, same event_id as the Events row.
INSERT INTO Tournaments (event_id, time_control, rounds, rating_cap) VALUES
  (1, '15+10', 5, NULL),
  (4, '30+0',  5, 1800),
  (6, '10+5',  3, 2300);

INSERT INTO CasualMeetups (event_id, skill_level, boards_provided) VALUES
  (2, 'all levels',   TRUE),
  (3, 'beginner',     TRUE),
  (5, 'intermediate', FALSE),
  (7, 'advanced',     FALSE),
  (8, 'all levels',   TRUE);

-- ---- RSVPs ----------------------------------------------------------------------
INSERT INTO RSVPs (event_id, user_id, status, responded_at) VALUES
  -- 1: Hawk Hill Monthly Rapid (16 spots, 5 going)
  (1, 1,  'going',     NOW() - INTERVAL 5 DAY),
  (1, 2,  'going',     NOW() - INTERVAL 4 DAY),
  (1, 3,  'going',     NOW() - INTERVAL 4 DAY),
  (1, 5,  'going',     NOW() - INTERVAL 3 DAY),
  (1, 14, 'going',     NOW() - INTERVAL 2 DAY),
  (1, 4,  'maybe',     NOW() - INTERVAL 2 DAY),
  -- 2: Thursday Blitz Night (20 spots, 4 going)
  (2, 1,  'going',     NOW() - INTERVAL 3 DAY),
  (2, 3,  'going',     NOW() - INTERVAL 3 DAY),
  (2, 5,  'going',     NOW() - INTERVAL 2 DAY),
  (2, 14, 'going',     NOW() - INTERVAL 1 DAY),
  -- 3: Beginner Basics (12 spots, 4 going)
  (3, 1,  'going',     NOW() - INTERVAL 3 DAY),
  (3, 2,  'going',     NOW() - INTERVAL 3 DAY),
  (3, 4,  'going',     NOW() - INTERVAL 2 DAY),
  (3, 8,  'going',     NOW() - INTERVAL 1 DAY),
  (3, 5,  'maybe',     NOW() - INTERVAL 1 DAY),
  (3, 6,  'not going', NOW() - INTERVAL 1 DAY),
  -- 4: South Jersey Open (32 spots, 3 going)
  (4, 9,  'going',     NOW() - INTERVAL 6 DAY),
  (4, 10, 'going',     NOW() - INTERVAL 5 DAY),
  (4, 13, 'going',     NOW() - INTERVAL 2 DAY),
  (4, 7,  'maybe',     NOW() - INTERVAL 1 DAY),
  -- 5: Coffee and Chess (6 spots, 6 going: full)
  (5, 1,  'going',     NOW() - INTERVAL 4 DAY),
  (5, 2,  'going',     NOW() - INTERVAL 4 DAY),
  (5, 3,  'going',     NOW() - INTERVAL 3 DAY),
  (5, 5,  'going',     NOW() - INTERVAL 3 DAY),
  (5, 8,  'going',     NOW() - INTERVAL 2 DAY),
  (5, 12, 'going',     NOW() - INTERVAL 1 DAY),
  (5, 14, 'maybe',     NOW() - INTERVAL 1 DAY),
  (5, 15, 'not going', NOW() - INTERVAL 1 DAY),
  -- 6: Wayne Rapid Showdown (8 spots, 3 going)
  (6, 11, 'going',     NOW() - INTERVAL 3 DAY),
  (6, 7,  'going',     NOW() - INTERVAL 2 DAY),
  (6, 8,  'going',     NOW() - INTERVAL 1 DAY),
  -- 7: Saturday Endgame Study (10 spots, 3 going)
  (7, 7,  'going',     NOW() - INTERVAL 4 DAY),
  (7, 6,  'going',     NOW() - INTERVAL 3 DAY),
  (7, 11, 'going',     NOW() - INTERVAL 2 DAY),
  (7, 3,  'maybe',     NOW() - INTERVAL 1 DAY),
  -- 8: November Blitz Night (past)
  (8, 1,  'going',     NOW() - INTERVAL 14 DAY),
  (8, 3,  'going',     NOW() - INTERVAL 13 DAY),
  (8, 5,  'going',     NOW() - INTERVAL 12 DAY),
  (8, 14, 'going',     NOW() - INTERVAL 11 DAY);
