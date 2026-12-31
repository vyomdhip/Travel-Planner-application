-- Travel Planner Application - Database Schema
-- Target: MySQL 8.0+

CREATE DATABASE IF NOT EXISTS travel_planner_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE travel_planner_db;

CREATE TABLE IF NOT EXISTS trips (
    id          BIGINT         NOT NULL AUTO_INCREMENT,
    title       VARCHAR(120)   NOT NULL,
    destination VARCHAR(120)   NOT NULL,
    start_date  DATE           NOT NULL,
    end_date    DATE           NOT NULL,
    budget      DECIMAL(12, 2) NULL,
    notes       TEXT           NULL,
    created_at  TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    CONSTRAINT chk_trips_dates CHECK (end_date >= start_date),
    CONSTRAINT chk_trips_budget CHECK (budget IS NULL OR budget >= 0),
    INDEX idx_trips_destination (destination),
    INDEX idx_trips_start_date (start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
