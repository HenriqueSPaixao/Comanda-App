  var C = window.ComandaPainel, h = React.createElement, Frag = React.Fragment;
  var useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  var SLA = 25, DESLOCAMENTO = 20;
  var INICIO = (19 * 60 + 54) * 60;

  function cx() { var o = []; for (var i = 0; i < arguments.length; i++) if (arguments[i]) o.push(arguments[i]); return o.join(' '); }
  function hhmm(seg) { var m = Math.floor(seg / 60) % 1440, hh = Math.floor(m / 60), mm = m % 60; return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm; }
  function aSeg(hora) { var p = hora.split(':'); return (Number(p[0]) * 60 + Number(p[1])) * 60; }
  function maiuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  var CANAL = { Site: 'Site', WhatsApp: 'WhatsApp', iFood: 'iFood', Manual: 'Manual' };
  var ENTRADA = { Site: 'entrou pelo site', WhatsApp: 'entrou pelo atendimento do WhatsApp', iFood: 'entrou pelo iFood', Manual: 'foi lançado à mão no painel' };
  var PROXIMO = { novo: 'preparo', preparo: 'forno', forno: 'pronto' };
  var ENTREGADORES = ['Carlos', 'Jéssica', 'Diego'];

  function naFila(p) { return p.status === 'novo' || p.status === 'preparo' || p.status === 'forno'; }
  function grupoFila(p) { return naFila(p) ? 'fila' : p.status; }
  function previsaoPadrao(chegou, tipo) { return chegou + (SLA + (tipo === 'Entrega' ? DESLOCAMENTO : 0)) * 60; }

  function acaoDe(p) {
    if (p.status === 'novo') return { rotulo: 'Iniciar preparo' };
    if (p.status === 'preparo') return { rotulo: 'Levar ao forno', variante: 'secundario' };
    if (p.status === 'forno') return { rotulo: 'Marcar como pronto' };
    if (p.status === 'pronto') return { rotulo: p.tipo === 'Retirada' ? 'Entregar no balcão' : 'Despachar', variante: 'secundario' };
    return null;
  }

  function pedido(numero, hora, canal, tipo, status, itens, extra) {
    var chegou = aSeg(hora);
    return Object.assign({ numero: numero, hora: hora, chegou: chegou, canal: canal, tipo: tipo, status: status, itens: itens, previsao: previsaoPadrao(chegou, tipo), manual: false }, extra || {});
  }

  function pagamentoTexto(p) {
    var g = p.pagamento || {};
    if (g.forma === 'Pix') return 'Pix pago';
    if (g.forma === 'iFood') return 'Pago no iFood';
    if (g.forma === 'Balcao') return 'Paga na retirada';
    return 'Dinheiro · ' + (g.troco ? 'troco para ' + C.formatarPreco(g.troco) : 'sem troco');
  }
  function cobrancaTexto(p) {
    var g = p.pagamento || {};
    if (g.forma === 'Dinheiro') return 'Cobrar ' + C.formatarPreco(p.total) + ' em dinheiro' + (g.troco ? ', levar troco para ' + C.formatarPreco(g.troco) : ', sem troco') + '.';
    return 'Já pago. Não cobrar.';
  }
  function itensTexto(p) {
    return p.itens.map(function (i) { return i.qtd + '× ' + i.nome + (i.detalhes && i.detalhes.length ? ' (' + i.detalhes.join(', ') + ')' : ''); }).join(', ');
  }
  function bairro(p) { if (!p.endereco) return 'Retirada'; var partes = p.endereco.split(' · '); return partes[partes.length - 1]; }

  var INICIAIS = [
    pedido(1045, '19:35', 'Manual', 'Retirada', 'pronto', [{ qtd: 1, nome: 'Calabresa (G)' }], { cliente: 'Seu Joaquim', total: 49, pagamento: { forma: 'Balcao' }, prontoEm: aSeg('19:50') }),
    pedido(1043, '19:28', 'Site', 'Entrega', 'pronto', [{ qtd: 1, nome: 'Frango Cheese (G)' }, { qtd: 1, nome: 'Guaraná Antarctica 2 L' }], { cliente: 'Ana P.', endereco: 'Rua das Acácias, 120 · Centro', total: 79, pagamento: { forma: 'Dinheiro', troco: 100 }, prontoEm: aSeg('19:52') }),
    pedido(1044, '19:31', 'Site', 'Entrega', 'forno', [{ qtd: 1, nome: 'Sertaneja (G)', detalhes: ['Borda Cheddar'] }, { qtd: 1, nome: 'Nutella com M&M (P)' }], { cliente: 'Marina S.', endereco: 'Av. Brasil, 1.540, ap. 32 · Jardim Europa', total: 118, pagamento: { forma: 'Pix' } }),
    pedido(1046, '19:38', 'WhatsApp', 'Entrega', 'forno', [{ qtd: 2, nome: 'Calabresa (G)' }], { cliente: 'Bruno C.', endereco: 'Rua 7, 88 · Vila Nova', total: 98, pagamento: { forma: 'Dinheiro' } }),
    pedido(1047, '19:44', 'Manual', 'Retirada', 'preparo', [{ qtd: 1, nome: 'Marguerita Especial (M)' }], { cliente: 'Dona Lúcia', total: 64, pagamento: { forma: 'Balcao' } }),
    pedido(1048, '19:51', 'Site', 'Entrega', 'novo', [{ qtd: 1, nome: 'Guadalupe (G)', detalhes: ['Borda Catupiry'] }, { qtd: 1, nome: 'Coca-Cola 2 L' }], { cliente: 'Pedro H.', endereco: 'Rua Goiás, 310 · Santa Cruz', total: 81, pagamento: { forma: 'Pix' } }),
    pedido(1049, '19:53', 'WhatsApp', 'Retirada', 'novo', [{ qtd: 1, nome: 'Meio a meio (M)', detalhes: ['½ Calabresa', '½ Portuguesa'] }], { cliente: 'Carla M.', total: 46, pagamento: { forma: 'Pix' }, observacao: 'Sem cebola na metade Calabresa.' }),
    pedido(1050, '19:53', 'iFood', 'Entrega', 'novo', [{ qtd: 1, nome: 'Portuguesa (G)' }, { qtd: 1, nome: 'Coca-Cola 2 L' }], { cliente: 'Rafael T.', endereco: 'Rua das Palmeiras, 45 · Parque das Flores', total: 61, pagamento: { forma: 'iFood' } })
  ];
  INICIAIS[3].previsao += 10 * 60;
  INICIAIS[3].manual = true;

  var LOG_INICIAL = INICIAIS.map(function (p) {
    return { numero: p.numero, seg: p.chegou, texto: maiuscula(ENTRADA[p.canal]) + ', no fim da fila' };
  }).concat([
    { numero: 1046, seg: aSeg('19:50'), texto: 'Horário mudou de ' + hhmm(INICIAIS[3].previsao - 600) + ' para ' + hhmm(INICIAIS[3].previsao) + ' (forno cheio) · Gestor' },
    { numero: 1045, seg: aSeg('19:50'), texto: 'Ficou pronto · Cozinha' },
    { numero: 1043, seg: aSeg('19:52'), texto: 'Ficou pronto · Cozinha' }
  ]);

  var MODELOS = [
    { canal: 'WhatsApp', tipo: 'Entrega', itens: [{ qtd: 1, nome: 'Camarão (G)' }, { qtd: 1, nome: 'Coca-Cola 2 L' }], cliente: 'Juliana R.', endereco: 'Rua 12, 40 · Centro', total: 81, pagamento: { forma: 'Pix' } },
    { canal: 'Site', tipo: 'Retirada', itens: [{ qtd: 2, nome: 'Marguerita (M)' }], cliente: 'Tiago L.', total: 92, pagamento: { forma: 'Pix' } },
    { canal: 'Manual', tipo: 'Entrega', itens: [{ qtd: 1, nome: 'Meio a meio (G)', detalhes: ['½ Guadalupe', '½ Sertaneja'] }], cliente: 'Sr. Antônio', endereco: 'Rua Bahia, 77 · Vila Nova', total: 69, pagamento: { forma: 'Dinheiro', troco: 100 }, observacao: 'Interfone quebrado: ligar ao chegar.' },
    { canal: 'iFood', tipo: 'Entrega', itens: [{ qtd: 1, nome: 'Calabresa (M)' }, { qtd: 1, nome: 'KitKat (P)' }], cliente: 'Larissa F.', endereco: 'Av. Central, 900 · Santa Cruz', total: 89, pagamento: { forma: 'iFood' } }
  ];

  function usarFila(perfis) {
    var es = useState(function () { return { pedidos: INICIAIS.slice(), log: LOG_INICIAL.slice(), seq: 0 }; });
    var st = es[0], setSt = es[1];
    var rel = useState(INICIO), agora = rel[0];
    var pf = useState(perfis[0]), perfil = pf[0];
    var ts = useState(null), toast = ts[0];
    var ds = useState(null), destaque = ds[0];
    var ar = useState(null), arrasto = ar[0];

    useEffect(function () {
      var id = setInterval(function () { rel[1](function (s) { return s + 1; }); }, 1000);
      return function () { clearInterval(id); };
    }, []);
    useEffect(function () {
      if (!toast) return undefined;
      var id = setTimeout(function () { ts[1](null); }, 4500);
      return function () { clearTimeout(id); };
    }, [toast]);
    useEffect(function () {
      if (!destaque) return undefined;
      var id = setTimeout(function () { ds[1](null); }, 2400);
      return function () { clearTimeout(id); };
    }, [destaque]);

    var pode = perfil === perfis[0];
    var fila = st.pedidos.filter(naFila);

    function indice(arr, n) { for (var i = 0; i < arr.length; i++) if (arr[i].numero === n) return i; return -1; }
    function achar(n) { return st.pedidos[indice(st.pedidos, n)]; }
    function posEm(arr, n) { return indice(arr.filter(naFila), n) + 1; }
    function avisar(texto) { ts[1]({ texto: texto, id: Date.now() }); }
    function entrada(n, texto) { return { numero: n, seg: agora, texto: texto }; }
    function salvar(pedidos, novas, seq) { setSt({ pedidos: pedidos, log: st.log.concat(novas), seq: seq == null ? st.seq : seq }); }

    function vizinho(arr, i, dir, grupo) {
      var g = grupo(arr[i]);
      for (var j = i + dir; j >= 0 && j < arr.length; j += dir) if (grupo(arr[j]) === g) return j;
      return -1;
    }
    function podeMover(n, dir, grupo) {
      var i = indice(st.pedidos, n);
      return pode && i >= 0 && naFila(st.pedidos[i]) && vizinho(st.pedidos, i, dir, grupo) >= 0;
    }
    function concluir(arr, n, antes) {
      var depois = posEm(arr, n);
      if (depois === antes) return;
      salvar(arr, [entrada(n, (depois < antes ? 'Subiu' : 'Desceu') + ' de ' + antes + 'º para ' + depois + 'º na fila · ' + perfil)]);
      avisar('#' + n + ' agora é o ' + depois + 'º da fila. Todas as telas já mostram a nova ordem.');
    }
    function mover(n, dir, grupo) {
      if (!podeMover(n, dir, grupo)) return;
      var arr = st.pedidos.slice(), i = indice(arr, n), j = vizinho(arr, i, dir, grupo), antes = posEm(arr, n);
      var item = arr.splice(i, 1)[0];
      arr.splice(j, 0, item);
      concluir(arr, n, antes);
    }
    function moverPara(de, para, grupo) {
      var arr = st.pedidos.slice(), i = indice(arr, de), j = indice(arr, para);
      if (!pode || i < 0 || j < 0 || grupo(arr[i]) !== grupo(arr[j])) return;
      var antes = posEm(arr, de);
      var item = arr.splice(i, 1)[0];
      var k = indice(arr, para);
      arr.splice(i < j ? k + 1 : k, 0, item);
      concluir(arr, de, antes);
    }
    function ajustar(n, minutos) {
      if (!pode) return;
      var arr = st.pedidos.slice(), i = indice(arr, n), p = arr[i];
      var nova = Math.max(p.previsao + minutos * 60, p.chegou + 10 * 60);
      if (nova === p.previsao) return;
      arr[i] = Object.assign({}, p, { previsao: nova, manual: true });
      salvar(arr, [entrada(n, 'Horário mudou de ' + hhmm(p.previsao) + ' para ' + hhmm(nova) + ' · ' + perfil)]);
      avisar('#' + n + ': novo horário ' + hhmm(nova) + '. O cliente já vê esse horário no acompanhamento.');
    }
    function avancar(n) {
      var arr = st.pedidos.slice(), i = indice(arr, n), p = Object.assign({}, arr[i]), texto;
      if (p.status === 'pronto') {
        p.status = p.tipo === 'Retirada' ? 'entregue' : 'rota';
        p.saiuEm = agora;
        texto = p.tipo === 'Retirada' ? 'Entregue no balcão' : 'Despachado';
      } else {
        p.status = PROXIMO[p.status];
        if (!p.status) return;
        texto = { preparo: 'Preparo iniciado', forno: 'Foi ao forno', pronto: 'Ficou pronto' }[p.status];
        if (p.status === 'pronto') p.prontoEm = agora;
      }
      arr[i] = p;
      if (p.status === 'pronto') { arr.splice(i, 1); arr.push(p); }
      salvar(arr, [entrada(n, texto + ' · ' + perfil)]);
      avisar('#' + n + ': ' + texto.toLowerCase() + '.');
    }
    function despachar(n, entregador, aviso, registro) {
      var arr = st.pedidos.slice(), i = indice(arr, n);
      arr[i] = Object.assign({}, arr[i], { status: 'rota', entregador: entregador, saiuEm: agora });
      salvar(arr, [entrada(n, (registro || 'Enviado ao WhatsApp de ' + entregador) + ' · ' + perfil)]);
      avisar(aviso || 'Abriria o WhatsApp da loja com a mensagem pronta para ' + entregador + '. O pedido #' + n + ' está em rota.');
    }
    function novo() {
      var m = MODELOS[st.seq % MODELOS.length];
      var numero = st.pedidos.reduce(function (a, p) { return Math.max(a, p.numero); }, 0) + 1;
      var p = pedido(numero, hhmm(agora), m.canal, m.tipo, 'novo', m.itens, { cliente: m.cliente, endereco: m.endereco, total: m.total, pagamento: m.pagamento, observacao: m.observacao });
      p.chegou = agora;
      p.previsao = previsaoPadrao(agora, m.tipo);
      var arr = st.pedidos.concat([p]);
      salvar(arr, [entrada(numero, maiuscula(ENTRADA[m.canal]) + ', no fim da fila')], st.seq + 1);
      ds[1](numero);
      avisar('#' + numero + ' ' + ENTRADA[m.canal] + '. Está no fim da fila, em ' + posEm(arr, numero) + 'º.');
    }

    function dnd(n, grupo, ativo) {
      if (!ativo) return {};
      return {
        draggable: true,
        onDragStart: function (e) {
          e.dataTransfer.effectAllowed = 'move';
          try { e.dataTransfer.setData('text/plain', String(n)); } catch (x) { /* navegador sem suporte */ }
          ar[1]({ de: n, sobre: null });
        },
        onDragEnd: function () { ar[1](null); },
        onDragOver: function (e) {
          var a = ar[0];
          if (!a || a.de === n || grupo(achar(a.de)) !== grupo(achar(n))) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (a.sobre !== n) ar[1]({ de: a.de, sobre: n });
        },
        onDrop: function (e) {
          e.preventDefault();
          var a = ar[0];
          ar[1](null);
          if (a && a.de !== n) moverPara(a.de, n, grupo);
        }
      };
    }
    function classeDnd(n) { return cx(arrasto && arrasto.de === n && 'is-arrastando', arrasto && arrasto.sobre === n && 'is-alvo'); }

    return {
      pedidos: st.pedidos, log: st.log, fila: fila, agora: agora, perfis: perfis, perfil: perfil, setPerfil: pf[1], pode: pode,
      toast: toast, destaque: destaque, achar: achar, avisar: avisar, posicao: function (n) { return indice(fila, n) + 1; },
      podeMover: podeMover, mover: mover, moverPara: moverPara, ajustar: ajustar, avancar: avancar, despachar: despachar, novo: novo,
      dnd: dnd, classeDnd: classeDnd
    };
  }

  var SETAS = { cima: 'm18 15-6-6-6 6', baixo: 'm6 9 6 6 6-6', esquerda: 'm15 18-6-6 6-6', direita: 'm9 18 6-6-6-6' };
  function Seta(p) {
    return h('svg', { className: 'cp-icone', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false' }, h('path', { d: SETAS[p.dir] }));
  }
  function Alca() {
    var pontos = [];
    [9, 15].forEach(function (x) { [6, 12, 18].forEach(function (y) { pontos.push(h('circle', { key: x + '-' + y, cx: x, cy: y, r: 1.6 })); }); });
    return h('svg', { className: 'cp-icone', viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', focusable: 'false' }, pontos);
  }

  function Barra(p) {
    var f = p.f;
    return h('header', { className: 'fq-barra' },
      h('div', { className: 'fq-barra__marca' },
        h('span', { className: 'titulo-secao fq-marca' }, 'Comanda'),
        h('span', { className: 'rotulo fq-suave' }, p.area + ' · Forneria Guadalupe')),
      h('div', { className: 'fq-barra__meio' },
        h('span', { className: 'rotulo fq-suave', id: 'fq-ver-como' }, 'Ver como'),
        h('div', { className: 'fq-segmento', role: 'group', 'aria-labelledby': 'fq-ver-como' },
          f.perfis.map(function (nome) {
            var ativo = f.perfil === nome;
            return h('button', { key: nome, type: 'button', className: cx('fq-segmento__op', 'rotulo', ativo && 'is-ativo'), 'aria-pressed': ativo, onClick: function () { f.setPerfil(nome); } }, nome);
          })),
        h(C.Botao, { variante: 'secundario', onClick: f.novo }, 'Simular pedido novo')),
      h('span', { className: 'cronometro' }, hhmm(f.agora)));
  }
  function Aviso(p) { return p.f.pode ? null : h('p', { className: 'fq-aviso rotulo' }, p.texto); }
  function Toast(p) {
    var t = p.f.toast;
    return h('div', { className: 'fq-toast-area', role: 'status', 'aria-live': 'polite' }, t ? h('div', { key: t.id, className: 'fq-toast corpo' }, t.texto) : null);
  }

  function ItemFila(p) {
    var f = p.f, ped = p.pedido, n = ped.numero, pos = f.posicao(n);
    var horizontal = p.eixo === 'h', controles = f.pode && pos > 0, acao = acaoDe(ped);
    return h('div', Object.assign({ className: cx('fq-item', f.destaque === n && 'fq-chegou', f.classeDnd(n)), 'data-numero': n }, f.dnd(n, p.grupo, controles)),
      h('div', { className: 'fq-faixa' },
        h('div', { className: 'fq-faixa__info' },
          pos ? h('span', { className: 'fq-pos numero-pedido', title: pos + 'º na fila' }, pos + 'º') : null,
          h('span', { className: 'fq-canal rotulo' }, CANAL[ped.canal]),
          h('span', { className: 'fq-prev' },
            h('span', { className: 'legenda fq-suave' }, ped.tipo === 'Entrega' ? 'Entregar até' : 'Retirada às'),
            h('span', { className: 'numero' }, hhmm(ped.previsao)),
            ped.manual ? h('span', { className: 'fq-ajustado legenda' }, 'ajustado') : null)),
        controles ? h('div', { className: 'fq-faixa__ctrl' },
          h('div', { className: 'fq-grupo', role: 'group', 'aria-label': 'Horário do pedido #' + n },
            h('span', { className: 'legenda fq-suave' }, 'Tempo'),
            h('button', { type: 'button', className: 'fq-icone-btn numero', 'aria-label': 'Tirar 5 minutos do horário do pedido #' + n, onClick: function () { f.ajustar(n, -5); } }, '−5'),
            h('button', { type: 'button', className: 'fq-icone-btn numero', 'aria-label': 'Somar 5 minutos ao horário do pedido #' + n, onClick: function () { f.ajustar(n, 5); } }, '+5')),
          h('div', { className: 'fq-grupo', role: 'group', 'aria-label': 'Posição do pedido #' + n },
            h('span', { className: 'legenda fq-suave' }, 'Ordem'),
            h('button', { type: 'button', className: 'fq-icone-btn', disabled: !f.podeMover(n, -1, p.grupo), 'aria-label': (horizontal ? 'Passar para a esquerda' : 'Subir') + ' o pedido #' + n, onClick: function () { f.mover(n, -1, p.grupo); } }, h(Seta, { dir: horizontal ? 'esquerda' : 'cima' })),
            h('button', { type: 'button', className: 'fq-icone-btn', disabled: !f.podeMover(n, 1, p.grupo), 'aria-label': (horizontal ? 'Passar para a direita' : 'Descer') + ' o pedido #' + n, onClick: function () { f.mover(n, 1, p.grupo); } }, h(Seta, { dir: horizontal ? 'direita' : 'baixo' })))) : null),
      h(C.TicketPedido, {
        numero: n, tipo: ped.tipo, hora: ped.hora, status: ped.status, segundos: f.agora - ped.chegou, slaMinutos: SLA,
        itens: ped.itens, observacao: ped.observacao,
        acao: acao ? { rotulo: acao.rotulo, variante: acao.variante, onClick: function () { f.avancar(n); } } : null
      }));
  }
