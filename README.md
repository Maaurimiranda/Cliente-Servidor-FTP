## Pruebas

### Requisitos para pruebas
- Node.js v14+
- npm

### Ejecutar servidor FTP local
```bash
npm install
node ftp-server.js
```

### Ejecutar cliente FTP
En otra terminal:
```bash
node ftp-client.js
```

### Comandos de prueba
```bash
FTP> connect 127.0.0.1 admin admin123
FTP> ls
FTP> put test.txt
FTP> get test.txt ./descargas
FTP> rm test.txt
FTP> disconnect
```