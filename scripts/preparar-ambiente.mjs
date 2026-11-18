// Cria o .env a partir do .env.example, preenchendo as senhas vazias com valores
// aleatórios. Não sobrescreve um .env que já existe.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const destino = '.env';
if (existsSync(destino)) {
  console.log('.env já existe: nada foi alterado.');
  process.exit(0);
}

const modelo = readFileSync('.env.example', 'utf8');
const preenchido = modelo.replace(/^((?:SENHA_[A-Z_]+|POSTGRES_PASSWORD)=)$/gm, (_, chave) => chave + randomBytes(24).toString('hex'));
writeFileSync(destino, preenchido, { encoding: 'utf8', mode: 0o600 });
console.log('.env criado com senhas aleatórias (fica só na sua máquina).');
