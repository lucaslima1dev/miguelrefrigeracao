/**
 * Instala o bot como servico do Windows (segundo plano, sem GUI).
 * Requer: npm i -g node-windows  OU  dependencia local node-windows
 * Execute no PC da oficina (Windows), como Administrador:
 *   npm run service:install
 */

import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const require = createRequire(import.meta.url);

let Service;
try {
  ({ Service } = require('node-windows'));
} catch {
  console.error(
    'Pacote node-windows nao encontrado.\n' +
      'No Windows, rode: npm install node-windows --save-dev\n' +
      'Depois: npm run service:install (como Administrador).\n' +
      'Alternativa: use NSSM ou pm2-windows-service (veja README).',
  );
  process.exit(1);
}

if (process.platform !== 'win32') {
  console.error('Instalacao de servico Windows so funciona no Windows.');
  process.exit(1);
}

const svc = new Service({
  name: 'MiguelRefrigeracaoBot',
  description: 'Bot WhatsApp Miguel Refrigeracao - notas de servico e impressao',
  script: path.join(root, 'src', 'index.js'),
  nodeOptions: [],
  workingDirectory: root,
  allowServiceLogon: true,
});

svc.on('install', () => {
  console.log('Servico instalado. Iniciando...');
  svc.start();
});

svc.on('start', () => {
  console.log('Servico MiguelRefrigeracaoBot em execucao.');
});

svc.on('alreadyinstalled', () => {
  console.log('Servico ja instalado.');
});

svc.install();
