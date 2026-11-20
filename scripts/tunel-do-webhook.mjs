// Túnel para testar o webhook do Pix do Mercado Pago no ambiente local.
//
// Abre um endereço https público (túnel rápido da Cloudflare, sem conta) que leva só
// ao webhook do Pix. Todo o resto responde 404: o ambiente local tem o painel sem
// login, e ele não pode ficar acessível pela internet.
//
// Uso: node scripts/tunel-do-webhook.mjs <id da loja>
// Precisa do cloudflared (variável CLOUDFLARED com o caminho do executável, ou no PATH)
// e do docker compose rodando (site na porta 8080).
// O endereço muda a cada execução: cadastre o novo no painel do Mercado Pago.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import http from 'node:http';

const idDaLoja = process.argv[2];
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idDaLoja ?? '')) {
  console.error('Uso: node scripts/tunel-do-webhook.mjs <id da loja (uuid)>');
  process.exit(1);
}

const PORTA_DO_FILTRO = 8081;
const CAMINHO_DO_WEBHOOK = new RegExp(`^/api/webhooks/pix/${idDaLoja}(\\?.*)?$`, 'i');

const filtro = http.createServer((req, res) => {
  if (req.method !== 'POST' || !CAMINHO_DO_WEBHOOK.test(req.url ?? '')) {
    res.writeHead(404).end();
    return;
  }
  const encaminhado = http.request(
    { host: '127.0.0.1', port: 8080, method: 'POST', path: req.url, headers: { ...req.headers, host: 'localhost' } },
    (resposta) => {
      console.log(`${new Date().toLocaleTimeString('pt-BR')} webhook recebido -> HTTP ${resposta.statusCode}`);
      res.writeHead(resposta.statusCode ?? 502, resposta.headers);
      resposta.pipe(res);
    },
  );
  encaminhado.on('error', () => res.writeHead(502).end());
  req.pipe(encaminhado);
});
filtro.listen(PORTA_DO_FILTRO, '127.0.0.1');

// No Windows, o winget instala nesta pasta; o terminal aberto antes da instalação
// (ou o do VS Code, até reiniciar) ainda não tem ela no PATH.
const INSTALADO_PELO_WINGET = 'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe';
const executavel =
  process.env.CLOUDFLARED ?? (process.platform === 'win32' && existsSync(INSTALADO_PELO_WINGET) ? INSTALADO_PELO_WINGET : 'cloudflared');

const tunel = spawn(executavel, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORTA_DO_FILTRO}`]);
tunel.on('error', (erro) => {
  console.error(`Não consegui abrir o cloudflared: ${erro.message}`);
  process.exit(1);
});
tunel.stderr.on('data', (dados) => {
  const endereco = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(dados))?.[0];
  if (endereco) {
    console.log('\nURL do webhook (painel do Mercado Pago > Configuração de Webhooks > Teste):');
    console.log(`${endereco}/api/webhooks/pix/${idDaLoja}\n`);
  }
});
const encerrar = () => {
  tunel.kill();
  filtro.close();
  process.exit(0);
};
process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);
