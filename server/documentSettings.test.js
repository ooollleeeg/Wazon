import assert from 'node:assert/strict';
import { after, it } from 'node:test';
import express from 'express';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const databaseDirectory = await fs.mkdtemp(
  path.join(os.tmpdir(), 'vazon-document-settings-'),
);
process.env.VAZON_DB_PATH = path.join(databaseDirectory, 'test.sqlite');

const { db } = await import('./database.js');
const { default: router } = await import('./routes.js');
const app = express();
app.use(express.json());
app.use('/api', router);

const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const address = server.address();
const baseUrl = `http://127.0.0.1:${address.port}/api/settings/document-defaults`;

const request = (method = 'GET', body) =>
  fetch(baseUrl, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

after(async () => {
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  await new Promise((resolve, reject) =>
    db.close((error) => (error ? reject(error) : resolve())),
  );
  await fs.rm(databaseDirectory, { recursive: true, force: true });
});

it('loads defaults, saves changes, and returns persisted settings', async () => {
  const initialResponse = await request();
  assert.equal(initialResponse.status, 200);
  assert.deepEqual(await initialResponse.json(), {
    workPerformer: 'УРТЗІ ГУНП',
    licenseDetails:
      'Дозвіл на проведення робіт з ТЗІ для власних потреб, від 16.09.2024 № Д-14/123',
    categorizationValidityYears: 5,
    attestationValidityYears: 5,
    instrumentalControlValidityMonths: 20,
  });

  const updatedSettings = {
    workPerformer: 'Інший виконавець',
    licenseDetails: 'Оновлений дозвіл',
    categorizationValidityYears: 6,
    attestationValidityYears: 7,
    instrumentalControlValidityMonths: 18,
  };
  const saveResponse = await request('PUT', updatedSettings);
  assert.equal(saveResponse.status, 200);
  assert.deepEqual(await saveResponse.json(), updatedSettings);

  const persistedResponse = await request();
  assert.deepEqual(await persistedResponse.json(), updatedSettings);
});

it('rejects invalid durations without changing saved settings', async () => {
  const response = await request('PUT', {
    workPerformer: 'Змінене значення',
    licenseDetails: 'Змінений дозвіл',
    categorizationValidityYears: 0,
    attestationValidityYears: 5,
    instrumentalControlValidityMonths: 20,
  });
  assert.equal(response.status, 400);

  const settingsResponse = await request();
  const settings = await settingsResponse.json();
  assert.equal(settings.workPerformer, 'Інший виконавець');
  assert.equal(settings.categorizationValidityYears, 6);
});
