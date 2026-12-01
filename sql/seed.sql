-- ============================================================================
-- Name:       Noah [last name]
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
