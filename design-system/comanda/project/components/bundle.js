/* @ds-bundle: {"format":4,"namespace":"ComandaPainel","components":[{"name":"Botao"},{"name":"SeloStatus"},{"name":"Cronometro"},{"name":"TicketPedido"},{"name":"ConferenciaPix"}]} */
(function () {
  'use strict';
  var React = window.React;
  var h = React.createElement;
  var useState = React.useState;
  var useEffect = React.useEffect;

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

  function formatarTempo(segundos) {
    var s = Math.max(0, Math.floor(segundos));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  var CAMINHOS = {
    check: ['M20 6 9 17l-5-5'],
    x: ['M18 6 6 18', 'm6 6 12 12'],
    alerta: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01'],
    relogio: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 6v6l4 2'],
    chama: ['M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'],
    sino: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
    moto: ['M5.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M18.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z', 'M12 17.5V14l-3-3 4-3 2 3h2'],
    sacola: ['M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z', 'M3 6h18', 'M16 10a4 4 0 0 1-8 0'],
    recibo: ['M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z', 'M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8', 'M12 17.5v-11']
  };

  function Icone(props) {
    var caminhos = CAMINHOS[props.nome] || [];
    return h('svg', {
      className: cx('cp-icone', props.className),
      viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
      strokeWidth: props.espessura || 2, strokeLinecap: 'round', strokeLinejoin: 'round',
      'aria-hidden': 'true', focusable: 'false'
    }, caminhos.map(function (d, i) { return h('path', { key: i, d: d }); }));
  }

  function Botao(props) {
    var variante = props.variante || 'primario';
    var cozinha = props.tamanho === 'cozinha';
    var resto = omitir(props, ['variante', 'tamanho', 'bloco', 'icone', 'className', 'children']);
    return h('button', Object.assign({ type: 'button' }, resto, {
      className: cx('cp-botao', 'cp-botao--' + variante, cozinha && 'cp-botao--cozinha', props.bloco && 'cp-botao--bloco',
        cozinha ? 'kds-acao' : 'corpo-forte', props.className)
    }), props.icone ? h(Icone, { nome: props.icone }) : null, props.children);
  }

  var STATUS = {
    novo: { rotulo: 'Novo', icone: 'sino', tom: 'novo' },
    preparo: { rotulo: 'Em preparo', icone: 'relogio', tom: 'andamento' },
    forno: { rotulo: 'No forno', icone: 'chama', tom: 'andamento' },
    pronto: { rotulo: 'Pronto', icone: 'check', tom: 'pronto' },
    atrasado: { rotulo: 'Atrasado', icone: 'alerta', tom: 'atrasado' },
    conferir: { rotulo: 'Conferir Pix', icone: 'recibo', tom: 'atencao' }
  };

  function SeloStatus(props) {
    var s = STATUS[props.status] || STATUS.novo;
    return h('span', { className: cx('cp-selo', 'cp-selo--' + s.tom, 'rotulo', props.className) },
      h(Icone, { nome: s.icone }), props.children || s.rotulo);
  }

  function estadoDoTempo(segundos, slaMinutos) {
    var sla = (slaMinutos || 0) * 60;
    if (!sla) return 'normal';
    if (segundos >= sla) return 'atrasado';
    if (segundos >= sla * 0.8) return 'atencao';
    return 'normal';
  }

  function Cronometro(props) {
    var agora = useState(Date.now());
    useEffect(function () {
      if (!props.inicio) return undefined;
      var id = setInterval(function () { agora[1](Date.now()); }, 1000);
      return function () { clearInterval(id); };
    }, [props.inicio]);
    var segundos = props.inicio ? (agora[0] - props.inicio) / 1000 : (props.segundos || 0);
    var estado = estadoDoTempo(segundos, props.slaMinutos);
    var sufixo = estado === 'atrasado' ? ', atrasado' : estado === 'atencao' ? ', perto do limite' : '';
    return h('span', {
      className: cx('cp-cronometro', 'cp-cronometro--' + estado, 'cronometro', props.className),
      role: 'timer', 'aria-label': 'Tempo desde o pedido: ' + formatarTempo(segundos) + sufixo
    }, h(Icone, { nome: estado === 'normal' ? 'relogio' : 'alerta' }), formatarTempo(segundos));
  }

  function TicketPedido(props) {
    var segundos = props.segundos || 0;
    var status = props.status || 'novo';
    var tempo = status === 'pronto' ? 'normal' : estadoDoTempo(segundos, props.slaMinutos);
    var tom = tempo === 'atrasado' ? 'atrasado' : tempo === 'atencao' ? 'atencao' : (STATUS[status] || STATUS.novo).tom;
    var exibido = STATUS[tempo === 'atrasado' ? 'atrasado' : status] || STATUS.novo;
    var retirada = props.tipo === 'Retirada';
    return h('article', { className: cx('cp-ticket', 'cp-ticket--' + tom, props.className), 'aria-label': 'Pedido ' + props.numero },
      h('header', { className: 'cp-ticket__cab' },
        h('div', { className: 'cp-ticket__linha' },
          h('span', { className: 'cp-ticket__numero numero-pedido' }, '#' + props.numero),
          h(Cronometro, { segundos: segundos, slaMinutos: status === 'pronto' ? 0 : props.slaMinutos })),
        h('div', { className: 'cp-ticket__linha rotulo' },
          h('span', { className: 'cp-ticket__meta' }, h(Icone, { nome: retirada ? 'sacola' : 'moto' }),
            (retirada ? 'Retirada' : 'Entrega') + (props.hora ? ' · ' + props.hora : '')),
          h('span', { className: 'cp-ticket__meta' }, h(Icone, { nome: exibido.icone }), exibido.rotulo))),
      h('ul', { className: 'cp-ticket__itens' }, (props.itens || []).map(function (it, i) {
        return h('li', { key: i, className: 'cp-ticket__item' },
          h('span', { className: 'cp-ticket__qtd numero' }, (it.qtd || 1) + '×'),
          h('div', { className: 'cp-ticket__texto' },
            h('span', { className: 'cp-ticket__nome kds-item' }, it.nome),
            (it.detalhes || []).length ? h('span', { className: 'cp-ticket__detalhe kds-detalhe' }, it.detalhes.join(' · ')) : null));
      })),
      props.observacao ? h('p', { className: 'cp-ticket__obs kds-detalhe' },
        h(Icone, { nome: 'alerta' }), h('span', null, h('strong', null, 'Obs.: '), props.observacao)) : null,
      props.acao ? h('div', { className: 'cp-ticket__rodape' },
        h(Botao, { tamanho: 'cozinha', bloco: true, variante: props.acao.variante || 'primario', onClick: props.acao.onClick }, props.acao.rotulo)) : null);
  }

  function ConferenciaPix(props) {
    return h('article', { className: cx('cp-pix', props.className), 'aria-label': 'Conferir Pix do pedido ' + props.numero },
      h('div', { className: 'cp-pix__cab' },
        h('div', { className: 'cp-pix__quem' },
          h('span', { className: 'numero-pedido' }, '#' + props.numero),
          props.cliente ? h('span', { className: 'cp-pix__cliente corpo' }, props.cliente) : null),
        h(SeloStatus, { status: 'conferir' })),
      h('div', { className: 'cp-pix__corpo' },
        h('button', { type: 'button', className: 'cp-pix__comprovante', onClick: props.onVerComprovante },
          props.comprovante
            ? h('img', { src: props.comprovante, alt: 'Comprovante enviado pelo cliente' })
            : h('span', { className: 'cp-pix__vazio' }, h(Icone, { nome: 'recibo', espessura: 1.5 }), h('span', { className: 'legenda' }, 'Ver comprovante'))),
        h('dl', { className: 'cp-pix__dados' },
          h('div', null, h('dt', { className: 'legenda' }, 'Valor do pedido'), h('dd', { className: 'valor' }, formatarPreco(props.valor || 0))),
          props.enviadoEm ? h('div', null, h('dt', { className: 'legenda' }, 'Comprovante enviado'), h('dd', { className: 'corpo' }, props.enviadoEm)) : null)),
      h('p', { className: 'cp-pix__dica rotulo' }, 'Confira no extrato do banco o valor, a data e quem recebeu. Só então confirme.'),
      h('div', { className: 'cp-pix__acoes' },
        h(Botao, { variante: 'perigo', onClick: props.onRecusar }, 'Recusar'),
        h(Botao, { variante: 'primario', icone: 'check', onClick: props.onConfirmar }, 'Confirmar pagamento')));
  }

  window.ComandaPainel = Object.assign(window.ComandaPainel || {}, {
    Botao: Botao,
    SeloStatus: SeloStatus,
    Cronometro: Cronometro,
    TicketPedido: TicketPedido,
    ConferenciaPix: ConferenciaPix,
    Icone: Icone,
    formatarPreco: formatarPreco,
    formatarTempo: formatarTempo
  });
})();
