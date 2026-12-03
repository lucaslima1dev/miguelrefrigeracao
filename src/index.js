import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import pino from 'pino';
import { interpretarNota } from './ai.js';
import { formatarConfirmacao, gerarNotaPdf, gerarPaginaTeste } from './nota.js';
import { imprimirArquivo } from './print.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const AUTH_DIR = path.join(ROOT, 'auth_info');
const OUTPUT_DIR = path.resolve(ROOT, process.env.OUTPUT_DIR || './output');
const OFICINA_NOME = process.env.OFICINA_NOME || 'Miguel Refrigeracao';

/** @type {Map<string, { nota: object, createdAt: number }>} */
const pendentes = new Map();

function log(...args) {
  const line = args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
  console.log(`[${new Date().toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' })}] ${line}`);
}

function normalizeText(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function isConfirmacao(text) {
  const t = normalizeText(text);
  return ['sim', 's', 'imprime', 'imprimir', 'confirma', 'ok', 'pode'].includes(t);
}

function isCancelamento(text) {
  const t = normalizeText(text);
  return ['nao', 'não', 'n', 'cancela', 'cancelar', 'descarta'].includes(t);
}

function isTesteImpressora(text) {
  const t = normalizeText(text);
  return (
    t === 'teste impressora' ||
    t === 'testar impressora' ||
    t === 'teste de impressora' ||
    t === '/teste' ||
    t === 'teste printer'
  );
}

async function enviar(sock, jid, text) {
  await sock.sendMessage(jid, { text });
  log(`>> ${jid}: ${text.replace(/\n/g, ' | ')}`);
}

async function handleTesteImpressora(sock, jid) {
  log('Comando: teste impressora');
  await enviar(sock, jid, 'Gerando pagina de teste e enviando para a impressora padrao...');

  try {
    const pdfPath = await gerarPaginaTeste(OUTPUT_DIR, OFICINA_NOME);
    log(`PDF de teste: ${pdfPath}`);
    const result = await imprimirArquivo(pdfPath);
    if (result.ok) {
      await enviar(
        sock,
        jid,
        `✅ Teste de impressao OK.\n${result.message}\nArquivo salvo em: ${result.filePath}`,
      );
      log('Teste impressora: sucesso');
    } else {
      await enviar(
        sock,
        jid,
        `❌ Falha no teste de impressao.\n${result.message}\nVerifique USB, driver e impressora padrao do Windows.`,
      );
      log(`Teste impressora: ERRO — ${result.message}`);
    }
  } catch (err) {
    const msg = err?.message || String(err);
    await enviar(sock, jid, `❌ Erro no teste de impressora: ${msg}`);
    log(`Teste impressora: exception — ${msg}`);
  }
}

async function handleConfirmacao(sock, jid) {
  const pending = pendentes.get(jid);
  if (!pending) {
    await enviar(sock, jid, 'Nao ha nota pendente. Envie os dados do servico primeiro.');
    return;
  }

  pendentes.delete(jid);
  await enviar(sock, jid, 'Gerando a nota e enviando para a impressora...');

  try {
    const pdfPath = await gerarNotaPdf(pending.nota, OUTPUT_DIR, OFICINA_NOME);
    log(`PDF da nota: ${pdfPath}`);
    const result = await imprimirArquivo(pdfPath);

    if (result.ok) {
      await enviar(
        sock,
        jid,
        `✅ Nota impressa com sucesso.\n${result.message}\nArquivo: ${result.filePath}`,
      );
      log('Impressao da nota: sucesso');
    } else {
      await enviar(
        sock,
        jid,
        `❌ A nota foi gerada, mas a impressao falhou.\n${result.message}\nArquivo salvo em: ${result.filePath}\nConfira USB/driver/impressora padrao e use "teste impressora".`,
      );
      log(`Impressao da nota: ERRO — ${result.message}`);
    }
  } catch (err) {
    const msg = err?.message || String(err);
    await enviar(sock, jid, `❌ Erro ao gerar/imprimir a nota: ${msg}`);
    log(`Impressao da nota: exception — ${msg}`);
  }
}

async function handleNovaNota(sock, jid, text) {
  await enviar(sock, jid, 'Interpretando a mensagem com IA, aguarde...');
  try {
    const nota = await interpretarNota(text);
    pendentes.set(jid, { nota, createdAt: Date.now() });
    await enviar(sock, jid, formatarConfirmacao(nota));
    log(`Nota pendente para ${jid}: ${JSON.stringify(nota)}`);
  } catch (err) {
    const msg = err?.message || String(err);
    await enviar(
      sock,
      jid,
      `Nao consegui interpretar a mensagem.\nErro: ${msg}\n\nExemplo:\nquero nota do carro Argo, placa ABC1D23, cliente Joao, servico evaporador e gas, 1500 reais`,
    );
    log(`IA falhou: ${msg}`);
  }
}

async function onMessage(sock, msg) {
  if (msg.key.fromMe) return;
  const jid = msg.key.remoteJid;
  if (!jid || jid.endsWith('@g.us')) return; // ignora grupos no prototipo

  const text =
    msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text ||
    msg.message?.imageMessage?.caption ||
    '';

  if (!text.trim()) return;

  log(`<< ${jid}: ${text}`);

  if (isTesteImpressora(text)) {
    await handleTesteImpressora(sock, jid);
    return;
  }

  if (isConfirmacao(text)) {
    await handleConfirmacao(sock, jid);
    return;
  }

  if (isCancelamento(text)) {
    if (pendentes.has(jid)) {
      pendentes.delete(jid);
      await enviar(sock, jid, 'Nota cancelada. Pode enviar outra mensagem quando quiser.');
    } else {
      await enviar(sock, jid, 'Nada pendente para cancelar.');
    }
    return;
  }

  // Ajuda rapida
  if (['ajuda', 'help', '/help', 'oi', 'ola', 'olá'].includes(normalizeText(text))) {
    await enviar(
      sock,
      jid,
      [
        `*${OFICINA_NOME} — Bot de notas*`,
        '',
        'Envie uma mensagem solta, por exemplo:',
        '_quero nota do carro Argo, placa ABC1D23, cliente Fulano, servico evaporador e gas, 1500 reais_',
        '',
        'Depois confirme com *sim* ou *imprime*.',
        '',
        'Comandos:',
        '• *teste impressora* — imprime pagina de teste na impressora padrao',
        '• *nao* / *cancela* — descarta a nota pendente',
      ].join('\n'),
    );
    return;
  }

  await handleNovaNota(sock, jid, text);
}

async function startBot() {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  if (!process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY) {
    log('AVISO: nenhuma chave de IA configurada. Copie .env.example para .env e preencha GROQ_API_KEY ou GEMINI_API_KEY.');
  }

  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' })),
    },
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: ['Miguel-Refrigeracao', 'Chrome', '1.0.0'],
    getMessage: async () => undefined,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      log('Escaneie o QR Code abaixo com o WhatsApp do celular da oficina:');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      log('WhatsApp conectado. Bot rodando em segundo plano (apenas logs neste terminal).');
      log('Comandos: mensagem de nota | sim/imprime | teste impressora');
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      log(`Conexao fechada (code=${statusCode}). Reconectar: ${shouldReconnect}`);
      if (shouldReconnect) {
        startBot();
      } else {
        log('Sessao deslogada. Apague a pasta auth_info e inicie de novo para gerar novo QR.');
        process.exit(1);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      try {
        await onMessage(sock, msg);
      } catch (err) {
        log(`Erro ao processar mensagem: ${err?.message || err}`);
      }
    }
  });
}

log(`Iniciando ${OFICINA_NOME} bot...`);
log(`Plataforma: ${process.platform} | Output: ${OUTPUT_DIR}`);
startBot().catch((err) => {
  console.error('Falha fatal:', err);
  process.exit(1);
});
