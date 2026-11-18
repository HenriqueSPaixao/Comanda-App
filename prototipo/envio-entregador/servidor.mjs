// Protótipo local: a fila do painel (opção C, FilaLista) enviando a entrega ao WhatsApp do entregador pelo WAHA.
// Uso: node servidor.mjs  (configuração em .env; ver .env.example e README.md). Node 18 ou mais novo, sem dependências.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const DS = path.resolve(AQUI, '..', '..', 'design-system', 'comanda', 'project');

function lerEnv(texto) {
  const saida = {};
  for (const linha of texto.split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(linha);
    if (m) saida[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return saida;
}

const env = { ...lerEnv(await readFile(path.join(AQUI, '.env'), 'utf8').catch(() => '')), ...process.env };
const PORTA = Number(env.PORTA) || 8080;
const WAHA_URL = (env.WAHA_URL || 'http://localhost:3000').replace(/\/+$/, '');
const WAHA_API_KEY = env.WAHA_API_KEY || '';
const WAHA_SESSAO = env.WAHA_SESSAO || 'default';
// ENTREGADORES=Carlos:5561999990000,Jéssica:5561988880000 — os telefones ficam só no servidor.
const ENTREGADORES = new Map(
  (env.ENTREGADORES || '')
    .split(',')
    .map((par) => par.split(':').map((s) => s.trim()))
    .filter(([nome, tel]) => nome && tel)
    .map(([nome, tel]) => [nome, tel.replace(/\D/g, '')]),
);

function waha(caminho, opcoes = {}) {
  return fetch(WAHA_URL + caminho, {
    ...opcoes,
    headers: { 'Content-Type': 'application/json', 'X-Api-Key': WAHA_API_KEY },
    signal: AbortSignal.timeout(4000),
  });
}

async function statusWaha() {
  try {
    const r = await waha(`/api/sessions/${encodeURIComponent(WAHA_SESSAO)}`);
    if (!r.ok) return { conectado: false, status: `HTTP ${r.status}` };
    const dados = await r.json();
    return { conectado: dados.status === 'WORKING', status: dados.status };
  } catch {
    return { conectado: false, status: 'SEM_RESPOSTA' };
  }
}

// No Brasil, alguns números estão no WhatsApp sem o nono dígito; o WAHA devolve o chatId certo.
async function chatIdDe(telefone) {
  try {
    const r = await waha(`/api/contacts/check-exists?phone=${telefone}&session=${encodeURIComponent(WAHA_SESSAO)}`);
    if (r.ok) {
      const dados = await r.json();
      if (dados.numberExists === false) return null;
      if (dados.chatId) return dados.chatId;
    }
  } catch {
    // sem resposta da verificação: segue com o formato padrão
  }
  return `${telefone}@c.us`;
}

async function enviar({ entregador, mensagem }) {
  const telefone = ENTREGADORES.get(entregador);
  if (!telefone) return { ok: false, motivo: `${entregador} não tem telefone no .env do protótipo.` };
  if (typeof mensagem !== 'string' || !mensagem.trim() || mensagem.length > 2000) return { ok: false, motivo: 'Mensagem inválida.' };
  const link = `https://wa.me/${telefone}?text=${encodeURIComponent(mensagem)}`;
  try {
    const chatId = await chatIdDe(telefone);
    if (!chatId) return { ok: false, motivo: `O número de ${entregador} não tem WhatsApp.` };
    const r = await waha('/api/sendText', { method: 'POST', body: JSON.stringify({ session: WAHA_SESSAO, chatId, text: mensagem }) });
    if (r.ok) return { ok: true, canal: 'WAHA' };
    return { ok: false, motivo: `O WAHA recusou o envio (HTTP ${r.status}).`, link };
  } catch {
    return { ok: false, motivo: 'O WAHA não respondeu.', link };
  }
}

// tokens.css do design system (a página do design system gera o mesmo a partir do tokens.json).
function tokensCss(t) {
  const temas = t.color.themes.map((x) => x.id);
  const valor = (v, tema) => {
    const bruto = typeof v === 'string' ? (tema === temas[0] ? v : null) : v[tema];
    if (bruto == null) return null;
    const alias = /^\{(.+)\}$/.exec(bruto);
    return alias ? `var(--${alias[1]})` : bruto;
  };
  const bloco = (tema) => ['color', 'shadow']
    .flatMap((fam) => (t[fam]?.tokens || []).map((tok) => {
      let v = valor(tok.value, tema);
      if (v == null && tema !== temas[0] && typeof tok.value === 'string' && tok.value.startsWith('{')) v = valor(tok.value, temas[0]);
      return v == null ? null : `  --${tok.name}: ${v};`;
    }))
    .filter(Boolean)
    .join('\n');
  const css = [`:root, [data-theme="${temas[0]}"] {\n${bloco(temas[0])}\n}`];
  for (const tema of temas.slice(1)) css.push(`[data-theme="${tema}"] {\n${bloco(tema)}\n}`);
  const raiz = [];
  for (const [fam, conteudo] of Object.entries(t)) {
    if (['color', 'shadow', 'type'].includes(fam) || !conteudo?.tokens) continue;
    for (const tok of conteudo.tokens) raiz.push(`  --${tok.name}: ${tok.value};`);
  }
  for (const [chave, pilha] of Object.entries(t.type.families)) raiz.push(`  --font-${chave}: ${pilha};`);
  css.push(`:root {\n${raiz.join('\n')}\n}`);
  for (const g of t.type.groups) {
    for (const s of g.styles) {
      const regras = [`font-family: var(--font-${s.family || g.family})`, `font-size: ${s.fontSize}`];
      if (s.lineHeight) regras.push(`line-height: ${s.lineHeight}`);
      if (s.fontWeight) regras.push(`font-weight: ${s.fontWeight}`);
      if (s.letterSpacing) regras.push(`letter-spacing: ${s.letterSpacing}`);
      css.push(`.${s.name} { ${regras.join('; ')}; }`);
    }
  }
  return css.join('\n');
}

async function pagina() {
  const ler = (p) => readFile(path.join(DS, p), 'utf8');
  const [tokens, bundleCss, bundleJs, preview] = await Promise.all([
    ler('tokens.json'), ler('components/bundle.css'), ler('components/bundle.js'), ler('components/FilaLista/preview.html'),
  ]);
  const estilo = /<style>([\s\S]*?)<\/style>/.exec(preview)[1];
  const corpo = /<body>([\s\S]*?)<\/body>/.exec(preview)[1];
  const config = JSON.stringify({ entregadores: [...ENTREGADORES.keys()] }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="pt-BR" data-theme="papel">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fila · protótipo com WAHA</title>
<style>
${tokensCss(JSON.parse(tokens))}
${bundleCss}
${estilo}
</style>
<script src="https://cdn.jsdelivr.net/npm/react@18.3.1/umd/react.production.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/react-dom@18.3.1/umd/react-dom.production.min.js"></script>
<script>${bundleJs}</script>
<script>
window.ComandaEnvio = Object.assign(${config}, {
  status: function () { return fetch('/api/status').then(function (r) { return r.json(); }); },
  enviar: function (dados) {
    return fetch('/api/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, motivo: 'O protótipo não respondeu.' }; });
  }
});
</script>
</head>
<body>${corpo}</body>
</html>`;
}

function responderJson(res, status, dados) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(dados));
}

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    const partes = [];
    let tamanho = 0;
    req.on('data', (parte) => {
      tamanho += parte.length;
      if (tamanho > 16 * 1024) { reject(new Error('corpo grande demais')); req.destroy(); } else partes.push(parte);
    });
    req.on('end', () => resolve(Buffer.concat(partes).toString('utf8')));
    req.on('error', reject);
  });
}

// O servidor envia mensagens do seu WhatsApp: só atende o próprio computador e só a página dele.
const HOST_LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;
function origemLocal(req) {
  if (!HOST_LOCAL.test(req.headers.host || '')) return false;
  const origem = req.headers.origin;
  return !origem || HOST_LOCAL.test(origem.replace(/^https?:\/\//, ''));
}

const servidor = http.createServer(async (req, res) => {
  try {
    if (!origemLocal(req)) return responderJson(res, 403, { erro: 'Só acessível pelo próprio computador.' });
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(await pagina());
    }
    if (req.method === 'GET' && req.url === '/api/status') return responderJson(res, 200, await statusWaha());
    if (req.method === 'POST' && req.url === '/api/enviar') {
      if (!/^application\/json/.test(req.headers['content-type'] || '')) return responderJson(res, 415, { ok: false, motivo: 'Use JSON.' });
      let dados;
      try { dados = JSON.parse(await lerCorpo(req)); } catch { return responderJson(res, 400, { ok: false, motivo: 'Pedido inválido.' }); }
      return responderJson(res, 200, await enviar(dados));
    }
    return responderJson(res, 404, { erro: 'Não encontrado.' });
  } catch (erro) {
    return responderJson(res, 500, { ok: false, motivo: `Erro no protótipo: ${erro.message}` });
  }
});

servidor.listen(PORTA, '127.0.0.1', () => {
  console.log(`Protótipo da fila: http://localhost:${PORTA} · WAHA: ${WAHA_URL} (sessão ${WAHA_SESSAO}) · ${ENTREGADORES.size} entregador(es) no .env`);
  if (!WAHA_API_KEY) console.warn('Aviso: WAHA_API_KEY está vazio; o WAHA vai recusar os envios.');
  if (!ENTREGADORES.size) console.warn('Aviso: ENTREGADORES está vazio; preencha no .env (Nome:55DDDNUMERO).');
});
