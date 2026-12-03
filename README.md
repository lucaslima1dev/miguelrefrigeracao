# Miguel-Refrigeracao

Protótipo funcional de **bot de WhatsApp para oficina** (Baileys + IA gratuita + impressão na impressora padrão do Windows).

Fluxo validado de ponta a ponta:

1. Funcionário manda mensagem solta no WhatsApp  
2. IA (Groq ou Gemini) extrai: modelo, placa, cliente, serviços, valor  
3. Bot confirma e pede **sim** / **imprime**  
4. Gera PDF da nota e **imprime de verdade** na impressora padrão (USB)  
5. Comando separado **`teste impressora`** imprime uma página de teste e reporta sucesso ou erro de driver/conexão  

Sem interface gráfica — só logs no terminal (ou serviço Windows em segundo plano).

---

## Requisitos

- Windows 10/11 no PC da oficina  
- [Node.js 18+](https://nodejs.org/) (LTS)  
- Impressora USB configurada como **impressora padrão** no Windows  
- Número de WhatsApp comum (celular) para escanear o QR na 1ª execução  
- Chave gratuita de IA: [Groq](https://console.groq.com/keys) **ou** [Gemini](https://aistudio.google.com/apikey)

---

## Instalação rápida

```bat
git clone https://github.com/lucaslima1dev/Miguel-Refrigeracao.git
cd Miguel-Refrigeracao
npm install
copy .env.example .env
```

Edite o arquivo `.env`:

```env
AI_PROVIDER=groq
GROQ_API_KEY=sua_chave_aqui
OFICINA_NOME=Miguel Refrigeracao
```

Para usar Gemini em vez de Groq:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=sua_chave_aqui
```

---

## Primeira execução (QR Code do WhatsApp)

```bat
npm start
```

1. No terminal aparece um **QR Code**  
2. No celular: WhatsApp → **Aparelhos conectados** → **Conectar um aparelho**  
3. Escaneie o QR  
4. A sessão fica salva em `auth_info/` (nas próximas vezes não pede QR de novo)  

O bot fica só com logs no terminal — sem janela gráfica.

---

## Como usar no WhatsApp

### Criar nota

Envie algo como:

> quero que você faça uma nota do carro Argo, placa ABC1D23, cliente Fulano, serviço evaporador e gás, 1500 reais

O bot responde com os dados extraídos e pede confirmação.

### Confirmar impressão

Responda:

- `sim` ou `imprime` → gera o PDF e **envia para a impressora padrão**  
- `nao` ou `cancela` → descarta a nota pendente  

O bot avisa se a impressão foi **bem-sucedida** ou se houve **erro de driver/conexão USB**.

### Teste da impressora (antes de notas reais)

Envie:

> teste impressora

Isso gera e imprime uma **página de teste** simples e responde no WhatsApp se deu certo ou não.

### Ajuda

> ajuda

---

## Rodar como serviço Windows (segundo plano)

### Opção A — node-windows

Abra o **Prompt de Comando como Administrador** na pasta do projeto:

```bat
npm install node-windows --save-dev
npm run service:install
```

Para remover:

```bat
npm run service:uninstall
```

### Opção B — NSSM (simples e estável)

1. Baixe [NSSM](https://nssm.cc/download)  
2. `nssm install MiguelRefrigeracaoBot`  
3. **Path:** caminho do `node.exe`  
4. **Arguments:** `src\index.js`  
5. **Startup directory:** pasta do projeto  
6. Inicie o serviço  

### Opção C — só deixar o terminal aberto

```bat
npm start
```

---

## Impressão

- Biblioteca principal: `pdf-to-printer` (spooler do Windows)  
- Fallback: `Start-Process -Verb Print` via PowerShell  
- PDFs ficam em `output/` mesmo se a impressão falhar  
- Confirme no Windows: **Configurações → Bluetooth e dispositivos → Impressoras** → uma impressora marcada como padrão e conectada via USB  

---

## Estrutura

```
Miguel-Refrigeracao/
├── src/
│   ├── index.js      # Bot Baileys + fluxo de confirmação
│   ├── ai.js         # Groq / Gemini → JSON estruturado
│   ├── nota.js       # Gera PDF da nota e página de teste
│   └── print.js      # Impressão real + relatório de erro
├── scripts/          # Instalação/remoção do serviço Windows
├── auth_info/        # Sessão WhatsApp (gerada na 1ª execução)
├── output/           # PDFs gerados
├── .env.example
└── package.json
```

---

## Solução de problemas

| Problema | O que fazer |
|----------|-------------|
| QR não conecta | Apague `auth_info/` e rode `npm start` de novo |
| IA falha | Confira `GROQ_API_KEY` / `GEMINI_API_KEY` no `.env` |
| Impressão falha | Rode `teste impressora`; verifique USB, driver e impressora padrão |
| Servico não sobe | Rode o install como Administrador; confira logs do Event Viewer |

---

## Aviso

Este protótipo usa a biblioteca **não oficial** [Baileys](https://github.com/WhiskeySockets/baileys). Use em número de teste / da oficina, com ciência dos riscos de bloqueio da conta WhatsApp. Ideal para validar o fluxo antes de um produto com API oficial Meta.
