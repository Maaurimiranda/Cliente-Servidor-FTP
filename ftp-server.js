const FtpSrv = require('ftp-srv');
const fs = require('fs');
const path = require('path');

// Crear carpeta de datos si no existe
const dataDir = path.join(__dirname, 'ftp-data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
  
  // Crear archivo de ejemplo
  fs.writeFileSync(
    path.join(dataDir, 'bienvenida.txt'),
    'Bienvenido al servidor FTP local\nEste es un archivo de ejemplo.'
  );
}

const ftpServer = new FtpSrv({
  url: 'ftp://127.0.0.1:21',
  pasv_url: '127.0.0.1',
  greeting: ['Servidor FTP Local - Node.js'],
  blacklist: []
});

ftpServer.on('login', ({ connection, username, password }, resolve, reject) => {
  // Aceptar cualquier usuario/contraseña
  if (username && password) {
    console.log(` Usuario conectado: ${username}`);
    resolve({ root: dataDir });
  } else {
    reject(new Error('Usuario o contraseña inválidos'));
  }
});

ftpServer.listen().then(() => {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║              SERVIDOR FTP LOCAL - Node.js                     ║
╚════════════════════════════════════════════════════════════════╝

🌐 Servidor FTP escuchando en: ftp://127.0.0.1:21
📁 Directorio de datos: ${dataDir}

Para conectarte desde el cliente, usa:
  FTP> connect 127.0.0.1 admin admin123

Presiona Ctrl+C para detener el servidor.
  `);
});

process.on('SIGINT', () => {
  console.log('\n Servidor detenido');
  process.exit();
});