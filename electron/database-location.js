import fs from 'node:fs/promises';
import path from 'node:path';
import sqlite3 from 'sqlite3';

export async function validateExistingDatabase(databasePath) {
  const stat = await fs.stat(databasePath);
  if (!stat.isFile()) throw new Error('Вибраний шлях не є файлом бази даних.');

  const database = await new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(
      databasePath,
      sqlite3.OPEN_READONLY,
      (error) => (error ? reject(error) : resolve(connection)),
    );
  });
  try {
    const rows = await new Promise((resolve, reject) => {
      database.all('PRAGMA integrity_check', (error, result) =>
        error ? reject(error) : resolve(result),
      );
    });
    if (rows.length !== 1 || rows[0].integrity_check !== 'ok') {
      throw new Error('База даних не пройшла перевірку цілісності SQLite.');
    }
    const table = await new Promise((resolve, reject) => {
      database.get(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'ktzi'",
        (error, row) => (error ? reject(error) : resolve(row)),
      );
    });
    if (!table) throw new Error('Файл не є базою даних Vazon (таблицю ktzi не знайдено).');
  } finally {
    await new Promise((resolve, reject) =>
      database.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

export function resolveConfiguredPath(config, baseDirectory) {
  if (
    !config ||
    typeof config.databasePath !== 'string' ||
    !config.databasePath ||
    typeof config.relativeToApp !== 'boolean'
  ) {
    throw new Error('Файл налаштувань шляху до бази має неправильний формат.');
  }
  if (config.relativeToApp) {
    if (config.databasePath !== path.join('data', 'vazon.db')) {
      throw new Error('Некоректний відносний шлях до бази даних.');
    }
    return path.join(baseDirectory, config.databasePath);
  }
  if (!path.isAbsolute(config.databasePath)) {
    throw new Error('Шлях до бази даних має бути абсолютним.');
  }
  return config.databasePath;
}

export async function saveDatabaseLocation(configPath, config) {
  await fs.mkdir(path.dirname(configPath), { recursive: true });
  const temporaryPath = `${configPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(temporaryPath, JSON.stringify(config, null, 2), {
      encoding: 'utf8',
      flag: 'wx',
    });
    await fs.rename(temporaryPath, configPath);
  } finally {
    await fs.rm(temporaryPath, { force: true });
  }
}

export async function loadDatabaseLocation({ baseDirectory, portable }) {
  const configPath = path.join(baseDirectory, 'database-location.json');
  let config;
  try {
    config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const databasePath = path.join(baseDirectory, 'data', 'vazon.db');
    await fs.mkdir(path.dirname(databasePath), { recursive: true });
    let created = false;
    try {
      const file = await fs.open(databasePath, 'wx');
      await file.close();
      created = true;
    } catch (createError) {
      if (createError.code !== 'EEXIST') throw createError;
    }
    if (!created) await validateExistingDatabase(databasePath);
    config = {
      databasePath: portable ? path.join('data', 'vazon.db') : databasePath,
      relativeToApp: portable,
    };
    await saveDatabaseLocation(configPath, config);
    return { databasePath, configPath, created };
  }

  const databasePath = resolveConfiguredPath(config, baseDirectory);
  await validateExistingDatabase(databasePath);
  return { databasePath, configPath, created: false };
}
