/* @ds-bundle: {"format":4,"namespace":"Comanda","components":[{"name":"Botao"},{"name":"Selo"},{"name":"AbasCategoria"},{"name":"TituloSecao"},{"name":"CardProduto"},{"name":"SeletorQuantidade"},{"name":"GrupoOpcoes"},{"name":"BarraCarrinho"},{"name":"CabecalhoLoja"}]} */
(function () {
  'use strict';
  var React = window.React;
  var h = React.createElement;
  var useState = React.useState;
  var useRef = React.useRef;

  function cx() {
    var out = [];
    for (var i = 0; i < arguments.length; i++) if (arguments[i]) out.push(arguments[i]);
    return out.join(' ');
  }

  function omitir(obj, chaves) {
    var o = {};
    for (var k in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, k) && chaves.indexOf(k) < 0) o[k] = obj[k];
    }
    return o;
  }

  var moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  function formatarPreco(valor) { return moeda.format(valor); }

  var CAMINHOS = {
    mais: ['M12 5v14', 'M5 12h14'],
    menos: ['M5 12h14'],
    sacola: ['M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z', 'M3 6h18', 'M16 10a4 4 0 0 1-8 0'],
    relogio: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 6v6l4 2'],
    moto: ['M5.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M18.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z', 'M12 17.5V14l-3-3 4-3 2 3h2'],
    recibo: ['M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z', 'M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8', 'M12 17.5v-11'],
    imagem: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z', 'M9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', 'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21']
  };

  function Icone(props) {
    var caminhos = CAMINHOS[props.nome] || [];
    return h('svg', {
      className: cx('cm-icone', props.className),
      viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
      strokeWidth: props.espessura || 2, strokeLinecap: 'round', strokeLinejoin: 'round',
      'aria-hidden': 'true', focusable: 'false'
    }, caminhos.map(function (d, i) { return h('path', { key: i, d: d }); }));
  }

  function Botao(props) {
    var variante = props.variante || 'primario';
    var resto = omitir(props, ['variante', 'bloco', 'icone', 'className', 'children']);
    return h('button', Object.assign({ type: 'button' }, resto, {
      className: cx('cm-botao', 'cm-botao--' + variante, props.bloco && 'cm-botao--bloco', 'botao', props.className)
    }), props.icone ? h(Icone, { nome: props.icone }) : null, props.children);
  }

  function Selo(props) {
    var tom = props.tom || 'neutro';
    return h('span', { className: cx('cm-selo', 'cm-selo--' + tom, 'legenda', props.className) },
      props.ponto ? h('span', { className: 'cm-selo__ponto', 'aria-hidden': 'true' }) : null,
      props.children);
  }

  function AbasCategoria(props) {
    var categorias = props.categorias || [];
    var estado = useState(props.ativa != null ? props.ativa : categorias[0]);
    var controlado = props.ativa != null && !!props.onSelecionar;
    var ativa = controlado ? props.ativa : estado[0];
    function selecionar(c) {
      estado[1](c);
      if (props.onSelecionar) props.onSelecionar(c);
    }
    return h('nav', {
      className: cx('cm-abas', props.fixas && 'cm-abas--fixas', props.className),
      'aria-label': props.rotulo || 'Categorias do cardápio'
    }, categorias.map(function (c) {
      return h('button', {
        key: c, type: 'button', className: 'cm-aba rotulo',
        'aria-pressed': c === ativa ? 'true' : 'false',
        onClick: function () { selecionar(c); }
      }, c);
    }));
  }

  function TituloSecao(props) {
    var precos = props.precos || [];
    return h('div', { className: cx('cm-titulo-secao', props.className), id: props.id },
      h('h2', { className: 'cm-titulo-secao__titulo titulo-2' }, props.titulo),
      precos.length ? h('dl', { className: 'cm-titulo-secao__precos' }, precos.map(function (p, i) {
        return h('div', { key: i, className: 'cm-titulo-secao__preco' },
          h('dt', { className: 'legenda' }, p.tamanho),
          h('dd', { className: 'rotulo' }, formatarPreco(p.preco)));
      })) : null,
      props.nota ? h('p', { className: 'cm-titulo-secao__nota corpo' }, props.nota) : null);
  }

  function CardProduto(props) {
    var esgotado = !!props.esgotado;
    var temFoto = !!props.imagem;
    var selos = esgotado ? [{ tom: 'neutro', texto: 'Esgotado' }] : (props.selos || []);
    var temPromo = props.precoAntigo != null && props.precoAntigo > props.preco;
    var botaoMais = esgotado ? null : h('button', {
      type: 'button', className: 'cm-produto__mais',
      'aria-label': 'Adicionar ' + props.nome,
      onClick: function (e) {
        e.stopPropagation();
        if (props.onAdicionar) props.onAdicionar();
      }
    }, h(Icone, { nome: 'mais', espessura: 2.5 }));
    return h('article', {
      className: cx('cm-produto', esgotado && 'cm-produto--esgotado', !temFoto && 'cm-produto--sem-foto', props.onAbrir && 'cm-produto--clicavel', props.className),
      onClick: esgotado ? undefined : props.onAbrir
    },
      h('div', { className: 'cm-produto__info' },
        selos.length ? h('div', { className: 'cm-produto__selos' }, selos.map(function (s, i) {
          return h(Selo, { key: i, tom: s.tom }, s.texto);
        })) : null,
        h('h3', { className: 'cm-produto__nome nome-item' }, props.nome),
        props.descricao ? h('p', { className: 'cm-produto__desc corpo' }, props.descricao) : null,
        h('div', { className: 'cm-produto__precos' },
          props.aPartirDe ? h('span', { className: 'cm-produto__apartir legenda' }, 'a partir de') : null,
          h('span', { className: cx('cm-produto__preco', 'preco', temPromo && 'cm-produto__preco--promo') }, formatarPreco(props.preco)),
          temPromo ? h('s', { className: 'cm-produto__antigo corpo' },
            h('span', { className: 'cm-sr' }, 'de '), formatarPreco(props.precoAntigo)) : null)),
      h('div', { className: 'cm-produto__midia' },
        temFoto
          ? h('img', { className: 'cm-produto__foto', src: props.imagem, alt: '', loading: 'lazy' })
          : h('div', { className: 'cm-produto__foto cm-produto__foto--vazia', 'aria-hidden': 'true' },
              h(Icone, { nome: 'imagem', espessura: 1.5 })),
        botaoMais));
  }

  function SeletorQuantidade(props) {
    var min = props.min != null ? props.min : 0;
    var max = props.max != null ? props.max : 99;
    var estado = useState(props.valor != null ? props.valor : min);
    var controlado = props.valor != null && !!props.onAlterar;
    var valor = controlado ? props.valor : estado[0];
    function mudar(v) {
      v = Math.max(min, Math.min(max, v));
      estado[1](v);
      if (props.onAlterar) props.onAlterar(v);
    }
    return h('div', {
      className: cx('cm-qtd', props.className), role: 'group',
      'aria-label': 'Quantidade' + (props.rotulo ? ' de ' + props.rotulo : '')
    },
      h('button', { type: 'button', 'aria-label': 'Diminuir', disabled: valor <= min, onClick: function () { mudar(valor - 1); } },
        h(Icone, { nome: 'menos', espessura: 2.5 })),
      h('span', { className: 'cm-qtd__valor nome-item', 'aria-live': 'polite' }, valor),
      h('button', { type: 'button', 'aria-label': 'Aumentar', disabled: valor >= max, onClick: function () { mudar(valor + 1); } },
        h(Icone, { nome: 'mais', espessura: 2.5 })));
  }

  var contadorGrupo = 0;
  function GrupoOpcoes(props) {
    var opcoes = props.opcoes || [];
    var nomeRef = useRef(null);
    if (nomeRef.current == null) nomeRef.current = 'cm-grupo-' + (++contadorGrupo);
    var estado = useState(props.selecionada != null ? props.selecionada : null);
    var controlado = props.selecionada !== undefined && !!props.onSelecionar;
    var sel = controlado ? props.selecionada : estado[0];
    function escolher(id) {
      estado[1](id);
      if (props.onSelecionar) props.onSelecionar(id);
    }
    return h('fieldset', { className: cx('cm-opcoes', props.className) },
      h('legend', { className: 'cm-opcoes__legenda' },
        h('span', { className: 'cm-opcoes__cab' },
          h('span', null,
            h('span', { className: 'cm-opcoes__titulo nome-item' }, props.titulo),
            props.descricao ? h('span', { className: 'cm-opcoes__sub legenda' }, props.descricao) : null),
          props.obrigatorio ? h(Selo, { tom: 'forte' }, 'Obrigatório') : null)),
      h('div', { className: 'cm-opcoes__lista' }, opcoes.map(function (o) {
        var valor = o.preco != null ? formatarPreco(o.preco) : (o.acrescimo ? '+ ' + formatarPreco(o.acrescimo) : '');
        return h('label', { key: o.id, className: 'cm-opcao' },
          h('input', {
            type: 'radio', className: 'cm-sr', name: nomeRef.current, value: o.id,
            checked: sel === o.id, onChange: function () { escolher(o.id); }
          }),
          h('span', { className: 'cm-opcao__radio', 'aria-hidden': 'true' }),
          h('span', { className: 'cm-opcao__texto' },
            h('span', { className: 'cm-opcao__nome rotulo' }, o.nome),
            o.detalhe ? h('span', { className: 'cm-opcao__detalhe legenda' }, o.detalhe) : null),
          valor ? h('span', { className: 'cm-opcao__preco rotulo' }, valor) : null);
      })));
  }

  function BarraCarrinho(props) {
    var q = props.quantidade || 0;
    if (q <= 0) return null;
    return h('button', { type: 'button', className: cx('cm-carrinho', props.className), onClick: props.onAbrir },
      h('span', { className: 'cm-carrinho__icone' },
        h(Icone, { nome: 'sacola' }),
        h('span', { className: 'cm-carrinho__qtd legenda' }, q,
          h('span', { className: 'cm-sr' }, q === 1 ? ' item' : ' itens'))),
      h('span', { className: 'cm-carrinho__rotulo botao' }, props.rotulo || 'Ver sacola'),
      h('span', { className: 'cm-carrinho__total preco' }, formatarPreco(props.total || 0)));
  }

  function CabecalhoLoja(props) {
    var aberto = props.aberto !== false;
    return h('header', { className: cx('cm-loja', props.className) },
      h('div', {
        className: 'cm-loja__capa',
        style: props.capa ? { backgroundImage: 'url("' + props.capa + '")' } : undefined
      }, props.logo
        ? h('img', { className: 'cm-loja__logo', src: props.logo, alt: props.nome || '' })
        : h('span', { className: 'cm-loja__nome titulo-2' }, props.nome)),
      h('div', { className: 'cm-loja__info' },
        h('div', { className: 'cm-loja__status rotulo' },
          aberto ? h(Selo, { tom: 'sucesso', ponto: true }, 'Aberto agora') : h(Selo, { tom: 'neutro', ponto: true }, 'Fechado'),
          props.horario ? h('span', null, props.horario) : null),
        h('div', { className: 'cm-loja__meta rotulo' },
          props.tempoEntrega ? h('span', null, h(Icone, { nome: 'relogio' }), props.tempoEntrega) : null,
          props.taxaEntrega != null ? h('span', null, h(Icone, { nome: 'moto' }),
            props.taxaEntrega === 0 ? 'Entrega grátis' : 'Entrega a partir de ' + formatarPreco(props.taxaEntrega)) : null,
          props.pedidoMinimo ? h('span', null, h(Icone, { nome: 'recibo' }), 'Mínimo ' + formatarPreco(props.pedidoMinimo)) : null)));
  }

  window.Comanda = Object.assign(window.Comanda || {}, {
    Botao: Botao,
    Selo: Selo,
    AbasCategoria: AbasCategoria,
    TituloSecao: TituloSecao,
    CardProduto: CardProduto,
    SeletorQuantidade: SeletorQuantidade,
    GrupoOpcoes: GrupoOpcoes,
    BarraCarrinho: BarraCarrinho,
    CabecalhoLoja: CabecalhoLoja,
    Icone: Icone,
    formatarPreco: formatarPreco
  });
})();
