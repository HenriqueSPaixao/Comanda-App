  function ativoNoPainel(p) { return p.status !== 'rota' && p.status !== 'entregue'; }
  var FILTROS = [
    { id: 'todos', rotulo: 'Todos', teste: ativoNoPainel },
    { id: 'novo', rotulo: 'Novos', teste: function (p) { return p.status === 'novo'; } },
    { id: 'andamento', rotulo: 'Em preparo', teste: function (p) { return p.status === 'preparo' || p.status === 'forno'; } },
    { id: 'pronto', rotulo: 'Prontos', teste: function (p) { return p.status === 'pronto'; } },
    { id: 'rota', rotulo: 'Em rota', teste: function (p) { return p.status === 'rota'; } }
  ];
  function codigo(n) { return (n * 7919).toString(36).toUpperCase(); }

  // Integração opcional: o protótipo local (prototipo/envio-entregador) define window.ComandaEnvio
  // com { entregadores, status(), enviar({ numero, entregador, mensagem }) }. Sem ela, o card só simula.
  var ENVIO = window.ComandaEnvio || null;
  var NOMES = ENVIO && ENVIO.entregadores && ENVIO.entregadores.length ? ENVIO.entregadores : ENTREGADORES;

  function Selo(p) {
    var ped = p.pedido;
    if (ped.status === 'rota') return h('span', { className: 'cp-selo cp-selo--andamento rotulo' }, h(C.Icone, { nome: 'moto' }), 'Em rota');
    if (ped.status === 'entregue') return h('span', { className: 'cp-selo cp-selo--andamento rotulo' }, h(C.Icone, { nome: 'check' }), 'Entregue');
    var atrasado = ped.status !== 'pronto' && p.f.agora - ped.chegou >= SLA * 60;
    return h(C.SeloStatus, { status: atrasado ? 'atrasado' : ped.status });
  }

  function Linha(p) {
    var f = p.f, ped = p.pedido, n = ped.numero, pos = f.posicao(n), arrastavel = f.pode && pos > 0;
    var fora = ped.status === 'rota' || ped.status === 'entregue';
    return h('li', Object.assign({
      id: 'fqc-l-' + n, role: 'option', 'aria-selected': p.selecionado,
      className: cx('fqc-linha', p.selecionado && 'is-sel', f.destaque === n && 'fq-chegou', f.classeDnd(n)),
      onClick: function () { p.onSelecionar(n); }
    }, f.dnd(n, grupoFila, arrastavel)),
      h('span', { className: 'fqc-alca fq-suave' }, arrastavel ? h(Alca) : null),
      h('span', { className: 'fqc-pos numero' }, pos ? pos + 'º' : ''),
      h('span', { className: 'fqc-pedido' },
        h('span', { className: 'corpo-forte numero' }, '#' + n),
        h('span', { className: 'fqc-sub legenda fq-suave' }, h(C.Icone, { nome: ped.tipo === 'Retirada' ? 'sacola' : 'moto' }), CANAL[ped.canal])),
      h('span', { className: 'fqc-resumo' },
        h('span', { className: 'corpo-forte' }, ped.cliente + ' · ' + bairro(ped)),
        h('span', { className: 'legenda fq-suave' }, itensTexto(ped))),
      h('span', { className: 'fqc-status' },
        h(Selo, { f: f, pedido: ped }),
        fora
          ? h('span', { className: 'legenda fq-suave' }, ped.entregador ? 'com ' + ped.entregador : 'saiu ' + hhmm(ped.saiuEm))
          : h(C.Cronometro, { segundos: f.agora - ped.chegou, slaMinutos: ped.status === 'pronto' ? 0 : SLA })),
      h('span', { className: 'fqc-prev' },
        h('span', { className: 'numero' }, hhmm(ped.previsao)),
        ped.manual ? h('span', { className: 'fq-ajustado legenda' }, 'ajustado') : h('span', { className: 'legenda fq-suave' }, ped.tipo === 'Entrega' ? 'entrega' : 'retirada')),
      h('span', { className: 'fqc-total numero' }, C.formatarPreco(ped.total)));
  }

  function Envio(p) {
    var f = p.f, ped = p.pedido, n = ped.numero, quem = p.envio.quem;
    var cx_ = useState(ENVIO ? 'verificando' : null), conexao = cx_[0];
    var en = useState(false), enviando = en[0];
    var fl = useState(null), falha = fl[0];
    useEffect(function () {
      if (!ENVIO) return undefined;
      var vivo = true;
      ENVIO.status().then(function (r) { if (vivo) cx_[1](r && r.conectado ? 'conectado' : 'desconectado'); }, function () { if (vivo) cx_[1]('desconectado'); });
      return function () { vivo = false; };
    }, []);

    var linkEntrega = ENVIO ? (ENVIO.linkEntrega ? ENVIO.linkEntrega(n) : null) : 'forneria.comanda.app/e/' + codigo(n);
    var msg = [
      'Forneria Guadalupe · Entrega #' + n,
      ped.cliente,
      ped.endereco,
      itensTexto(ped),
      cobrancaTexto(ped),
      linkEntrega ? 'Confirmar saída e entrega: ' + linkEntrega : null
    ].filter(Boolean).join('\n');
    var legenda = !ENVIO ? 'Mensagem que sai pelo WhatsApp da loja (link wa.me, sem custo)'
      : conexao === 'conectado' ? 'Envio automático pelo WAHA, do número conectado'
      : conexao === 'verificando' ? 'Verificando a conexão do WhatsApp…'
      : 'WAHA desconectado: o envio vai cair no link do WhatsApp';

    function escolher(nome) { fl[1](null); p.setEnvio({ numero: n, quem: nome }); }
    function enviar() {
      if (!ENVIO) { f.despachar(n, quem); p.setEnvio(null); return; }
      en[1](true);
      ENVIO.enviar({ numero: n, entregador: quem, mensagem: msg }).then(function (r) {
        en[1](false);
        if (r && r.ok) {
          f.despachar(n, quem, 'Enviado pelo WhatsApp para ' + quem + '. O pedido #' + n + ' está em rota.', 'Enviado pelo WAHA ao WhatsApp de ' + quem);
          p.setEnvio(null);
        } else if (r && r.link) {
          fl[1]({ motivo: r.motivo || 'O envio automático falhou.', link: r.link });
        } else {
          f.avisar((r && r.motivo) || 'Não deu para enviar. Tente de novo.');
        }
      });
    }

    return h('div', { className: 'fqc-envio' },
      h('span', { className: 'rotulo', id: 'fqc-quem' }, 'Para qual entregador?'),
      h('div', { className: 'fq-segmento', role: 'group', 'aria-labelledby': 'fqc-quem' }, NOMES.map(function (nome) {
        var ativo = quem === nome;
        return h('button', { key: nome, type: 'button', className: cx('fq-segmento__op', 'rotulo', ativo && 'is-ativo'), 'aria-pressed': ativo, onClick: function () { escolher(nome); } }, nome);
      })),
      h('span', { className: 'legenda fq-suave' }, legenda),
      h('pre', { className: 'fqc-msg corpo' }, msg),
      falha ? h('p', { className: 'fqc-obs rotulo', role: 'alert' }, falha.motivo + ' Envie pelo link: o pedido sai como "em rota" do mesmo jeito.') : null,
      h('div', { className: 'fqc-bloco__linha fqc-fim' },
        h(C.Botao, { variante: 'fantasma', onClick: function () { p.setEnvio(null); } }, 'Cancelar'),
        falha
          ? h('a', { className: 'cp-botao cp-botao--primario corpo-forte fqc-link-botao', href: falha.link, target: '_blank', rel: 'noopener',
              onClick: function () { f.despachar(n, quem, 'Abri o WhatsApp pelo link para ' + quem + '. O pedido #' + n + ' está em rota.', 'Enviado pelo link ao WhatsApp de ' + quem + ' (envio automático falhou)'); p.setEnvio(null); } }, 'Abrir WhatsApp pelo link')
          : h(C.Botao, { variante: 'primario', disabled: !quem || enviando, onClick: enviar }, ENVIO ? (enviando ? 'Enviando…' : 'Enviar pelo WhatsApp') : 'Abrir WhatsApp')));
  }

  function Detalhe(p) {
    var f = p.f, ped = p.pedido;
    if (!ped) return h('aside', { className: 'fqc-detalhe', 'aria-label': 'Detalhe do pedido' }, h('p', { className: 'corpo fq-suave' }, 'Escolha um pedido na lista.'));
    var n = ped.numero, pos = f.posicao(n), ativo = naFila(ped), acao;
    var historico = f.log.filter(function (e) { return e.numero === n; }).sort(function (a, b) { return a.seg - b.seg; });
    if (ativo) {
      acao = h(C.Botao, { bloco: true, onClick: function () { f.avancar(n); } }, acaoDe(ped).rotulo);
    } else if (ped.status === 'pronto' && ped.tipo === 'Retirada') {
      acao = h(C.Botao, { bloco: true, onClick: function () { f.avancar(n); } }, 'Entregar no balcão');
    } else if (ped.status === 'pronto') {
      acao = p.envio && p.envio.numero === n
        ? h(Envio, { f: f, pedido: ped, envio: p.envio, setEnvio: p.setEnvio })
        : h(C.Botao, { bloco: true, icone: 'moto', onClick: function () { p.setEnvio({ numero: n, quem: null }); } }, 'Enviar ao entregador');
    } else {
      acao = h('p', { className: 'corpo fq-suave fqc-sem-margem' }, ped.status === 'rota'
        ? 'Saiu às ' + hhmm(ped.saiuEm) + ' com ' + (ped.entregador || 'o entregador') + '. Ele confirma a entrega pelo link que recebeu.'
        : 'Entregue no balcão às ' + hhmm(ped.saiuEm) + '.');
    }
    return h('aside', { className: 'fqc-detalhe', 'aria-label': 'Pedido #' + n },
      h('div', { className: 'fqc-det-cab' },
        h('span', { className: 'numero-pedido' }, '#' + n),
        h(Selo, { f: f, pedido: ped })),
      h('p', { className: 'rotulo fq-suave fqc-sem-margem' }, maiuscula(ENTRADA[ped.canal]) + ' às ' + ped.hora + ' · ' + ped.tipo),
      ativo ? h('section', { className: 'fqc-bloco' },
        h('h3', { className: 'rotulo fq-suave' }, 'Posição na fila'),
        h('div', { className: 'fqc-bloco__linha' },
          h('span', { className: 'valor' }, pos + 'º'),
          h('span', { className: 'corpo fq-suave fqc-cresce' }, 'de ' + f.fila.length),
          f.pode ? h(Frag, null,
            h(C.Botao, { variante: 'secundario', disabled: !f.podeMover(n, -1, grupoFila), onClick: function () { f.mover(n, -1, grupoFila); } }, h(Frag, null, h(Seta, { dir: 'cima' }), 'Subir')),
            h(C.Botao, { variante: 'secundario', disabled: !f.podeMover(n, 1, grupoFila), onClick: function () { f.mover(n, 1, grupoFila); } }, h(Frag, null, h(Seta, { dir: 'baixo' }), 'Descer'))) : null),
        f.pode ? null : h('p', { className: 'legenda fq-suave fqc-sem-margem' }, 'Só quem tem permissão muda a ordem.')) : null,
      h('section', { className: 'fqc-bloco' },
        h('h3', { className: 'rotulo fq-suave' }, ped.tipo === 'Entrega' ? 'Entregar até' : 'Retirada às'),
        h('div', { className: 'fqc-bloco__linha' },
          h('span', { className: 'valor' }, hhmm(ped.previsao)),
          h('span', { className: 'fqc-cresce' }),
          f.pode && ativo ? h(Frag, null,
            h(C.Botao, { variante: 'secundario', onClick: function () { f.ajustar(n, -5); } }, '−5 min'),
            h(C.Botao, { variante: 'secundario', onClick: function () { f.ajustar(n, 5); } }, '+5 min')) : null),
        h('p', { className: 'legenda fq-suave fqc-sem-margem' }, ped.manual
          ? 'Ajustado à mão: o sistema não recalcula. O cliente vê este horário.'
          : 'Calculado: preparo ' + SLA + ' min' + (ped.tipo === 'Entrega' ? ' + entrega ' + DESLOCAMENTO + ' min' : '') + '.')),
      h('section', { className: 'fqc-bloco' },
        h('h3', { className: 'rotulo fq-suave' }, 'Itens'),
        h('ul', { className: 'fqc-itens' }, ped.itens.map(function (it, i) {
          return h('li', { key: i, className: 'fqc-item' },
            h('span', { className: 'numero fq-suave' }, it.qtd + '×'),
            h('span', { className: 'fqc-item__texto' },
              h('span', { className: 'corpo-forte' }, it.nome),
              it.detalhes ? h('span', { className: 'legenda fq-suave' }, it.detalhes.join(' · ')) : null));
        })),
        ped.observacao ? h('p', { className: 'fqc-obs rotulo' }, h('strong', null, 'Obs.: '), ped.observacao) : null),
      h('section', { className: 'fqc-bloco' },
        h('h3', { className: 'rotulo fq-suave' }, 'Cliente e pagamento'),
        h('span', { className: 'corpo-forte' }, ped.cliente),
        h('span', { className: 'corpo' }, ped.endereco || 'Retira no balcão'),
        h('div', { className: 'fqc-bloco__linha' },
          h('span', { className: 'corpo fqc-cresce' }, pagamentoTexto(ped)),
          h('span', { className: 'valor' }, C.formatarPreco(ped.total)))),
      h('section', { className: 'fqc-bloco' }, acao),
      h('section', { className: 'fqc-bloco' },
        h('h3', { className: 'rotulo fq-suave' }, 'Histórico'),
        h('ol', { className: 'fqc-historico' }, historico.map(function (e, i) {
          return h('li', { key: i }, h('span', { className: 'numero fq-suave' }, hhmm(e.seg)), h('span', { className: 'rotulo' }, e.texto));
        }))));
  }

  function Tela() {
    var f = usarFila(['Gestor', 'Atendente']);
    var sel = useState(1048), selecionado = sel[0];
    var fl = useState('todos'), filtro = fl[0];
    var ev = useState(null);
    var rolagem = useRef(null);
    useEffect(function () {
      if (!f.destaque) return;
      sel[1](f.destaque);
      ev[1](null);
      var el = rolagem.current && rolagem.current.querySelector('#fqc-l-' + f.destaque);
      if (el) rolagem.current.scrollTop = el.offsetTop - rolagem.current.offsetTop - 120;
    }, [f.destaque]);

    var atual = FILTROS.filter(function (x) { return x.id === filtro; })[0];
    var secoes = filtro === 'todos'
      ? [{ titulo: 'Na fila', itens: f.fila }, { titulo: 'Prontos para sair', itens: f.pedidos.filter(FILTROS[3].teste) }]
      : [{ titulo: atual.rotulo, itens: f.pedidos.filter(atual.teste) }];
    var visiveis = secoes.reduce(function (a, s) { return a.concat(s.itens); }, []);

    function escolher(n) { sel[1](n); ev[1](null); }
    function teclas(e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      var dir = e.key === 'ArrowDown' ? 1 : -1;
      if (e.altKey) { f.mover(selecionado, dir, grupoFila); return; }
      var i = -1;
      visiveis.forEach(function (p, k) { if (p.numero === selecionado) i = k; });
      var alvo = visiveis[Math.min(visiveis.length - 1, Math.max(0, i + dir))];
      if (alvo) escolher(alvo.numero);
    }

    return h('div', { className: 'fq-tela' },
      h(Barra, { f: f, area: 'Painel' }),
      h(Aviso, { f: f, texto: 'Este atendente não tem permissão para mudar a ordem nem o horário. O gestor pode liberar isso por usuário.' }),
      h('div', { className: 'fqc-corpo' },
        h('div', { className: 'fqc-principal' },
          h('div', { className: 'fqc-filtros', role: 'group', 'aria-label': 'Filtrar pedidos' }, FILTROS.map(function (x) {
            var ativo = filtro === x.id;
            return h('button', { key: x.id, type: 'button', className: cx('fqc-filtro', 'rotulo', ativo && 'is-ativo'), 'aria-pressed': ativo, onClick: function () { fl[1](x.id); } },
              x.rotulo, h('span', { className: 'numero' }, f.pedidos.filter(x.teste).length));
          })),
          h('div', { className: 'fqc-rolagem', ref: rolagem }, secoes.map(function (s) {
            var temSel = s.itens.some(function (p) { return p.numero === selecionado; });
            return h('section', { key: s.titulo, className: 'fqc-secao' },
              h('h2', { className: 'fqc-secao__titulo titulo-secao' }, s.titulo, h('span', { className: 'fq-contador numero' }, s.itens.length)),
              s.itens.length
                ? h('ul', { className: 'fqc-lista', role: 'listbox', 'aria-label': s.titulo, tabIndex: 0, 'aria-activedescendant': temSel ? 'fqc-l-' + selecionado : undefined, onKeyDown: teclas },
                    s.itens.map(function (p) { return h(Linha, { key: p.numero, f: f, pedido: p, selecionado: p.numero === selecionado, onSelecionar: escolher }); }))
                : h('p', { className: 'corpo fq-suave' }, 'Nenhum pedido aqui.'));
          })),
          f.pode ? h('p', { className: 'legenda fq-suave fqc-rodape' }, 'Arraste pela alça ou use Alt + ↑ ↓ para mudar a ordem. As setas ↑ ↓ escolhem o pedido.') : null),
        h(Detalhe, { f: f, pedido: f.achar(selecionado), envio: ev[0], setEnvio: ev[1] })),
      h(Toast, { f: f }));
  }
