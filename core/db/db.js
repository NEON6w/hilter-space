'use strict'
const Database = require('better-sqlite3')
const path = require('path')
const fs = require('fs')

const dataDir = path.join(__dirname, 'data')
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true })
const dbPath = path.join(dataDir, 'hilter.db')

const db = new Database(dbPath)

db.pragma('journal_mode = WAL')
db.pragma('synchronous = NORMAL')
db.pragma('temp_store = MEMORY')
db.pragma('busy_timeout = 5000')
db.pragma('cache_size = -16000')

db.exec(`
CREATE TABLE IF NOT EXISTS kv (
    bot_jid    TEXT NOT NULL DEFAULT '_global',
    key        TEXT NOT NULL,
    value      TEXT NOT NULL,
    updated_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (bot_jid, key)
);
CREATE TABLE IF NOT EXISTS warns (
    bot_jid    TEXT NOT NULL,
    group_id   TEXT NOT NULL,
    user_id    TEXT NOT NULL,
    count      INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (bot_jid, group_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_kv_bot ON kv(bot_jid, key);
CREATE INDEX IF NOT EXISTS idx_warns_bot_group ON warns(bot_jid, group_id);
`)

const stmt = {
    kvGet: db.prepare('SELECT value FROM kv WHERE bot_jid = ? AND key = ?'),
    kvSet: db.prepare(`INSERT INTO kv (bot_jid, key, value, updated_at) VALUES (?, ?, ?, ?)
        ON CONFLICT(bot_jid, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`),
    kvDel: db.prepare('DELETE FROM kv WHERE bot_jid = ? AND key = ?'),
    kvByPrefix: db.prepare('SELECT key, value FROM kv WHERE bot_jid = ? AND substr(key, 1, ?) = ?'),
    kvAll: db.prepare('SELECT key, value FROM kv WHERE bot_jid = ?'),
    kvDelAll: db.prepare('DELETE FROM kv WHERE bot_jid = ?'),

    warnBump: db.prepare(`INSERT INTO warns (bot_jid, group_id, user_id, count, updated_at) VALUES (?, ?, ?, 1, ?)
        ON CONFLICT(bot_jid, group_id, user_id) DO UPDATE SET count = count + 1, updated_at = excluded.updated_at
        RETURNING count`),
    warnGet: db.prepare('SELECT count FROM warns WHERE bot_jid = ? AND group_id = ? AND user_id = ?'),
    warnDel: db.prepare('DELETE FROM warns WHERE bot_jid = ? AND group_id = ? AND user_id = ?'),
    warnDelGroup: db.prepare('DELETE FROM warns WHERE bot_jid = ? AND group_id = ?'),
    warnAll: db.prepare('SELECT group_id, user_id, count FROM warns WHERE bot_jid = ?'),
    warnDelAll: db.prepare('DELETE FROM warns WHERE bot_jid = ?'),
}

async function connectDb() { console.log('[DB] sqlite ready ' + dbPath) }
function checkpoint() { try { db.pragma('wal_checkpoint(TRUNCATE)') } catch {} }
function closeDb() { try { checkpoint(); db.close() } catch {} }

module.exports = { db, stmt, connectDb, checkpoint, closeDb, dbPath }
