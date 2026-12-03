import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';

/**
 * Impressao real na impressora padrao do Windows (USB / spooler).
 * Em outros SOs, tenta lp/lpr como fallback de laboratorio.
 */

function isWindows() {
  return process.platform === 'win32';
}

function run(command, args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      windowsHide: true,
      shell: false,
      ...opts,
    });

    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (d) => {
      stdout += d.toString();
    });
    child.stderr?.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('error', (err) => {
      resolve({ ok: false, code: -1, stdout, stderr: err.message });
    });
    child.on('close', (code) => {
      resolve({ ok: code === 0, code, stdout, stderr });
    });
  });
}

async function printWithPdfToPrinter(filePath) {
  // Import dinamico: so carrega no Windows quando disponivel
  const mod = await import('pdf-to-printer');
  const print = mod.print || mod.default?.print || mod.default;
  if (typeof print !== 'function') {
    throw new Error('pdf-to-printer nao expoe funcao print()');
  }
  await print(filePath);
}

async function printWithPowerShell(filePath) {
  // Fallback: verbo Print do shell do Windows
  const ps = `
$ErrorActionPreference = 'Stop';
$path = '${filePath.replace(/'/g, "''")}';
if (-not (Test-Path -LiteralPath $path)) { throw "Arquivo nao encontrado: $path" }
Start-Process -FilePath $path -Verb Print -Wait -ErrorAction Stop
Start-Sleep -Seconds 2
Write-Output 'PRINT_OK'
`;
  const encoded = Buffer.from(ps, 'utf16le').toString('base64');
  const result = await run('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-EncodedCommand',
    encoded,
  ]);
  if (!result.ok) {
    throw new Error(result.stderr || result.stdout || `PowerShell exit ${result.code}`);
  }
}

async function printWithLp(filePath) {
  const which = await run('which', ['lp']);
  if (which.ok) {
    const r = await run('lp', [filePath]);
    if (!r.ok) throw new Error(r.stderr || 'Falha no comando lp');
    return;
  }
  const r = await run('lpr', [filePath]);
  if (!r.ok) throw new Error(r.stderr || 'Falha no comando lpr');
}

/**
 * Envia um PDF para a impressora padrao.
 * @returns {{ ok: boolean, message: string, filePath: string }}
 */
export async function imprimirArquivo(filePath) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    return {
      ok: false,
      message: `Arquivo nao encontrado para impressao: ${abs}`,
      filePath: abs,
    };
  }

  try {
    if (isWindows()) {
      try {
        await printWithPdfToPrinter(abs);
      } catch (primaryErr) {
        // Fallback se pdf-to-printer falhar (driver / COM)
        try {
          await printWithPowerShell(abs);
        } catch (fallbackErr) {
          const detail = [
            `pdf-to-printer: ${primaryErr.message}`,
            `PowerShell Print: ${fallbackErr.message}`,
          ].join(' | ');
          return {
            ok: false,
            message:
              `Falha ao imprimir na impressora padrao. Verifique USB, driver e se ha impressora padrao definida no Windows. Detalhe: ${detail}`,
            filePath: abs,
          };
        }
      }
    } else {
      // Ambiente de desenvolvimento (Linux/macOS) — nao e o alvo da oficina
      await printWithLp(abs);
    }

    return {
      ok: true,
      message: `Impressao enviada com sucesso para a impressora padrao. Arquivo: ${path.basename(abs)}`,
      filePath: abs,
    };
  } catch (err) {
    const msg = String(err?.message || err);
    const hint =
      /driver|spooler|printer|impressora|USB|device/i.test(msg)
        ? ' Possivel problema de driver, spooler ou conexao USB.'
        : '';
    return {
      ok: false,
      message: `Erro ao imprimir: ${msg}.${hint}`,
      filePath: abs,
    };
  }
}

/**
 * Utilitario: grava um TXT de diagnostico (nao imprime sozinho).
 */
export function caminhoTemp(nome) {
  return path.join(os.tmpdir(), nome);
}
