import assert from 'node:assert/strict';
import { after, it } from 'node:test';
import express from 'express';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const databaseDirectory = await fs.mkdtemp(
  path.join(os.tmpdir(), 'vazon-database-backup-'),
);
process.env.VAZON_DB_PATH = path.join(databaseDirectory, 'test.sqlite');

const { db } = await import('./database.js');
const { default: router } = await import('./routes.js');
const app = express();
app.use(express.json());
app.use('/api', router);

const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}/api/database/backup`;

const run = (query, params = []) =>
  new Promise((resolve, reject) => {
    db.run(query, params, function (error) {
      if (error) reject(error);
      else resolve(this);
    });
  });

const get = (query, params = []) =>
  new Promise((resolve, reject) => {
    db.get(query, params, (error, row) => {
      if (error) reject(error);
      else resolve(row);
    });
  });

const all = (query, params = []) =>
  new Promise((resolve, reject) => {
    db.all(query, params, (error, rows) => {
      if (error) reject(error);
      else resolve(rows);
    });
  });

const waitForDatabaseInitialization = async () => {
  const requiredTables = [
    'ktzi',
    'class_a_systems',
    'service_premises',
    'krt',
    'iks',
    'radio_monitoring',
    'tzi_check',
    'npu_research',
  ];
  const requiredColumns = {
    ktzi: ['informationCategory', 'objectType'],
    class_a_systems: ['isProcessingSuspended'],
    service_premises: ['isProcessingSuspended'],
    krt: ['isProcessingSuspended'],
    iks: ['isProcessingSuspended'],
  };
  const deadline = Date.now() + 15000;

  while (Date.now() < deadline) {
    const tables = await all(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${requiredTables
        .map(() => '?')
        .join(', ')})`,
      requiredTables,
    );
    if (tables.length === requiredTables.length) {
      const tablesReady = await Promise.all(
        Object.entries(requiredColumns).map(async ([table, columns]) => {
          const tableColumns = await all(`PRAGMA table_info(${table})`);
          return columns.every((name) =>
            tableColumns.some((column) => column.name === name),
          );
        }),
      );
      if (tablesReady.every(Boolean)) return;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('Database initialization did not complete in time.');
};

const readError = async (response) => (await response.json()).error;

after(async () => {
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  await new Promise((resolve, reject) =>
    db.close((error) => (error ? reject(error) : resolve())),
  );
  await fs.rm(databaseDirectory, { recursive: true, force: true });
});

it('creates valid backups, rejects invalid files, and restores with a safety copy', async () => {
  await waitForDatabaseInitialization();
  await run('INSERT INTO ktzi (ktziKey, address) VALUES (?, ?)', [
    'backup-test',
    'Original address',
  ]);

  const backupResponse = await fetch(baseUrl);
  assert.equal(backupResponse.status, 200);
  const backup = Buffer.from(await backupResponse.arrayBuffer());
  assert.equal(backup.subarray(0, 15).toString(), 'SQLite format 3');

  const verifyResponse = await fetch(`${baseUrl}/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: backup,
  });
  assert.equal(verifyResponse.status, 200);
  assert.equal((await verifyResponse.json()).valid, true);

  await run('UPDATE ktzi SET address = ? WHERE ktziKey = ?', [
    'Changed address',
    'backup-test',
  ]);
  const invalidBackup = Buffer.from('not a SQLite database');
  const invalidVerifyResponse = await fetch(`${baseUrl}/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: invalidBackup,
  });
  assert.equal(invalidVerifyResponse.status, 400);
  assert.match(await readError(invalidVerifyResponse), /SQLite/i);

  const invalidRestoreResponse = await fetch(`${baseUrl}/restore`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: invalidBackup,
  });
  assert.equal(invalidRestoreResponse.status, 400);
  assert.equal(
    (await get('SELECT address FROM ktzi WHERE ktziKey = ?', ['backup-test']))
      .address,
    'Changed address',
  );

  const restoreResponse = await fetch(`${baseUrl}/restore`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: backup,
  });
  const restoreResult = await restoreResponse.json();
  assert.equal(restoreResponse.status, 200, restoreResult.error);
  assert.equal(restoreResult.success, true);
  assert.match(restoreResult.safetyBackup, /^vazon-before-restore-/);
  assert.equal(
    (await get('SELECT address FROM ktzi WHERE ktziKey = ?', ['backup-test']))
      .address,
    'Original address',
  );
});
