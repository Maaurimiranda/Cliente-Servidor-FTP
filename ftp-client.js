const ftp = require('basic-ftp');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

// ==================== CONFIGURACIÓN ====================
const FTP_CONFIG = {
  host: '',
  user: '',
  password: '',
  port: 21
};

let client = null;
let isConnected = false;
let currentRemoteDir = '/';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: 'FTP> '
});

// ==================== UTILIDADES ====================
function log(message, type = 'info') {
  const colors = {
    info: '\x1b[36m',    // Cyan
    success: '\x1b[32m', // Green
    error: '\x1b[31m',   // Red
    warning: '\x1b[33m', // Yellow
    reset: '\x1b[0m'
  };
  
  console.log(`${colors[type] || colors.info}[${type.toUpperCase()}]${colors.reset} ${message}`);
}

function prompt(message) {
  return new Promise(resolve => {
    rl.question(`${message}: `, (answer) => {
      resolve(answer);
    });
  });
}

// ==================== OPERACIONES FTP ====================
async function connect(host, user, password, port = 21) {
  try {
    log('Conectando al servidor FTP...', 'info');
    
    client = new ftp.Client();
    client.ftp.verbose = false;
    
    await client.access({
      host: host,
      user: user,
      password: password,
      port: port,
      secureOptions: { rejectUnauthorized: false }
    });
    
    isConnected = true;
    FTP_CONFIG.host = host;
    FTP_CONFIG.user = user;
    FTP_CONFIG.password = password;
    FTP_CONFIG.port = port;
    
    log(`✅ Conectado a ${host} como ${user}`, 'success');
    return true;
  } catch (err) {
    log(`Error de conexión: ${err.message}`, 'error');
    isConnected = false;
    return false;
  }
}

async function disconnect() {
  try {
    if (client) {
      await client.close();
      isConnected = false;
      log('Desconectado del servidor FTP', 'success');
    }
  } catch (err) {
    log(`Error al desconectar: ${err.message}`, 'error');
  }
}

async function listFiles(dir = null) {
  try {
    if (!isConnected) {
      log('No conectado. Use: connect <host> <usuario> <contraseña>', 'error');
      return;
    }

    const path = dir || currentRemoteDir;
    log(`Listando archivos de: ${path}`, 'info');
    
    const files = await client.list(path);
    
    if (files.length === 0) {
      log('Carpeta vacía', 'warning');
      return;
    }

    console.log('\n┌─ ARCHIVOS REMOTOS ─────────────────────────────────────────┐');
    console.log('│ Tipo │ Permisos │ Tamaño      │ Fecha      │ Nombre         │');
    console.log('├──────┼──────────┼─────────────┼────────────┼────────────────┤');
    
    for (const file of files) {
      const type = file.isDirectory ? '[DIR]' : '[FIL]';
      const size = file.size.toString().padEnd(11);
      const date = new Date(file.modifiedAt).toLocaleDateString();
      const name = (file.name.length > 14) ? file.name.substring(0, 11) + '...' : file.name;
      
      console.log(`│ ${type} │ ${file.rights} │ ${size} │ ${date} │ ${name.padEnd(14)} │`);
    }
    console.log('└──────┴──────────┴─────────────┴────────────┴────────────────┘\n');
  } catch (err) {
    log(`Error al listar archivos: ${err.message}`, 'error');
  }
}

async function changeDirectory(dir) {
  try {
    if (!isConnected) {
      log('No conectado', 'error');
      return;
    }

    await client.cd(dir);
    currentRemoteDir = dir;
    log(`📁 Directorio actual: ${dir}`, 'success');
  } catch (err) {
    log(`Error al cambiar directorio: ${err.message}`, 'error');
  }
}

async function uploadFile(localPath, remoteName = null) {
  try {
    if (!isConnected) {
      log('No conectado', 'error');
      return;
    }

    if (!fs.existsSync(localPath)) {
      log(`Archivo local no encontrado: ${localPath}`, 'error');
      return;
    }

    const fileName = remoteName || path.basename(localPath);
    const remoteFile = `${currentRemoteDir === '/' ? '' : currentRemoteDir}/${fileName}`.replace(/\/+/g, '/');
    
    log(`Subiendo: ${path.basename(localPath)} → ${remoteFile}`, 'info');
    
    const fileStream = fs.createReadStream(localPath);
    await client.uploadFrom(fileStream, remoteFile);
    
    log(`✅ Archivo subido correctamente`, 'success');
  } catch (err) {
    log(`Error al subir archivo: ${err.message}`, 'error');
  }
}

async function downloadFile(remotePath, localDir = '.') {
  try {
    if (!isConnected) {
      log('No conectado', 'error');
      return;
    }

    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }

    const fileName = path.basename(remotePath);
    const localPath = path.join(localDir, fileName);
    
    log(`Descargando: ${remotePath} → ${localPath}`, 'info');
    
    const writeStream = fs.createWriteStream(localPath);
    await client.downloadTo(writeStream, remotePath);
    
    log(`✅ Archivo descargado correctamente`, 'success');
  } catch (err) {
    log(`Error al descargar archivo: ${err.message}`, 'error');
  }
}

async function deleteFile(remoteFile) {
  try {
    if (!isConnected) {
      log('No conectado', 'error');
      return;
    }

    await client.remove(remoteFile);
    log(`✅ Archivo eliminado: ${remoteFile}`, 'success');
  } catch (err) {
    log(`Error al eliminar archivo: ${err.message}`, 'error');
  }
}

async function deleteDirectory(dir) {
  try {
    if (!isConnected) {
      log('No conectado', 'error');
      return;
    }

    await client.removeDir(dir);
    log(`✅ Directorio eliminado: ${dir}`, 'success');
  } catch (err) {
    log(`Error al eliminar directorio: ${err.message}`, 'error');
  }
}

async function createDirectory(dirName) {
  try {
    if (!isConnected) {
      log('No conectado', 'error');
      return;
    }

    const fullPath = `${currentRemoteDir === '/' ? '' : currentRemoteDir}/${dirName}`.replace(/\/+/g, '/');
    await client.ensureDir(fullPath);
    log(`✅ Directorio creado: ${fullPath}`, 'success');
  } catch (err) {
    log(`Error al crear directorio: ${err.message}`, 'error');
  }
}

async function renameFile(oldName, newName) {
  try {
    if (!isConnected) {
      log('No conectado', 'error');
      return;
    }

    await client.rename(oldName, newName);
    log(`✅ Archivo renombrado: ${oldName} → ${newName}`, 'success');
  } catch (err) {
    log(`Error al renombrar: ${err.message}`, 'error');
  }
}

// ==================== COMANDOS ====================
function showHelp() {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║                    CLIENTE FTP - AYUDA                        ║
╠════════════════════════════════════════════════════════════════╣
║ CONEXIÓN:                                                      ║
║   connect <host> <usuario> <contraseña> [puerto]              ║
║     Ejemplo: connect ftp.example.com user pass 21             ║
║                                                                ║
║   disconnect                                                   ║
║     Desconectar del servidor                                  ║
║                                                                ║
║ NAVEGACIÓN:                                                    ║
║   ls [directorio]                                             ║
║     Listar archivos (LIST)                                    ║
║     Ejemplo: ls /archivos                                     ║
║                                                                ║
║   cd <directorio>                                             ║
║     Cambiar directorio (CWD)                                  ║
║     Ejemplo: cd /public                                       ║
║                                                                ║
║   pwd                                                          ║
║     Mostrar directorio actual                                 ║
║                                                                ║
║ DESCARGA Y CARGA:                                             ║
║   get <archivo_remoto> [directorio_local]                    ║
║     Descargar archivo (RETR)                                 ║
║     Ejemplo: get miarchivo.txt ./descargas                   ║
║                                                                ║
║   put <archivo_local> [nombre_remoto]                        ║
║     Subir archivo (STOR)                                     ║
║     Ejemplo: put ./archivo.txt                               ║
║                                                                ║
║ GESTIÓN DE ARCHIVOS:                                          ║
║   rm <archivo>                                                ║
║     Eliminar archivo (DELE)                                  ║
║     Ejemplo: rm archivo.txt                                  ║
║                                                                ║
║   mkdir <nombre>                                              ║
║     Crear directorio (MKD)                                   ║
║     Ejemplo: mkdir nuevacarpeta                              ║
║                                                                ║
║   rmdir <directorio>                                          ║
║     Eliminar directorio (RMD)                                ║
║     Ejemplo: rmdir carpetavacia                              ║
║                                                                ║
║   rename <antiguo> <nuevo>                                    ║
║     Renombrar archivo (RNFR/RNTO)                            ║
║     Ejemplo: rename viejo.txt nuevo.txt                      ║
║                                                                ║
║ INFORMACIÓN:                                                   ║
║   help                                                         ║
║     Mostrar esta ayuda                                       ║
║                                                                ║
║   status                                                       ║
║     Mostrar estado de conexión                               ║
║                                                                ║
║   exit                                                         ║
║     Salir del programa                                       ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
  `);
}

function showStatus() {
  if (isConnected) {
    console.log(`
╔════════════════════════════════════════════════════════════════╗
║                        ESTADO CONEXIÓN                        ║
╠════════════════════════════════════════════════════════════════╣
║ Estado:          ✅ CONECTADO                                 ║
║ Servidor:        ${FTP_CONFIG.host.padEnd(51)}║
║ Usuario:         ${FTP_CONFIG.user.padEnd(51)}║
║ Puerto:          ${FTP_CONFIG.port.toString().padEnd(51)}║
║ Dir. Actual:     ${currentRemoteDir.padEnd(51)}║
╚════════════════════════════════════════════════════════════════╝
    `);
  } else {
    console.log(`
╔════════════════════════════════════════════════════════════════╗
║                        ESTADO CONEXIÓN                        ║
╠════════════════════════════════════════════════════════════════╣
║ Estado:          ❌ DESCONECTADO                              ║
║ Servidor:        (sin conexión)                              ║
╚════════════════════════════════════════════════════════════════╝
    `);
  }
}

// ==================== PROCESAMIENTO DE COMANDOS ====================
async function processCommand(input) {
  const args = input.trim().split(/\s+/);
  const command = args[0]?.toLowerCase();

  switch (command) {
    case 'connect':
      if (args.length < 4) {
        log('Uso: connect <host> <usuario> <contraseña> [puerto]', 'warning');
      } else {
        const port = args[4] ? parseInt(args[4]) : 21;
        await connect(args[1], args[2], args[3], port);
      }
      break;

    case 'disconnect':
      await disconnect();
      break;

    case 'ls':
      await listFiles(args[1]);
      break;

    case 'cd':
      if (args.length < 2) {
        log('Uso: cd <directorio>', 'warning');
      } else {
        await changeDirectory(args[1]);
      }
      break;

    case 'pwd':
      console.log(`\n📁 Directorio actual: ${currentRemoteDir}\n`);
      break;

    case 'get':
      if (args.length < 2) {
        log('Uso: get <archivo_remoto> [directorio_local]', 'warning');
      } else {
        await downloadFile(args[1], args[2] || '.');
      }
      break;

    case 'put':
      if (args.length < 2) {
        log('Uso: put <archivo_local> [nombre_remoto]', 'warning');
      } else {
        await uploadFile(args[1], args[2]);
      }
      break;

    case 'rm':
      if (args.length < 2) {
        log('Uso: rm <archivo>', 'warning');
      } else {
        await deleteFile(args[1]);
      }
      break;

    case 'mkdir':
      if (args.length < 2) {
        log('Uso: mkdir <nombre>', 'warning');
      } else {
        await createDirectory(args[1]);
      }
      break;

    case 'rmdir':
      if (args.length < 2) {
        log('Uso: rmdir <directorio>', 'warning');
      } else {
        await deleteDirectory(args[1]);
      }
      break;

    case 'rename':
      if (args.length < 3) {
        log('Uso: rename <antiguo> <nuevo>', 'warning');
      } else {
        await renameFile(args[1], args[2]);
      }
      break;

    case 'status':
      showStatus();
      break;

    case 'help':
      showHelp();
      break;

    case 'exit':
      log('Saliendo...', 'info');
      await disconnect();
      rl.close();
      process.exit(0);
      break;

    case '':
      break;

    default:
      log(`Comando desconocido: ${command}. Use 'help' para ver los comandos disponibles.`, 'error');
  }
}

// ==================== INICIALIZACIÓN ====================
async function start() {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║                  CLIENTE FTP - Node.js                        ║
║            Protocolo: FTP (RFC 959)                           ║
╚════════════════════════════════════════════════════════════════╝

Escribe 'help' para ver los comandos disponibles.
Escribe 'exit' para salir.
  `);

  rl.prompt();

  rl.on('line', async (input) => {
    await processCommand(input);
    rl.prompt();
  });

  rl.on('close', () => {
    process.exit(0);
  });
}

start();