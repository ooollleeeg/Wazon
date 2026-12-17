import { app, BrowserWindow, dialog, Menu, session } from 'electron';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {
  loadDatabaseLocation,
  saveDatabaseLocation,
  validateExistingDatabase,
} from './database-location.js';
import { getZoomLevelChange } from './keyboard-shortcuts.js';

let mainWindow;
let server;
let database;
let configPath;
let shuttingDown = false;
let readyToQuit = false;

const metadata = app.isPackaged
  ? JSON.parse(await fs.readFile(path.join(app.getAppPath(), 'package.json'), 'utf8'))
  : {};
const isPortable = metadata.vazonPortable === true || metadata.vazonPortable === 'true';
const baseDirectory = isPortable
  ? path.dirname(process.execPath)
  : app.getPath('userData');

if (isPortable) {
  app.setPath('userData', path.join(baseDirectory, 'user-data'));
}

async function selectDatabase() {
  const options = {
    title: 'Виберіть наявну базу даних Vazon',
    properties: ['openFile'],
    filters: [
      { name: 'SQLite', extensions: ['db', 'sqlite', 'sqlite3'] },
      { name: 'Усі файли', extensions: ['*'] },
    ],
  };
  const result = mainWindow
    ? await dialog.showOpenDialog(mainWindow, options)
    : await dialog.showOpenDialog(options);
  if (result.canceled || !result.filePaths[0]) return;

  const selectedPath = result.filePaths[0];
  try {
    await validateExistingDatabase(selectedPath);
    const options = {
      type: 'warning',
      title: 'Змінити базу даних',
      message: 'Застосунок перезапуститься та відкриє вибрану базу.',
      detail: 'Поточна база залишиться на своєму місці; дані не переміщуються і не об’єднуються.',
      buttons: ['Скасувати', 'Змінити базу'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    };
    const confirmation = mainWindow
      ? await dialog.showMessageBox(mainWindow, options)
      : await dialog.showMessageBox(options);
    if (confirmation.response !== 1) return;
    await saveDatabaseLocation(configPath, {
      databasePath: selectedPath,
      relativeToApp: false,
    });
    app.relaunch();
    app.quit();
  } catch (error) {
    const options = {
      type: 'error',
      title: 'Не вдалося вибрати базу',
      message: 'Вибрану базу не підключено.',
      detail: error.message,
    };
    if (mainWindow) await dialog.showMessageBox(mainWindow, options);
    else await dialog.showMessageBox(options);
  }
}

function installMenu(databasePath) {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: 'Редагування',
      submenu: [
        { role: 'undo', label: 'Скасувати' },
        { role: 'redo', label: 'Повторити' },
        { type: 'separator' },
        { role: 'cut', label: 'Вирізати' },
        { role: 'copy', label: 'Копіювати' },
        { role: 'paste', label: 'Вставити' },
        { type: 'separator' },
        { role: 'selectAll', label: 'Виділити все' },
      ],
    },
    {
      label: 'База даних',
      submenu: [
        {
          label: 'Поточне розташування',
          click: () => dialog.showMessageBox(mainWindow, {
            title: 'Розташування бази даних',
            message: databasePath,
            buttons: ['Закрити'],
          }),
        },
        { label: 'Вибрати наявну базу…', click: () => void selectDatabase() },
        { type: 'separator' },
        { role: 'quit', label: 'Вийти' },
      ],
    },
    {
      label: 'Вигляд',
      submenu: [
        { role: 'reload', label: 'Оновити' },
        { role: 'resetZoom', label: 'Фактичний розмір' },
        { role: 'zoomIn', label: 'Збільшити' },
        { role: 'zoomOut', label: 'Зменшити' },
      ],
    },
  ]));
}

function installWindowContextMenu(window) {
  window.webContents.on('context-menu', (_event, params) => {
    const template = [];
    if (params.isEditable) {
      template.push(
        { role: 'undo', label: 'Скасувати', enabled: params.editFlags.canUndo },
        { role: 'redo', label: 'Повторити', enabled: params.editFlags.canRedo },
        { type: 'separator' },
        { role: 'cut', label: 'Вирізати', enabled: params.editFlags.canCut },
      );
    }

    if (params.isEditable || params.selectionText) {
      template.push({
        role: 'copy',
        label: 'Копіювати',
        enabled: params.editFlags.canCopy || Boolean(params.selectionText),
      });
    }
    if (params.isEditable) {
      template.push(
        { role: 'paste', label: 'Вставити', enabled: params.editFlags.canPaste },
        { type: 'separator' },
        { role: 'selectAll', label: 'Виділити все' },
      );
    }

    if (template.length > 0) {
      Menu.buildFromTemplate(template).popup({ window });
    }
  });
}

function installZoomShortcuts(window) {
  window.webContents.on('before-input-event', (event, input) => {
    const change = getZoomLevelChange(input);
    if (change === 0) return;
    event.preventDefault();
    const currentLevel = window.webContents.getZoomLevel();
    const nextLevel = currentLevel + change;
    window.webContents.setZoomLevel(Math.max(-5, Math.min(5, nextLevel)));
  });
}

async function startServer() {
  const { default: application } = await import('../server/app.js');
  const databaseModule = await import('../server/database.js');
  database = databaseModule.db;
  await databaseModule.databaseReady;

  let allowedHost;
  server = http.createServer((request, response) => {
    const origin = request.headers.origin;
    if (
      request.headers.host !== allowedHost ||
      (origin && origin !== `http://${allowedHost}`)
    ) {
      response.writeHead(403);
      response.end('Forbidden');
      return;
    }
    application(request, response);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  allowedHost = `127.0.0.1:${server.address().port}`;
  return `http://${allowedHost}`;
}

async function start() {
  configPath = path.join(baseDirectory, 'database-location.json');
  const location = await loadDatabaseLocation({ baseDirectory, portable: isPortable });
  process.env.VAZON_DB_PATH = location.databasePath;
  process.env.VAZON_DB_EXISTING_ONLY = '1';
  if (!app.isPackaged) {
    process.env.VAZON_STATIC_PATH = path.join(app.getAppPath(), '.desktop-build');
  }

  const url = await startServer();
  installMenu(location.databasePath);
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    title: 'Vazon',
    icon: path.join(app.getAppPath(), 'public', 'vazon.ico'),
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  installWindowContextMenu(mainWindow);
  installZoomShortcuts(mainWindow);
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (new URL(targetUrl).origin !== url) event.preventDefault();
  });
  mainWindow.once('ready-to-show', () => mainWindow.show());
  await mainWindow.loadURL(url);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.whenReady().then(start).catch(async (error) => {
    console.error('Не вдалося запустити Vazon:', error);
    const choice = await dialog.showMessageBox({
      type: 'error',
      title: 'Не вдалося запустити Vazon',
      message: 'Не вдалося відкрити базу даних або запустити застосунок.',
      detail: `${error.message}\n\nПеревірте доступність файлу. Нова порожня база не створюватиметься замість вибраної.`,
      buttons: ['Вийти', 'Вибрати наявну базу'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    });
    if (choice.response === 1 && configPath) await selectDatabase();
    app.quit();
  });
}

app.on('window-all-closed', () => app.quit());
app.on('before-quit', (event) => {
  if (readyToQuit) return;
  event.preventDefault();
  if (shuttingDown) return;
  shuttingDown = true;
  const closeServer = server
    ? new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    : Promise.resolve();
  closeServer.then(() => {
    if (!database?.open) return;
    return new Promise((resolve, reject) =>
      database.close((error) => error ? reject(error) : resolve()),
    );
  }).catch((error) => {
    console.error('Помилка завершення роботи з базою даних:', error);
    dialog.showErrorBox('Помилка завершення роботи', error.message);
  }).finally(() => {
    readyToQuit = true;
    app.quit();
  });
});
