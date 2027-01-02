import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

import { createClient } from "@libsql/client";

export const db = createClient({
  url: process.env.libsql://sorteioseguro-db-anyone.aws-us-east-1.turso.io
,
  authToken: process.env.eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTg4MTM3OTAsImlkIjoiMDFhMmQxYTUtYjkwMS03YTg4LWI2YmQtODI4YzMzNjBjZDUwIiwia2lkIjoid3ZFR2pwbnpGTlR5djFTZ241V0MxalAxWjN3VXZfLTZaRXV0LVhtZFB2VSIsInJpZCI6IjQwODU5MjUwLTYzZTctNDgwYi05ZWU0LTg2ODBmYTY2OWZlNiJ9.z6KIrWGQHpBBo6KX5ESKs9cKGfTwvLYP4qKrx9BOOMUYpAL0p6RncVXxu82VZpTbmSdwOOMYTj0ovncI5e5VDg
,
});

export function createDatabase(dbPath: string = config.dbPath): Database.Database {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      passwordHash TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      suggestedValue INTEGER NOT NULL DEFAULT 0 CHECK (suggestedValue >= 0),
      drawDate TEXT NOT NULL,
      revealDate TEXT NOT NULL,
      maxParticipants INTEGER CHECK (maxParticipants IS NULL OR maxParticipants >= 3),
      allowViewOthersWishlist INTEGER NOT NULL DEFAULT 0 CHECK (allowViewOthersWishlist IN (0, 1)),
      inviteToken TEXT NOT NULL UNIQUE,
      isDrawn INTEGER NOT NULL DEFAULT 0 CHECK (isDrawn IN (0, 1)),
      drawnAt TEXT,
      adminId TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (adminId) REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS group_members (
      id TEXT PRIMARY KEY,
      groupId TEXT NOT NULL,
      userId TEXT NOT NULL,
      hasViewedDraw INTEGER NOT NULL DEFAULT 0 CHECK (hasViewedDraw IN (0, 1)),
      viewedAt TEXT,
      wishlist TEXT NOT NULL DEFAULT '',
      joinedAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (groupId, userId),
      FOREIGN KEY (groupId) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS draw_results (
      id TEXT PRIMARY KEY,
      groupId TEXT NOT NULL,
      giverId TEXT NOT NULL,
      receiverId TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (groupId, giverId),
      UNIQUE (groupId, receiverId),
      CHECK (giverId != receiverId),
      FOREIGN KEY (groupId) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (giverId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiverId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS join_requests (
      id TEXT PRIMARY KEY,
      groupId TEXT NOT NULL,
      userId TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
      requestedAt TEXT NOT NULL DEFAULT (datetime('now')),
      respondedAt TEXT,
      UNIQUE (groupId, userId),
      FOREIGN KEY (groupId) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_groups_adminId ON groups(adminId);
    CREATE INDEX IF NOT EXISTS idx_groups_inviteToken ON groups(inviteToken);
    CREATE INDEX IF NOT EXISTS idx_group_members_groupId ON group_members(groupId);
    CREATE INDEX IF NOT EXISTS idx_group_members_userId ON group_members(userId);
    CREATE INDEX IF NOT EXISTS idx_draw_results_group_giver ON draw_results(groupId, giverId);
    CREATE INDEX IF NOT EXISTS idx_join_requests_group_status ON join_requests(groupId, status);
    CREATE INDEX IF NOT EXISTS idx_join_requests_userId ON join_requests(userId);
  `);

  // Idempotent migrations for existing databases created before these columns existed
  const groupColumns = db.prepare('PRAGMA table_info(groups)').all() as Array<{ name: string }>;
  const groupColumnNames = new Set(groupColumns.map((col) => col.name));

  if (!groupColumnNames.has('maxParticipants')) {
    db.exec(
      'ALTER TABLE groups ADD COLUMN maxParticipants INTEGER CHECK (maxParticipants IS NULL OR maxParticipants >= 3)'
    );
  }

  if (!groupColumnNames.has('allowViewOthersWishlist')) {
    db.exec(
      'ALTER TABLE groups ADD COLUMN allowViewOthersWishlist INTEGER NOT NULL DEFAULT 0 CHECK (allowViewOthersWishlist IN (0, 1))'
    );
  }

  return db;
}

export const db = createDatabase();
