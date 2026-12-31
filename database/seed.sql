-- Travel Planner Application - Sample Seed Data
-- Run after database/schema.sql to populate sample trips for testing FR-02, FR-05, and FR-06.

USE travel_planner_db;

INSERT INTO trips (title, destination, start_date, end_date, budget, notes)
VALUES
    ('Cherry Blossom Escape', 'Tokyo, Japan', '2026-04-05', '2026-04-14', 2400.00, 'Shinjuku hotel, JR Pass, day trip to Hakone.'),
    ('Temple & Food Tour', 'Kyoto, Japan', '2026-04-18', '2026-04-23', 1500.00, 'Fushimi Inari at sunrise, Arashiyama bamboo grove.'),
    ('Monsoon Coast Break', 'Goa, India', '2026-07-10', '2026-07-15', 650.50, 'South Goa beach stay, local seafood spots.'),
    ('Alpine Christmas Markets', 'Munich, Germany', '2026-12-12', '2026-12-19', 1850.00, 'Marienplatz markets, Neuschwanstein Castle day trip.'),
    ('Island Hopping Getaway', 'Bali, Indonesia', '2027-02-08', '2027-02-16', 1700.00, 'Ubud rice terraces, snorkeling in Nusa Penida.');
