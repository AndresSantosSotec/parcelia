const { app, BrowserWindow, Menu, shell, dialog, session, ipcMain } = require('electron');
const path = require('path');
const { execFile } = require('child_process');
const https = require('https');

const TARGET_URL = 'https://kottaninmobiliaria.stockgenius-sotecpro.com/';
const ALLOWED_ORIGIN = 'https://kottaninmobiliaria.stockgenius-sotecpro.com';
const PARTITION = 'persist:parcelia';
const IS_DEV = process.argv.includes('--dev');

let mainWindow = null;
let splashWindow = null;

// Evitar múltiples instancias abiertas de la aplicación
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// Obtener ubicación nativa de Windows (System.Device.Location) con fallback por IP
function getWindowsNativeLocation() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(null);
    const psScript = `
      Add-Type -AssemblyName System.Device;
      $watcher = New-Object System.Device.Location.GeoCoordinateWatcher([System.Device.Location.GeoPositionAccuracy]::Default);
      $watcher.Start();
      $i = 0;
      while ($watcher.Status -ne 'Ready' -and $watcher.Permission -ne 'Denied' -and $i -lt 30) {
        Start-Sleep -Milliseconds 150;
        $i++;
      }
      $coord = $watcher.Position.Location;
      $watcher.Stop();
      if ($coord -and -not $coord.IsUnknown) {
        Write-Output "$($coord.Latitude),$($coord.Longitude),$($coord.HorizontalAccuracy)";
      }
    `;
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], { timeout: 6000 }, (err, stdout) => {
      if (err || !stdout) return resolve(null);
      const parts = stdout.trim().split(',');
      if (parts.length >= 2) {
        const lat = parseFloat(parts[0]);
        const lng = parseFloat(parts[1]);
        const acc = parseFloat(parts[2]) || 100;
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
          return resolve({ latitude: lat, longitude: lng, accuracy: acc, source: 'windows' });
        }
      }
      resolve(null);
    });
  });
}

function getIpFallbackLocation() {
  return new Promise((resolve) => {
    const req = https.get('https://ipwho.is/', { timeout: 5000 }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json && json.success !== false && typeof json.latitude === 'number' && typeof json.longitude === 'number') {
            return resolve({
              latitude: json.latitude,
              longitude: json.longitude,
              accuracy: 1500,
              source: 'ip',
            });
          }
        } catch {}
        resolve(null);
      });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
  });
}

ipcMain.handle('parcelia:get-location', async () => {
  const nativeLoc = await getWindowsNativeLocation();
  if (nativeLoc) return nativeLoc;
  return await getIpFallbackLocation();
});

function setupPermissions() {
  const ses = session.fromPartition(PARTITION);
  const allowedPermissions = new Set([
    'geolocation',
    'notifications',
    'media',
    'clipboard-read',
    'clipboard-sanitized-write',
  ]);

  ses.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    if (requestingOrigin && requestingOrigin.startsWith(ALLOWED_ORIGIN) && allowedPermissions.has(permission)) {
      return true;
    }
    return false;
  });

  ses.setPermissionRequestHandler((webContents, permission, callback) => {
    const url = webContents.getURL() || '';
    if (url.startsWith(ALLOWED_ORIGIN) && allowedPermissions.has(permission)) {
      return callback(true);
    }
    callback(false);
  });
}

function injectGeolocationFallback(win) {
  const script = `
    (function () {
      if (!navigator.geolocation || navigator.geolocation.__parceliaPatched) return;
      const originalGetCurrent = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
      navigator.geolocation.__parceliaPatched = true;

      navigator.geolocation.getCurrentPosition = function (successCallback, errorCallback, options) {
        originalGetCurrent(
          successCallback,
          async function (nativeError) {
            try {
              if (window.parceliaDesktop && typeof window.parceliaDesktop.getLocation === 'function') {
                const loc = await window.parceliaDesktop.getLocation();
                if (loc && typeof loc.latitude === 'number' && typeof loc.longitude === 'number') {
                  successCallback({
                    coords: {
                      latitude: loc.latitude,
                      longitude: loc.longitude,
                      accuracy: loc.accuracy || 100,
                      altitude: null,
                      altitudeAccuracy: null,
                      heading: null,
                      speed: null,
                    },
                    timestamp: Date.now(),
                  });
                  return;
                }
              }
            } catch (_) {}
            if (typeof errorCallback === 'function') {
              errorCallback(nativeError);
            }
          },
          options
        );
      };
    })();
  `;
  win.webContents.executeJavaScript(script).catch(() => {});
}

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 380,
    height: 300,
    frame: false,
    transparent: true,
    resizable: false,
    center: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
}

function closeSplashAndShowMain() {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
    splashWindow = null;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (!mainWindow.isVisible()) {
      mainWindow.maximize();
      mainWindow.show();
    }
    mainWindow.focus();
  }
}

function createApplicationMenu() {
  const template = [
    {
      label: 'Archivo',
      submenu: [
        {
          label: 'Ir al Inicio',
          accelerator: 'Alt+Home',
          click: () => {
            if (mainWindow) mainWindow.loadURL(TARGET_URL);
          },
        },
        {
          label: 'Recargar',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            if (mainWindow) mainWindow.reload();
          },
        },
        {
          label: 'Forzar Recarga (Limpiar Caché)',
          accelerator: 'CmdOrCtrl+Shift+R',
          click: () => {
            if (mainWindow) mainWindow.webContents.reloadIgnoringCache();
          },
        },
        {
          label: 'Imprimir',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            if (mainWindow) mainWindow.webContents.print();
          },
        },
        { type: 'separator' },
        {
          label: 'Salir',
          accelerator: 'Alt+F4',
          role: 'quit',
        },
      ],
    },
    {
      label: 'Edición',
      submenu: [
        { label: 'Deshacer', role: 'undo' },
        { label: 'Rehacer', role: 'redo' },
        { type: 'separator' },
        { label: 'Cortar', role: 'cut' },
        { label: 'Copiar', role: 'copy' },
        { label: 'Pegar', role: 'paste' },
        { label: 'Seleccionar todo', role: 'selectAll' },
      ],
    },
    {
      label: 'Navegación',
      submenu: [
        {
          label: 'Atrás',
          accelerator: 'Alt+Left',
          click: () => {
            if (mainWindow && mainWindow.webContents.canGoBack()) {
              mainWindow.webContents.goBack();
            }
          },
        },
        {
          label: 'Adelante',
          accelerator: 'Alt+Right',
          click: () => {
            if (mainWindow && mainWindow.webContents.canGoForward()) {
              mainWindow.webContents.goForward();
            }
          },
        },
      ],
    },
    {
      label: 'Ver',
      submenu: [
        { label: 'Acercar', accelerator: 'CmdOrCtrl+=', role: 'zoomIn' },
        { label: 'Alejar', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' },
        { label: 'Tamaño Real', accelerator: 'CmdOrCtrl+0', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Pantalla Completa', accelerator: 'F11', role: 'togglefullscreen' },
        ...(IS_DEV ? [{ type: 'separator' }, { label: 'Herramientas de Desarrollo', role: 'toggleDevTools' }] : []),
      ],
    },
    {
      label: 'Ayuda',
      submenu: [
        {
          label: 'Abrir en Navegador Web',
          click: () => shell.openExternal(TARGET_URL),
        },
        { type: 'separator' },
        {
          label: 'Acerca de Parcelia',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Acerca de Parcelia',
              message: 'Parcelia Desktop',
              detail: `Versión ${app.getVersion()}\nSistema de Gestión Inmobiliaria y Lotificaciones\nConectado a: ${TARGET_URL}`,
              buttons: ['Aceptar'],
            });
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: 'Parcelia - Kottan Inmobiliaria',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: '#F5F5F7',
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  createApplicationMenu();

  // Manejo de ventanas emergentes y enlaces externos (WhatsApp, tel, mailto, otros sitios)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const isInternal =
      url.startsWith(ALLOWED_ORIGIN) ||
      url.startsWith('blob:') ||
      url === 'about:blank';

    if (isInternal) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 1100,
          height: 760,
          autoHideMenuBar: true,
          icon: path.join(__dirname, 'assets', 'icon.png'),
          webPreferences: {
            partition: PARTITION,
            contextIsolation: true,
            nodeIntegration: false,
          },
        },
      };
    }

    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Inyectar respaldo de geolocalización cuando el DOM esté listo
  mainWindow.webContents.on('dom-ready', () => {
    injectGeolocationFallback(mainWindow);
  });

  // Mostrar ventana cuando la app web haya terminado de cargar
  mainWindow.webContents.once('did-finish-load', () => {
    closeSplashAndShowMain();
  });

  // Fallback si la carga demora más de 10 segundos
  const fallbackTimer = setTimeout(() => {
    closeSplashAndShowMain();
  }, 10000);

  mainWindow.webContents.once('did-finish-load', () => {
    clearTimeout(fallbackTimer);
  });

  // Pantalla amigable si no hay conexión o el servidor no responde
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _errorDescription, validatedURL, isMainFrame) => {
    // -3 (ERR_ABORTED) ocurre en redirecciones normales y no debe tratarse como fallo
    if (isMainFrame && errorCode !== -3 && !validatedURL.startsWith('file://')) {
      clearTimeout(fallbackTimer);
      mainWindow.loadFile(path.join(__dirname, 'offline.html'));
      closeSplashAndShowMain();
    }
  });

  mainWindow.loadURL(TARGET_URL);

  if (IS_DEV) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.sotecpro.parcelia');
  setupPermissions();
  createSplashWindow();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
