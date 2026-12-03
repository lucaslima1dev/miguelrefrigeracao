/**
 * Interpreta mensagens soltas com Groq (padrao) ou Gemini e extrai campos da nota.
 */

const SYSTEM_PROMPT = `Voce e um assistente de oficina mecanica / refrigeracao automotiva.
Extraia da mensagem do funcionario os campos de uma nota de servico.
Responda APENAS com JSON valido, sem markdown, neste formato:
{
  "modelo": "string ou null",
  "placa": "string ou null",
  "cliente": "string ou null",
  "itens": ["lista de servicos/pecas"],
  "valor": number ou null,
  "observacoes": "string ou null"
}
Se algum campo nao estiver claro, use null. Normalize placa em maiusculas sem espacos. Valor em reais (numero).`;

function buildUserPrompt(text) {
  return `Mensagem do funcionario:\n"""${text}"""`;
}

async function callGroq(text, apiKey) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: buildUserPrompt(text) },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Groq HTTP ${res.status}: ${body}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '{}';
}

async function callGemini(text, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${SYSTEM_PROMPT}\n\n${buildUserPrompt(text)}` }],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini HTTP ${res.status}: ${body}`);
  }

  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
}

function normalizeNota(raw) {
  let parsed;
  try {
    const cleaned = String(raw)
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('A IA nao retornou JSON valido.');
  }

  const itens = Array.isArray(parsed.itens)
    ? parsed.itens.map((i) => String(i).trim()).filter(Boolean)
    : parsed.itens
      ? [String(parsed.itens).trim()]
      : [];

  let valor = parsed.valor;
  if (typeof valor === 'string') {
    valor = Number(valor.replace(/[^\d,.-]/g, '').replace(',', '.'));
  }
  if (typeof valor !== 'number' || Number.isNaN(valor)) {
    valor = null;
  }

  return {
    modelo: parsed.modelo ? String(parsed.modelo).trim() : null,
    placa: parsed.placa ? String(parsed.placa).trim().toUpperCase().replace(/\s+/g, '') : null,
    cliente: parsed.cliente ? String(parsed.cliente).trim() : null,
    itens,
    valor,
    observacoes: parsed.observacoes ? String(parsed.observacoes).trim() : null,
  };
}

export async function interpretarNota(text, env = process.env) {
  const provider = (env.AI_PROVIDER || 'groq').toLowerCase();

  let raw;
  if (provider === 'gemini') {
    const key = env.GEMINI_API_KEY;
    if (!key) throw new Error('GEMINI_API_KEY nao configurada no .env');
    raw = await callGemini(text, key);
  } else {
    const key = env.GROQ_API_KEY;
    if (!key) throw new Error('GROQ_API_KEY nao configurada no .env');
    raw = await callGroq(text, key);
  }

  return normalizeNota(raw);
}
