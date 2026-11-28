const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const session = require('express-session');

function openAccounts(filename) {
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      nickname TEXT COLLATE BINARY NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1
    ) STRICT;
    CREATE TABLE IF NOT EXISTS email_codes (
      id TEXT PRIMARY KEY,
      purpose TEXT NOT NULL,
      email TEXT NOT NULL,
      owner TEXT NOT NULL,
      nickname TEXT,
      password_hash TEXT,
      digest TEXT NOT NULL,
      expires INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expected_revision INTEGER
    ) STRICT;
    CREATE INDEX IF NOT EXISTS email_codes_expiry ON email_codes(expires);
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      expires INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
    CREATE TABLE IF NOT EXISTS auth_limits (
      key TEXT PRIMARY KEY,
      hits INTEGER NOT NULL,
      expires INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS limits_expiry ON auth_limits(expires);
    CREATE TABLE IF NOT EXISTS homework (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL REFERENCES accounts(id),
      lesson_id TEXT NOT NULL,
      answer TEXT NOT NULL,
      submitted_at INTEGER NOT NULL,
      review_note TEXT NOT NULL DEFAULT '',
      reviewed_at INTEGER,
      reviewed_by TEXT REFERENCES accounts(id),
      email_state TEXT NOT NULL DEFAULT 'pending'
        CHECK (email_state IN ('pending', 'sending', 'sent', 'failed')),
      UNIQUE (account_id, lesson_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS homework_files (
      id TEXT PRIMARY KEY,
      homework_id TEXT NOT NULL REFERENCES homework(id),
      kind TEXT NOT NULL CHECK (kind IN ('submission', 'review')),
      name TEXT NOT NULL,
      media_type TEXT NOT NULL,
      content BLOB NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS homework_files_by_work ON homework_files(homework_id, kind);
    CREATE TABLE IF NOT EXISTS homework_checks (
      homework_id TEXT PRIMARY KEY REFERENCES homework(id),
      phase TEXT NOT NULL DEFAULT 'review' CHECK (phase IN ('review', 'deliver', 'finished', 'manual')),
      attempts INTEGER NOT NULL DEFAULT 0,
      run_after INTEGER NOT NULL DEFAULT 0,
      lease_id TEXT,
      lease_until INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE INDEX IF NOT EXISTS homework_checks_due ON homework_checks(phase, run_after);
  `);
  return db;
}

function transaction(db, operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

class SqliteSessions extends session.Store {
  constructor(db) {
    super();
    this.db = db;
  }
  get(id, callback) {
    try {
      const row = this.db.prepare('SELECT data FROM sessions WHERE id = ? AND expires > ?').get(id, Date.now());
      callback(null, row ? JSON.parse(row.data) : null);
    } catch (error) { callback(error); }
  }
  set(id, value, callback) {
    try {
      const expires = new Date(value.cookie.expires).getTime();
      this.db.prepare('INSERT OR REPLACE INTO sessions VALUES (?, ?, ?)').run(id, JSON.stringify(value), expires);
      callback?.();
    } catch (error) { callback?.(error); }
  }
  destroy(id, callback) {
    try {
      this.db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
      callback?.();
    } catch (error) { callback?.(error); }
  }
}

module.exports = { openAccounts, transaction, SqliteSessions };
