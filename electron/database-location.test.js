import assert from 'node:assert/strict';
import { after, it } from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sqlite3 from 'sqlite3';
import {
  loadDatabaseLocation,
  saveDatabaseLocation,
  validateExistingDatabase,
} from './database-location.js';

const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'vazon-location-'));

after(async () => {
  await fs.rm(temporaryDirectory, { recursive: true, force: true });
});

async function createDatabase(databasePath, schema) {
  const db = new sqlite3.Database(databasePath);
  await new Promise((resolve, reject) =>
    db.run(schema, (error) => error ? reject(error) : resolve()),
  );
  await new Promise((resolve, reject) =>
    db.close((error) => error ? reject(error) : resolve()),
  );
}

it('creates the initial default and rejects a missing configured database', async () => {
  const baseDirectory = path.join(temporaryDirectory, 'installed');
  const initial = await loadDatabaseLocation({ baseDirectory, portable: false });
  assert.equal(initial.databasePath, path.join(baseDirectory, 'data', 'vazon.db'));
  assert.equal(initial.created, true);

  await fs.unlink(initial.databasePath);
  await assert.rejects(
    loadDatabaseLocation({ baseDirectory, portable: false }),
    { code: 'ENOENT' },
  );
  await assert.rejects(fs.stat(initial.databasePath), { code: 'ENOENT' });
});

it('uses a portable relative default after the folder moves', async () => {
  const original = path.join(temporaryDirectory, 'portable-old');
  const moved = path.join(temporaryDirectory, 'portable-new');
  const initial = await loadDatabaseLocation({ baseDirectory: original, portable: true });
  await createDatabase(initial.databasePath, 'CREATE TABLE ktzi (id INTEGER)');
  await fs.rename(original, moved);
  const location = await loadDatabaseLocation({ baseDirectory: moved, portable: true });
  assert.equal(location.databasePath, path.join(moved, 'data', 'vazon.db'));
  assert.equal(location.created, false);
});

it('opens an explicitly selected database and rejects incompatible files', async () => {
  const baseDirectory = path.join(temporaryDirectory, 'selected');
  const databasePath = path.join(temporaryDirectory, 'selected.sqlite');
  const incompatiblePath = path.join(temporaryDirectory, 'other.sqlite');
  await createDatabase(databasePath, 'CREATE TABLE ktzi (id INTEGER)');
  await createDatabase(incompatiblePath, 'CREATE TABLE other (id INTEGER)');
  await assert.rejects(validateExistingDatabase(incompatiblePath), /ktzi/);
  const configPath = path.join(baseDirectory, 'database-location.json');
  await saveDatabaseLocation(configPath, {
    databasePath,
    relativeToApp: false,
  });
  const location = await loadDatabaseLocation({ baseDirectory, portable: false });
  assert.equal(location.databasePath, databasePath);
});
