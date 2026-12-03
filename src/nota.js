import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';

function formatMoney(valor) {
  if (valor == null) return '-';
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function agoraBR() {
  return new Date().toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' });
}

/**
 * Gera PDF da nota de servico e retorna o caminho absoluto.
 */
export function gerarNotaPdf(nota, outputDir, oficinaNome = 'Miguel Refrigeracao') {
  fs.mkdirSync(outputDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safePlaca = (nota.placa || 'sem-placa').replace(/[^\w-]/g, '');
  const filePath = path.join(outputDir, `nota-${safePlaca}-${stamp}.pdf`);

  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const stream = fs.createWriteStream(filePath);
  doc.pipe(stream);

  doc.fontSize(18).text(oficinaNome.toUpperCase(), { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(14).text('NOTA DE SERVICO', { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).text(`Emitida em: ${agoraBR()}`, { align: 'center' });
  doc.moveDown(1.5);

  doc.fontSize(12);
  doc.text(`Cliente: ${nota.cliente || '-'}`);
  doc.text(`Veiculo: ${nota.modelo || '-'}`);
  doc.text(`Placa: ${nota.placa || '-'}`);
  doc.moveDown(1);

  doc.text('Servicos / itens:');
  if (nota.itens?.length) {
    for (const item of nota.itens) {
      doc.text(`  - ${item}`);
    }
  } else {
    doc.text('  - (nao informado)');
  }

  doc.moveDown(1);
  doc.fontSize(14).text(`Valor total: ${formatMoney(nota.valor)}`);

  if (nota.observacoes) {
    doc.moveDown(1);
    doc.fontSize(11).text(`Observacoes: ${nota.observacoes}`);
  }

  doc.moveDown(3);
  doc.fontSize(10).text('Assinatura do cliente: _______________________________');
  doc.moveDown(2);
  doc.text('Assinatura da oficina: _______________________________');

  doc.end();

  return new Promise((resolve, reject) => {
    stream.on('finish', () => resolve(filePath));
    stream.on('error', reject);
  });
}

/**
 * Gera PDF simples de teste da impressora.
 */
export function gerarPaginaTeste(outputDir, oficinaNome = 'Miguel Refrigeracao') {
  fs.mkdirSync(outputDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filePath = path.join(outputDir, `teste-impressora-${stamp}.pdf`);

  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const stream = fs.createWriteStream(filePath);
  doc.pipe(stream);

  doc.fontSize(20).text('TESTE DE IMPRESSORA', { align: 'center' });
  doc.moveDown(1);
  doc.fontSize(14).text(oficinaNome, { align: 'center' });
  doc.moveDown(1);
  doc.fontSize(12).text(`Data/hora: ${agoraBR()}`, { align: 'center' });
  doc.moveDown(2);
  doc.text('Se esta pagina saiu na impressora padrao (USB), a conexao esta OK.', {
    align: 'center',
  });
  doc.moveDown(1);
  doc.text('Bot WhatsApp - Miguel Refrigeracao', { align: 'center' });

  doc.end();

  return new Promise((resolve, reject) => {
    stream.on('finish', () => resolve(filePath));
    stream.on('error', reject);
  });
}

export function formatarConfirmacao(nota) {
  const itens =
    nota.itens?.length > 0
      ? nota.itens.map((i) => `  - ${i}`).join('\n')
      : '  - (nao informado)';

  const valor =
    nota.valor == null
      ? '(nao informado)'
      : nota.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return [
    '*Confira os dados da nota:*',
    '',
    `*Cliente:* ${nota.cliente || '(nao informado)'}`,
    `*Veiculo:* ${nota.modelo || '(nao informado)'}`,
    `*Placa:* ${nota.placa || '(nao informado)'}`,
    '*Servicos:*',
    itens,
    `*Valor:* ${valor}`,
    nota.observacoes ? `*Obs:* ${nota.observacoes}` : null,
    '',
    'Responda *sim* ou *imprime* para imprimir.',
    'Responda *nao* ou *cancela* para descartar.',
  ]
    .filter((l) => l != null)
    .join('\n');
}
