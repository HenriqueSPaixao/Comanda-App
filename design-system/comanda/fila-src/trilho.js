  function CartaoPronto(p) {
    var f = p.f, ped = p.pedido, n = ped.numero, retirada = ped.tipo === 'Retirada';
    return h('article', { className: 'fqb-pronto', 'aria-label': 'Pedido ' + n + ' pronto' },
      h('div', { className: 'fqb-pronto__linha' },
        h('span', { className: 'numero-pedido' }, '#' + n),
        h(C.SeloStatus, { status: 'pronto' }, 'Pronto há ' + C.formatarTempo(f.agora - ped.prontoEm))),
      h('div', { className: 'fqb-pronto__linha rotulo' },
        h('span', { className: 'fqb-meta' }, h(C.Icone, { nome: retirada ? 'sacola' : 'moto' }), (retirada ? 'Retirada' : 'Entrega') + ' · ' + ped.cliente)),
      h(C.Botao, { variante: 'secundario', bloco: true, onClick: function () { f.avancar(n); } }, retirada ? 'Entregar no balcão' : 'Despachar'));
  }

  function Tela() {
    var f = usarFila(['Gestor', 'Cozinha']);
    var trilho = useRef(null);
    useEffect(function () { if (f.destaque && trilho.current) trilho.current.scrollLeft = trilho.current.scrollWidth; }, [f.destaque]);
    var prontos = f.pedidos.filter(function (p) { return p.status === 'pronto'; });
    return h('div', { className: 'fq-tela' },
      h(Barra, { f: f, area: 'Cozinha' }),
      h(Aviso, { f: f, texto: 'A cozinha vê a fila, mas não muda a ordem nem o horário. O gestor pode liberar isso por usuário.' }),
      h('section', { className: 'fqb-fila', 'aria-labelledby': 'fqb-t-fila' },
        h('div', { className: 'fqb-cab' },
          h('h2', { id: 'fqb-t-fila', className: 'titulo-secao' }, 'Fila', h('span', { className: 'fq-contador numero' }, f.fila.length)),
          h('span', { className: 'rotulo fq-suave' }, 'O próximo é o da esquerda. Pedido novo entra no fim, à direita.')),
        h('div', { className: 'fqb-trilho' },
          h('div', { className: 'fqb-barra', 'aria-hidden': 'true' }),
          h('div', { className: 'fqb-tickets', ref: trilho }, f.fila.map(function (p) {
            return h('div', { key: p.numero, className: 'fqb-gancho' },
              h('span', { className: 'fqb-prendedor', 'aria-hidden': 'true' }),
              h(ItemFila, { f: f, pedido: p, grupo: grupoFila, eixo: 'h' }));
          })))),
      h('section', { className: 'fqb-prontos', 'aria-labelledby': 'fqb-t-prontos' },
        h('div', { className: 'fqb-cab' },
          h('h2', { id: 'fqb-t-prontos', className: 'titulo-secao' }, 'Prontos', h('span', { className: 'fq-contador numero' }, prontos.length)),
          h('span', { className: 'rotulo fq-suave' }, 'Esperando entregador ou cliente')),
        h('div', { className: 'fqb-prontos__lista' }, prontos.length
          ? prontos.map(function (p) { return h(CartaoPronto, { key: p.numero, f: f, pedido: p }); })
          : h('p', { className: 'corpo fq-suave' }, 'Nada pronto agora.'))),
      h(Toast, { f: f }));
  }
