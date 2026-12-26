import assert from "node:assert/strict";
import { test } from "node:test";
import Database from "better-sqlite3";
import { LATEST_HISTORY_SQL } from "../src/lib/history-query.ts";

test("continue watching lists each title once using the latest viewing, isolated per visitor", () => {
  const db = new Database(":memory:");
  try {
    db.exec(`
      CREATE TABLE media(key TEXT PRIMARY KEY,title TEXT,cover TEXT,slug TEXT,provider TEXT,hidden INTEGER);
      CREATE TABLE watch_history(id INTEGER PRIMARY KEY,visitor_id TEXT,media_key TEXT,episode INTEGER,updated_at INTEGER);
      INSERT INTO media VALUES ('a','A','','a','pinedrama',0),('b','B','','b','pinedrama',0),('c','C','','c','pinedrama',1);
      INSERT INTO watch_history VALUES
        (1,'one','a',1,100), (2,'one','a',8,200), (3,'one','a',3,300),
        (4,'one','b',1,300), (5,'two','a',20,500), (6,'one','c',9,600);
    `);
    const rows = db.prepare(LATEST_HISTORY_SQL).all("one", 12);
    assert.deepEqual(rows.map(r => [r.media_key, r.episode]), [["b", 1], ["a", 3]]);
    assert.equal(db.prepare(LATEST_HISTORY_SQL).all("one", 1).length, 1);
    assert.deepEqual(db.prepare(LATEST_HISTORY_SQL).all("two", 12).map(r => r.episode), [20]);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM watch_history").get().n, 6);
  } finally { db.close(); }
});
