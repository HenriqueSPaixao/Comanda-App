  function coluna(p) {
    if (p.status === 'novo') return 'novos';
    if (p.status === 'preparo' || p.status === 'forno') return 'preparo';
    return p.status;
  }
  var COLUNAS = [
    { id: 'novos', titulo: 'Novos', dica: 'Na ordem da fila, de cima para baixo' },
    { id: 'preparo', titulo: 'Em preparo', dica: 'Na ordem da fila, de cima para baixo' },
    { id: 'pronto', titulo: 'Prontos', dica: 'Na ordem em que ficaram prontos' }
  ];

  function Tela() {
    var f = usarFila(['Gestor', 'Cozinha']);
    var novos = useRef(null);
    useEffect(function () { if (f.destaque && novos.current) novos.current.scrollTop = novos.current.scrollHeight; }, [f.destaque]);
    return h('div', { className: 'fq-tela' },
      h(Barra, { f: f, area: 'Cozinha' }),
      h(Aviso, { f: f, texto: 'A cozinha vê a fila, mas não muda a ordem nem o horário. O gestor pode liberar isso por usuário.' }),
      h('div', { className: 'fqa-colunas' }, COLUNAS.map(function (col) {
        var itens = f.pedidos.filter(function (p) { return coluna(p) === col.id; });
        return h('section', { key: col.id, className: 'fqa-coluna', 'aria-labelledby': 'fqa-' + col.id },
          h('h2', { id: 'fqa-' + col.id, className: 'fqa-titulo titulo-secao' }, col.titulo, h('span', { className: 'fq-contador numero' }, itens.length)),
          h('p', { className: 'fqa-dica legenda fq-suave' }, col.dica),
          h('div', { className: 'fqa-lista', ref: col.id === 'novos' ? novos : null }, itens.length
            ? itens.map(function (p) { return h(ItemFila, { key: p.numero, f: f, pedido: p, grupo: coluna, eixo: 'v' }); })
            : h('p', { className: 'corpo fq-suave' }, 'Nenhum pedido.')));
      })),
      h(Toast, { f: f }));
  }
