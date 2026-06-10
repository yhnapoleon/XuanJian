const { app, BrowserWindow, ipcMain } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');
const os = require('os');

let mainWindow = null;
let splashWindow = null;
let backendProcess = null;

const BACKEND_PORT = 9876;

// ── Debug: check --debug flag ──
const isDebug = process.argv.includes('--debug');

// ── Dev/Packaged detection ──
const isDev = !app.isPackaged;

// ── Log helper ──
const logFile = path.join(os.tmpdir(), 'xuanjian-backend.log');
let backendLog = [];

function addLog(msg) {
  const line = `[${new Date().toLocaleTimeString('zh-CN')}] ${msg}`;
  backendLog.push(line);
  if (isDebug) console.log('[XuanJian]', line);
  try { fs.appendFileSync(logFile, line + '\n'); } catch {}
}

// ── Backend path ──
function getBackendPath() {
  if (isDev) {
    return path.join(__dirname, 'xuanjian-backend.exe');
  }
  return path.join(process.resourcesPath, 'xuanjian-backend.exe');
}

function getBackendLaunchConfig() {
  if (isDev) {
    const backendDir = path.join(__dirname, '..', '..', 'backend');
    const launcherPath = path.join(backendDir, 'launcher.py');
    const pythonCandidates = [
      process.env.XUANJIAN_PYTHON,
      path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'python', 'pythonw.exe'),
      path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'python', 'python.exe'),
    ].filter(Boolean);

    const pythonPath = pythonCandidates.find((candidate) => fs.existsSync(candidate));
    if (pythonPath && fs.existsSync(launcherPath)) {
      return {
        command: pythonPath,
        args: ['-u', 'launcher.py'],
        cwd: backendDir,
        label: `${pythonPath} -u ${launcherPath}`,
      };
    }

    return {
      command: '',
      args: [],
      cwd: backendDir,
      label: `Missing Python runtime or backend launcher: ${launcherPath}`,
    };
  }

  const exePath = getBackendPath();
  return {
    command: exePath,
    args: [],
    cwd: path.dirname(exePath),
    label: exePath,
  };
}

// ── Splash screen ──
function getSplashHTML(statusText) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{display:flex;align-items:center;justify-content:center;height:100vh;
    background:radial-gradient(ellipse at center,#0f0f2e 0%,#0a0a14 100%);
    font-family:"Microsoft YaHei",sans-serif;color:#d4b96a}
  .c{text-align:center}
  .title{font-size:32px;font-family:"Noto Serif SC",serif;margin-bottom:6px;letter-spacing:4px}
  .st{font-size:13px;color:#8a7a5a;margin-bottom:8px;min-height:20px}
  .err{font-size:12px;color:#e05a5a;margin-top:8px;white-space:pre-wrap;max-width:320px}
  .dots{display:inline-flex;gap:6px}
  .dot{width:8px;height:8px;border-radius:50%;background:#d4b96a;animation:pulse 1.4s infinite ease-in-out}
  .dot:nth-child(2){animation-delay:.2s}.dot:nth-child(3){animation-delay:.4s}
  @keyframes pulse{0%,80%,100%{opacity:.2;transform:scale(.8)}40%{opacity:1;transform:scale(1)}}
</style></head><body><div class="c">
  <div class="title">玄 鉴</div>
  <div class="st">${statusText}</div>
  <div class="dots"><div class="dot"></div><div class="dot"></div><div class="dot"></div></div>
</div></body></html>`;
}

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 360, height: 260,
    frame: false, transparent: true,
    alwaysOnTop: true, resizable: false,
    backgroundColor: '#00000000',
  });
  splashWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(getSplashHTML('正在启动占卜引擎...')));
}

function updateSplash(text) {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(getSplashHTML(text)));
  }
}

function showSplashError(text) {
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{display:flex;align-items:center;justify-content:center;height:100vh;
    background:radial-gradient(ellipse at center,#0f0f2e 0%,#0a0a14 100%);
    font-family:"Microsoft YaHei",sans-serif;color:#d4b96a}
  .c{text-align:center}
  .title{font-size:28px;font-family:"Noto Serif SC",serif;margin-bottom:10px}
  .err{font-size:12px;color:#e05a5a;white-space:pre-wrap;max-width:300px;line-height:1.6}
  .hint{font-size:11px;color:#8a7a5a;margin-top:12px}
</style></head><body><div class="c">
  <div class="title">启动失败</div>
  <div class="err">${text.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</div>
  <div class="hint">请关闭窗口重试，或检查端口 ${BACKEND_PORT} 是否被占用</div>
</div></body></html>`;
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  }
}

// ── Backend lifecycle ──
function startBackend() {
  const launch = getBackendLaunchConfig();
  addLog(`Starting backend: ${launch.label}`);
  if (!fs.existsSync(launch.command)) {
    addLog(`ERROR: Backend command not found at ${launch.command}`);
    return false;
  }

  backendProcess = spawn(launch.command, launch.args, {
    cwd: launch.cwd,
    stdio: 'pipe',
    windowsHide: true,
  });

  backendProcess.stdout.on('data', (d) => {
    const text = d.toString().trim();
    if (text) { addLog(text); }
  });

  backendProcess.stderr.on('data', (d) => {
    const text = d.toString().trim();
    if (text) { addLog('[stderr] ' + text); }
  });

  backendProcess.on('error', (err) => {
    addLog(`Backend spawn ERROR: ${err.message}`);
  });

  backendProcess.on('close', (code) => {
    addLog(`Backend exited with code ${code}`);
    backendProcess = null;
  });

  return true;
}

function waitForBackend(retries = 30) {
  return new Promise((resolve) => {
    let attempts = 0;
    const check = () => {
      attempts++;
      const req = http.get(`http://127.0.0.1:${BACKEND_PORT}/api/health`, (res) => {
        if (res.statusCode === 200) {
          addLog(`Backend healthy (attempt ${attempts})`);
          updateSplash('占卜引擎就绪');
          resolve(true);
        } else {
          retry();
        }
      });
      req.on('error', () => retry());
      req.setTimeout(1000, () => { req.destroy(); retry(); });
    };

    const retry = () => {
      if (retries-- > 0) {
        updateSplash(`正在启动占卜引擎... (${attempts}/30)`);
        setTimeout(check, 500);
      } else {
        addLog('Backend startup TIMEOUT');
        resolve(false);
      }
    };

    check();
  });
}

function checkBackendOnce(timeoutMs = 1000) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${BACKEND_PORT}/api/health`, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(timeoutMs, () => { req.destroy(); resolve(false); });
  });
}

function startBackendWithWait() {
  if (!startBackend()) {
    showSplashError('后端程序文件缺失\ntry restarting');
    return Promise.resolve(false);
  }
  return waitForBackend();
}

// ── Window creation ──
async function createWindow(backendReady) {
  const apiBase = (isDev || !backendReady) ? '' : `http://127.0.0.1:${BACKEND_PORT}/api`;

  mainWindow = new BrowserWindow({
    width: 430, height: 820,
    minWidth: 360, minHeight: 600,
    title: 'Xuan Jian',
    backgroundColor: '#0a0a14',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      additionalArguments: [
        `--xuanjian-api-base=${apiBase}`,
        `--xuanjian-debug=${isDebug ? '1' : '0'}`,
      ],
    },
  });

  // Debug: open DevTools
  if (isDebug) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  if (isDev) {
    await mainWindow.loadURL('http://localhost:5173');
  } else {
    await mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    if (splashWindow) { splashWindow.close(); splashWindow = null; }
    mainWindow.show();
    if (!backendReady && !isDev) {
      // Backend failed to start during splash - show error in window
      addLog('Backend not ready, window opened without API');
    }
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

// ── IPC: relay backend logs to renderer ──
ipcMain.handle('xuanjian:getLogs', () => backendLog.slice(-100));
ipcMain.handle('xuanjian:getDebug', () => isDebug);
ipcMain.handle('xuanjian:checkBackend', () => {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${BACKEND_PORT}/api/health`, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(2000, () => { req.destroy(); resolve(false); });
  });
});

// ── App lifecycle ──
app.whenReady().then(async () => {
  addLog(`App starting (dev=${isDev}, debug=${isDebug})`);

  createSplash();

  let backendReady = await checkBackendOnce();
  if (!backendReady) {
    backendReady = await startBackendWithWait();
    if (!backendReady) {
      showSplashError('后端启动超时\n请检查是否是首次安装需要更多时间\n或端口 9876 被占用');
      updateSplash('启动超时，尝试继续...');
    }
  } else {
    addLog('Backend already healthy, reusing existing process');
  }

  await createWindow(backendReady);
});

app.on('window-all-closed', () => {
  if (backendProcess) { backendProcess.kill(); backendProcess = null; }
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (backendProcess) { backendProcess.kill(); backendProcess = null; }
  if (splashWindow) splashWindow.close();
});
