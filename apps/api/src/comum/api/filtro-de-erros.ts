import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import type { Response } from 'express';
import { ErroDeDominio } from '../dominio/erro-de-dominio';
import { ConflitoDeVersao, ErroDeEntrada, NaoEncontrado, ServicoExternoIndisponivel } from '../infra/erros';

/** Traduz os erros do sistema em respostas HTTP com código estável e mensagem para pessoas. */
@Catch()
export class FiltroDeErros implements ExceptionFilter {
  catch(erro: unknown, host: ArgumentsHost): void {
    const resposta = host.switchToHttp().getResponse<Response>();
    if (erro instanceof ErroDeDominio) {
      resposta.status(422).json({ codigo: erro.codigo, mensagem: erro.message });
    } else if (erro instanceof ErroDeEntrada) {
      resposta.status(400).json({ codigo: 'ENTRADA_INVALIDA', campo: erro.campo, mensagem: erro.message });
    } else if (erro instanceof ConflitoDeVersao) {
      resposta.status(409).json({ codigo: 'CONFLITO', mensagem: erro.message });
    } else if (erro instanceof NaoEncontrado) {
      resposta.status(404).json({ codigo: erro.codigo, mensagem: erro.message });
    } else if (erro instanceof ServicoExternoIndisponivel) {
      resposta.status(503).json({ codigo: 'SERVICO_INDISPONIVEL', mensagem: erro.message });
    } else if (erro instanceof HttpException) {
      resposta.status(erro.getStatus()).json(erro.getResponse());
    } else {
      console.error(erro);
      resposta.status(500).json({ codigo: 'ERRO_INTERNO', mensagem: 'Algo deu errado. Tente de novo.' });
    }
  }
}
