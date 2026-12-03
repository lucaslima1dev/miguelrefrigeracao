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
  console.error('Instale node-windows: npm install node-windows --save-dev');
  process.exit(1);
}

const svc = new Service({
  name: 'MiguelRefrigeracaoBot',
  script: path.join(root, 'src', 'index.js'),
});

svc.on('uninstall', () => {
  console.log('Servico removido.');
});

svc.uninstall();
