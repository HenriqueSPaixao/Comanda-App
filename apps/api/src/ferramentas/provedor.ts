import { lerConfiguracao } from '../comum/infra/configuracao';
import { criarBanco } from '../comum/infra/banco';
import { ControladorDoConsole } from '../modulos/plataforma/aplicacao/controlador-do-console';
import { Cifra } from '../modulos/plataforma/infra/cifra';
import { type BancoDeAcesso, RepositorioDeAcesso } from '../modulos/plataforma/infra/repositorio-de-acesso';
import { type BancoDoConsole, RepositorioDoConsole } from '../modulos/plataforma/infra/repositorio-do-console';

/**
 * Conta do console do provedor, pelo terminal do servidor (rodada 6, parte 2). Só quem acessa
 * o servidor cria ou redefine: não há "esqueci a senha" pela internet no console.
 *
 *   node dist/ferramentas/provedor.js criar <e-mail> <nome>
 *   node dist/ferramentas/provedor.js redefinir <e-mail>     (perdeu o celular ou a senha)
 *
 * A senha temporária aparece só neste terminal. No primeiro acesso, o console pede a senha
 * própria e liga o app autenticador.
 */
async function principal(): Promise<void> {
  const [acao, email, ...nome] = process.argv.slice(2);
  if ((acao !== 'criar' && acao !== 'redefinir') || !email || (acao === 'criar' && nome.length === 0)) {
    console.error('Uso: provedor.js criar <e-mail> <nome>  |  provedor.js redefinir <e-mail>');
    process.exit(2);
  }
  const config = lerConfiguracao();
  if (!config.chaveDoConsole) throw new Error('Defina CHAVE_DO_CONSOLE (32 bytes em base64) antes de usar o console.');
  const bancoConsole = criarBanco<BancoDoConsole>(config, 'mod_plataforma');
  const bancoAcesso = criarBanco<BancoDeAcesso>(config, 'mod_plataforma');
  try {
    const console_ = new ControladorDoConsole(new RepositorioDoConsole(bancoConsole, new Cifra(config.chaveDoConsole)), new RepositorioDeAcesso(bancoAcesso), {
      dominioDaPlataforma: config.dominioDaPlataforma,
    });
    const { senhaTemporaria } = acao === 'criar' ? await console_.criarProvedor(nome.join(' '), email) : await console_.redefinirProvedor(email);
    console.log(`Senha temporária de ${email}: ${senhaTemporaria}`);
    console.log(`Entre em https://console.${config.dominioDaPlataforma} e configure o app autenticador.`);
  } finally {
    await Promise.all([bancoConsole.destroy(), bancoAcesso.destroy()]);
  }
}

principal().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
