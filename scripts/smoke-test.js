/**
 * Teste local sem WhatsApp: gera PDF de nota + pagina de teste
 * e tenta imprimir (no Windows da oficina deve sair papel).
 *
 *   node scripts/smoke-test.js
 *   node scripts/smoke-test.js --print
 */

import path from 'path';
import { fileURLToPath } from 'url';
import { gerarNotaPdf, gerarPaginaTeste } from '../src/nota.js';
import { imprimirArquivo } from '../src/print.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(__dirname, '..', 'output');
const shouldPrint = process.argv.includes('--print');

const notaExemplo = {
  modelo: 'Fiat Argo',
  placa: 'ABC1D23',
  cliente: 'Fulano da Silva',
  itens: ['Evaporador', 'Gas'],
  valor: 1500,
  observacoes: 'Smoke test local',
};

const teste = await gerarPaginaTeste(outputDir, 'Miguel Refrigeracao');
console.log('PDF teste:', teste);

const nota = await gerarNotaPdf(notaExemplo, outputDir, 'Miguel Refrigeracao');
console.log('PDF nota:', nota);

if (shouldPrint) {
  console.log('Enviando pagina de teste para impressora padrao...');
  const r1 = await imprimirArquivo(teste);
  console.log(r1.ok ? 'OK' : 'ERRO', r1.message);

  console.log('Enviando nota para impressora padrao...');
  const r2 = await imprimirArquivo(nota);
  console.log(r2.ok ? 'OK' : 'ERRO', r2.message);
} else {
  console.log('PDFs gerados. Para testar impressao real: node scripts/smoke-test.js --print');
}
