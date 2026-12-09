const { app, BrowserWindow, dialog, shell } = require('electron');
const { spawn } = require('node:child_process');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const fs = require('node:fs');

const APP_ORIGIN_HOST = '127.0.0.1';
let serverProcess = null;
let mainWindow = null;
let serverPort = null;
let quitting = false;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, APP_ORIGIN_HOST, () => {
      const address = probe.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      probe.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

function waitForHealth(port, timeoutMs = 90000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      if (serverProcess && serverProcess.exitCode !== null) {
        reject(new Error('The local application server exited before becoming ready.'));
        return;
      }
      const request = http.get({
        hostname: APP_ORIGIN_HOST,
        port,
        path: '/api/health',
        timeout: 1800,
      }, (response) => {
        response.resume();
        if (response.statusCode && response.statusCode < 500) {
          resolve();
        } else {
          retry();
        }
      });
      request.on('error', retry);
      request.on('timeout', () => request.destroy(new Error('Health check timed out')));
      function retry() {
        if (Date.now() - startedAt > timeoutMs) {
          reject(new Error('The local server did not become ready within 90 seconds.'));
          return;
        }
        setTimeout(attempt, 700);
      }
    };
    attempt();
  });
}

function startLocalServer(port) {
  const appPath = app.getAppPath();
  const userData = app.getPath('userData');
  const dataDir = path.join(userData, 'data');
  const logsDir = path.join(userData, 'logs');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });

  const env = {
    ...process.env,
    NODE_ENV: 'production',
    ELECTRON_RUN_AS_NODE: '1',
    NEXT_TELEMETRY_DISABLED: '1',
    PULSECRAFT_HOST: APP_ORIGIN_HOST,
    PORT: String(port),
    APP_URL: 'http://' + APP_ORIGIN_HOST + ':' + port,
    PULSECRAFT_DATA_FILE: path.join(dataDir, 'scheduler-state.json'),
    PULSECRAFT_CONFIG_FILE: path.join(dataDir, 'local-config.enc.json'),
    PULSECRAFT_BROWSER_PROFILE_DIR: path.join(userData, 'browser-profile'),
    PULSECRAFT_SCHEDULER_WORKER_ENABLED: process.env.PULSECRAFT_SCHEDULER_WORKER_ENABLED || 'false',
  };

  const output = fs.createWriteStream(path.join(logsDir, 'server.log'), { flags: 'a' });
  serverProcess = spawn(process.execPath, [path.join(appPath, 'dist', 'server.cjs')], {
    cwd: appPath,
    env,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  serverProcess.stdout.pipe(output);
  serverProcess.stderr.pipe(output);
  serverProcess.on('error', (error) => {
    if (!quitting) dialog.showErrorBox('PulseCraft server error', error.message);
  });
  serverProcess.on('exit', (code) => {
    if (!quitting && code !== 0) {
      dialog.showErrorBox(
        'PulseCraft stopped',
        'The local application server stopped unexpectedly. Review the server log in the PulseCraft user-data folder.',
      );
    }
  });
  return waitForHealth(port);
}

function createMainWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 640,
    show: false,
    backgroundColor: '#09090b',
    title: 'PulseCraft',
    webPreferences: {
      preload: path.join(app.getAppPath(), 'desktop', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  const localUrl = 'http://' + APP_ORIGIN_HOST + ':' + port;
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  const expectedOrigin = new URL(localUrl).origin;
  mainWindow.webContents.on('will-navigate', (event, url) => {
    try {
      if (new URL(url).origin !== expectedOrigin) event.preventDefault();
    } catch {
      event.preventDefault();
    }
  });
  mainWindow.once('ready-to-show', () => mainWindow && mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.loadURL(localUrl);
}

app.whenReady().then(async () => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.pulsecraft.desktop');
  }
  try {
    serverPort = await getFreePort();
    await startLocalServer(serverPort);
    createMainWindow(serverPort);
  } catch (error) {
    dialog.showErrorBox(
      'Unable to start PulseCraft',
      error instanceof Error ? error.message : 'The local application could not start.',
    );
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0 && serverPort) {
    createMainWindow(serverPort);
  } else if (mainWindow) {
    mainWindow.show();
  }
});

app.on('before-quit', () => {
  quitting = true;
  if (serverProcess && !serverProcess.killed) serverProcess.kill();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
