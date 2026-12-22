/* Minha Estante, versão ligada à planilha: telas e interação. Contas em calculos.js, leitura da planilha e capas em planilha.js. */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = n => Math.round(n).toLocaleString('pt-BR');
const pl = (n, um, varios) => `${nf(n)} ${n === 1 ? um : varios}`;
const pct = (a, b) => b > 0 ? Math.max(0, Math.min(100, a / b * 100)) : 0;
const dataCurta = s => Calc.data(s).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(s.slice(0, 4) !== Calc.hoje().slice(0, 4) && { year: 'numeric' }) });
const dataValida = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const nomeMes = (m, f = 'long') => Calc.data(m + '-01').toLocaleDateString('pt-BR', { month: f }).replace('.', '');
const FORMATOS = { fisico: 'Físico', kindle: 'Kindle', pdf: 'PDF' };
const STATUS = { nao: 'Não lido', lendo: 'Lendo', concluido: 'Concluído' };

/* ---------- leitura do estado ---------- */
const livros = () => Object.entries(Dados.estado.livros).map(([id, l]) => ({ ...l, id, capa: Capas.url(l), autor: l.autor || Capas.autorAchado(l) }));
const livro = id => livros().find(l => l.id === id);
const categorias = () => Dados.estado.categorias;
const cat = id => categorias().find(c => c.id === id) || { id: '', nome: 'Sem categoria', cor: 'pedra' };
const corDe = l => 'c-' + cat(l.categoria).cor;
const ritmoDe = l => Calc.ritmo(l);
const progresso = l => l.paginas ? pct(l.lidas, l.paginas) : l.porcento;
const porFim = (a, b) => (b.concluidoEm || '').localeCompare(a.concluidoEm || '');
const naPlanilha = (l, coluna, texto, classe = 'bt') => `<a class="${classe}" target="_blank" rel="noopener" href="${h(Dados.link(l, coluna))}">${texto}</a>`;
/* Coluna que ela atualiza ao ler: % no Kindle, página nos outros. */
const colLeitura = l => l.formato === 'kindle' || (!l.lidas && l.porcento) ? 'H' : 'G';

/* ---------- pedaços de tela ---------- */
const onde = l => l.formato ? `<span class="onde f-${l.formato}">${FORMATOS[l.formato]}</span>` : '';
function capa(l) {
  const url = Capas.url(l), m = [...(l.titulo || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
  const tipo = l.tipo === 'artigo' ? ' artigo' : '';
  return `<span class="capa m${m} ${corDe(l)}${tipo}"><span class="t"><b>${h(l.titulo)}</b><i>${h(l.autor)}</i></span>${url ? `<img src="${h(url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`;
}
const capaBt = (l, tag = true) => `<button type="button" class="capa-bt" data-abrir="${h(l.id)}" aria-label="Abrir ${h(l.titulo)}">${capa(l)}${tag ? onde(l) : ''}</button>`;
const barra = (v, rotulo, tique = null, fina = '') => `<div class="barra ${fina}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(v)}" aria-label="${h(rotulo)}"><span style="--v:${v}%"></span>${tique === null ? '' : `<em style="--v:${tique}%" title="Onde você estaria seguindo o ritmo"></em>`}</div>`;
const nota = n => n ? `<span class="nota" aria-label="Nota ${n} de 5">${'★'.repeat(n)}</span>` : '';
const opcoes = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${h(k)}"${k === v ? ' selected' : ''}>${h(t)}</option>`).join('');
const opCategorias = (v, vazio = 'Sem categoria') => opcoes({ '': vazio, ...Object.fromEntries(categorias().map(c => [c.id, c.nome])) }, v);
const lugar = l => [FORMATOS[l.formato], l.local].filter(Boolean).join(', ');

function fraseRitmo(l, r = ritmoDe(l)) {
  if (r.tipo === 'pronto') return 'Todas as páginas lidas.';
  if (r.tipo === 'sem-paginas') return 'Preencha o total de páginas na planilha para calcular o ritmo.';
  if (r.tipo === 'sem-prazo') return `Faltam ${pl(r.falta, 'página', 'páginas')}. Preencha um prazo na planilha para calcular o ritmo.`;
  if (r.tipo === 'vencido') return `O prazo venceu há ${pl(r.atraso, 'dia', 'dias')} e faltam ${pl(r.falta, 'página', 'páginas')}.`;
  return `Leia ${pl(r.porDia, 'página', 'páginas')}/dia para bater a meta.`;
}
const quando = r => r.dias === 0 ? 'O prazo é hoje' : r.dias === 1 ? 'O prazo é amanhã' : `Faltam ${r.dias} dias`;
/* ---------- Hoje ---------- */
function telaHoje() {
  const urg = r => r.tipo === 'vencido' ? -1000 - r.atraso : r.tipo === 'ok' ? r.dias : 1e4;
  const lendo = livros().filter(l => l.status === 'lendo' || (l.status === 'nao' && l.prazo)).map(l => ({ l, r: ritmoDe(l) })).sort((a, b) => urg(a.r) - urg(b.r) || a.l.titulo.localeCompare(b.l.titulo));
  const ultimos = livros().filter(l => l.status === 'concluido').sort(porFim).slice(0, 12);
  if (!livros().length) return telaVazia();
  const falta = lendo.reduce((a, x) => a + (x.r.hoje || 0), 0);
  const [p, ...resto] = lendo;
  const resumo = falta ? `Faltam ${pl(falta, 'página', 'páginas')} hoje.` : '';
  return `<div class="cab"><div><h1>O que ler hoje</h1><p class="sub">${h(Calc.data(Calc.hoje()).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}. ${resumo}</p></div></div>
  <div class="hoje">${p ? cartaoHoje(p) : `<section class="lead" style="grid-template-columns:1fr"><div class="info"><h2>Nenhuma leitura em andamento</h2><p>Quando você preencher um prazo ou a página atual na planilha, o livro aparece aqui com as páginas do dia.</p><div class="linha"><a class="bt cheio" href="#sorteio">O que ler agora?</a><a class="bt" href="#estante">Ver a estante</a></div></div></section>`}
    <section class="painel" aria-label="Metas"><h2>Metas</h2>${painelMetas()}<a class="bt" href="#metas">Ver mês e ano</a></section></div>
  ${resto.length ? `<div class="lista">${resto.map(itemHoje).join('')}</div>` : ''}
  <section class="bloco"><h2>Últimos lidos</h2>${ultimos.length ? `<ul class="fileira">${ultimos.map(l => `<li>${capaBt(l)}<b>${h(l.titulo)}</b>${l.concluidoEm ? `<span class="peq sub">${dataCurta(l.concluidoEm)}</span><br>` : ''}${nota(l.nota)}</li>`).join('')}</ul>` : '<p class="nota-bloco">Os livros com a coluna "Concluído em" preenchida aparecem aqui, com a sua nota.</p>'}</section>`;
}
function numeroHoje(r) {
  if (r.tipo === 'ok') return r.hoje ? `${nf(r.hoje)} <small>${r.hoje === 1 ? 'página' : 'páginas'} hoje</small>` : 'Meta de hoje cumprida';
  if (r.tipo === 'vencido') return 'Prazo vencido';
  return r.falta ? `${nf(r.falta)} <small>páginas restantes</small>` : 'Falta o total de páginas';
}
function cartaoHoje({ l, r }) {
  const v = progresso(l);
  return `<section class="lead ${corDe(l)}">${capaBt(l)}<div class="info"><div class="txt"><strong class="num">${numeroHoje(r)}</strong>
    <div><h2>${h(l.titulo)}</h2><p>${h(l.autor)}</p></div>
    <p>${r.tipo === 'ok' ? `<b>${quando(r)}</b>, até ${dataCurta(l.prazo)}.` : h(fraseRitmo(l, r))}</p></div>
    ${l.paginas || l.porcento ? `<div class="cheia"><div class="linha entre peq" style="margin-bottom:8px"><span>${l.paginas ? `${nf(l.lidas)} de ${pl(l.paginas, 'página', 'páginas')}` : 'Lido no Kindle'}</span><b>${Math.round(v)}%</b></div>${barra(v, 'Progresso')}</div>` : ''}
    <div class="cheia">${l.paginas ? naPlanilha(l, colLeitura(l), 'Atualizar leitura na planilha', 'bt cheio') : naPlanilha(l, 'F', 'Preencher páginas na planilha', 'bt cheio')}</div></div></section>`;
}
function itemHoje({ l, r }) {
  const v = progresso(l);
  return `<article class="item ${corDe(l)}">${capaBt(l, false)}<div><b>${h(l.titulo)}</b><p class="peq">${h(l.autor)}</p>${onde(l)}</div>
    <div class="meio"><p class="linha entre peq" style="margin-bottom:6px"><b>${r.tipo === 'ok' ? (r.hoje ? `${pl(r.hoje, 'página', 'páginas')} hoje` : 'Meta de hoje cumprida') : r.tipo === 'vencido' ? 'Prazo vencido' : r.falta ? `Faltam ${nf(r.falta)} páginas` : 'Falta o total de páginas'}</b><span>${r.tipo === 'ok' ? `até ${dataCurta(l.prazo)}` : l.prazo ? dataCurta(l.prazo) : 'sem prazo'}</span></p>${barra(v, `Progresso de ${l.titulo}`)}</div>
    <div class="fim">${naPlanilha(l, l.paginas ? colLeitura(l) : 'F', 'Atualizar na planilha')}</div></article>`;
}
function painelMetas() {
  const hoje = Calc.hoje(), ano = hoje.slice(0, 4), m = Calc.metaDoAno(Dados.estado.metas, ano) || {};
  return `<div class="meta">${topicoMeta('Páginas de livros concluídos no mês', Calc.paginasNoMes(Dados.estado.leituras, hoje.slice(0, 7)), m.mesPaginas)}</div>
    <div class="meta">${topicoMeta('Livros no mês', Calc.concluidosEm(livros(), hoje.slice(0, 7)).length, m.mesLivros)}</div>
    <div class="meta">${topicoMeta('Livros no ano', Calc.concluidosEm(livros(), ano).length, m.anoLivros)}</div>`;
}
const topicoMeta = (t, n, meta) => `<div class="topico"><span>${t}</span><span class="num">${nf(n)}<small> ${meta ? `de ${nf(meta)}` : 'sem meta'}</small></span></div>${barra(pct(n, meta), t)}`;
function telaVazia() {
  return `<div class="cab"><h1>Sua estante está vazia</h1></div><section class="vazio-geral"><p>Escreva o título de um livro na aba Livros da planilha. Ao voltar para cá, ele aparece na estante com a capa.</p>${naPlanilha(null, '', 'Abrir a planilha', 'bt cheio')}</section>`;
}

/* ---------- Estante ---------- */
const filtro = { status: '', onde: '', busca: '', agrupar: 'categoria', ordem: 'titulo' };
function telaEstante() {
  if (!livros().length) return telaVazia();
  const chip = (g, v, t, c = '') => `<button type="button" class="chip ${c}" data-filtro="${g}" data-v="${v}" aria-pressed="${filtro[g] === v}">${t}</button>`;
  return `<div class="cab"><h1>Estante</h1></div>
  <div class="filtros"><div class="linha entre"><div class="chips">${chip('status', '', 'Todos')}${Object.entries(STATUS).map(([k, t]) => chip('status', k, { nao: 'Não lidos', lendo: 'Lendo', concluido: 'Concluídos' }[k])).join('')}</div>
    <div class="chips" aria-label="Onde está">${Object.entries(FORMATOS).map(([k, t]) => chip('onde', k, t, 'f-' + k)).join('')}</div></div>
    <div class="campos"><label class="cp busca">Buscar<input id="f-busca" type="search" value="${h(filtro.busca)}" placeholder="Título, autor ou lugar"></label>
    <label class="cp">Separar por<select id="f-agrupar">${opcoes({ categoria: 'Categoria', onde: 'Onde está', nada: 'Tudo junto' }, filtro.agrupar)}</select></label>
    <label class="cp">Ordenar por<select id="f-ordem">${opcoes({ titulo: 'Título', prazo: 'Prazo', paginas: 'Menos páginas', recente: 'Últimos da planilha' }, filtro.ordem)}</select></label></div></div>
  <div id="prateleiras">${prateleiras()}</div>`;
}
function prateleiras() {
  const q = normal(filtro.busca), ord = { titulo: (a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'), prazo: (a, b) => (a.prazo || '9').localeCompare(b.prazo || '9'), paginas: (a, b) => (a.paginas || 1e6) - (b.paginas || 1e6), recente: (a, b) => b.linha - a.linha }[filtro.ordem];
  const lista = livros().filter(l => (!filtro.status || l.status === filtro.status) && (!filtro.onde || l.formato === filtro.onde)
    && (!q || normal([l.titulo, l.autor, l.local, cat(l.categoria).nome].join(' ')).includes(q))).sort(ord);
  if (!lista.length) return '<p class="nota-bloco">Nenhum livro com esses filtros.</p>';
  const g = filtro.agrupar;
  const grupos = g === 'nada' ? [['Todos', 'c-pedra', lista]]
    : g === 'onde' ? [...Object.entries(FORMATOS), ['', 'Lugar não informado']].map(([k, t]) => [t, { fisico: 'c-pessego', kindle: 'c-ceu', pdf: 'c-salvia' }[k] || 'c-pedra', lista.filter(l => l.formato === k)])
    : [...categorias().map(c => [c.nome, 'c-' + c.cor, lista.filter(l => l.categoria === c.id)]), ['Sem categoria', 'c-pedra', lista.filter(l => !cat(l.categoria).id)]];
  return grupos.filter(x => x[2].length).map(([t, c, ls]) => {
    const lidos = ls.filter(l => l.status === 'concluido').length;
    return `<section class="prateleira ${c}"><div class="cab"><h2>${h(t)}</h2><p class="sub peq">${pl(ls.length, 'título', 'títulos')}${lidos ? `, ${pl(lidos, 'concluído', 'concluídos')}` : ''}</p></div>
    <ul class="estante">${ls.map(l => `<li>${capaBt(l)}<b class="nome">${h(l.titulo)}</b><div class="pe">${l.status === 'lendo' ? `${barra(progresso(l), `Progresso de ${l.titulo}`, null, 'fina')}<span>${Math.round(progresso(l))}%</span>` : l.status === 'concluido' ? nota(l.nota) || 'Concluído' : l.paginas ? pl(+l.paginas, 'página', 'páginas') : 'Não lido'}</div></li>`).join('')}</ul></section>`;
  }).join('');
}

/* ---------- Metas ---------- */
let mesSel = Calc.hoje().slice(0, 7);
function telaMetas() {
  const E = Dados.estado, ano = mesSel.slice(0, 4), m = Calc.metaDoAno(E.metas, ano) || {}, hoje = Calc.hoje();
  const pm = Calc.paginasNoMes(E.leituras, mesSel), pa = Calc.paginasNoAno(E.leituras, ano);
  const lm = Calc.concluidosEm(livros(), mesSel), la = Calc.concluidosEm(livros(), ano);
  const meses = Calc.mesesDoAno(ano).map(k => [k, Calc.paginasNoMes(E.leituras, k)]), max = Math.max(1, ...meses.map(x => x[1]));
  const ritmoMeta = (feito, meta, fim, ini) => {
    if (!meta || hoje > fim || hoje < ini) return ''; if (feito >= meta) return 'Meta batida.';
    const d = Calc.dias(hoje, fim) + 1; return `Faltam ${nf(meta - feito)} páginas: ${nf(Math.ceil((meta - feito) / d))} por dia até ${dataCurta(fim)}.`;
  };
  const painel = (t, a, ma, b, mb, frase) => `<section class="painel"><h2>${t}</h2><div class="meta">${topicoMeta('Livros', a, ma)}</div><div class="meta">${topicoMeta('Páginas de livros concluídos', b, mb)}</div><p class="sub">${frase}</p></section>`;
  return `<div class="cab"><h1>Metas</h1><div class="linha"><button class="bt" type="button" data-ano="-1" aria-label="Ano anterior">‹</button><b class="num" style="font-size:22px">${ano}</b><button class="bt" type="button" data-ano="1" aria-label="Próximo ano">›</button><a class="bt cheio" target="_blank" rel="noopener" href="${h(Dados.linkMetas)}">Editar metas na planilha</a></div></div>
  <div class="duas">${painel(h(nomeMes(mesSel)[0].toUpperCase() + nomeMes(mesSel).slice(1)), lm.length, m.mesLivros, pm, m.mesPaginas, ritmoMeta(pm, m.mesPaginas, Calc.fimDoMes(mesSel + '-01'), mesSel + '-01'))}
  ${painel(`Ano de ${ano}`, la.length, m.anoLivros, pa, m.anoPaginas, ritmoMeta(pa, m.anoPaginas, ano + '-12-31', ano + '-01-01'))}</div>
  <section class="bloco"><div class="cab"><h2>Páginas por mês</h2><p class="sub peq">Conta o total de páginas dos livros concluídos no mês. Toque num mês para ver os detalhes.</p></div><div class="anual">${meses.map(([k, n]) => `<button type="button" data-mes="${k}" aria-pressed="${k === mesSel}" aria-label="${nomeMes(k)}: ${pl(n, 'página', 'páginas')}"><i class="val" style="font-style:normal">${n ? nf(n) : ''}</i><span style="--v:${n / max * 78}%"></span>${nomeMes(k, 'short')}</button>`).join('')}</div></section>
  <section class="bloco"><h2>Concluídos em ${h(nomeMes(mesSel))}</h2>${lm.length ? `<ul class="fileira">${lm.sort(porFim).map(l => `<li>${capaBt(l)}<b>${h(l.titulo)}</b>${nota(l.nota)}</li>`).join('')}</ul>` : '<p class="nota-bloco">Nenhum livro com data de conclusão neste mês.</p>'}</section>`;
}

/* ---------- Sorteio ---------- */
const sorte = { dias: 15, porDia: 0, categoria: '', formato: '', id: '', girando: false };
function candidatos() {
  const semTotal = livros().filter(l => l.status === 'nao' && !l.paginas && (!sorte.categoria || l.categoria === sorte.categoria) && (!sorte.formato || l.formato === sorte.formato));
  return { ...Calc.candidatos(livros(), sorte), semTotal };
}
function telaSorteio() {
  sorte.porDia ||= 20;
  const c = candidatos();
  if (sorte.id && ![...c.cabem, ...c.naoCabem, ...c.semTotal].some(l => l.id === sorte.id)) sorte.id = '';
  return `<div class="cab"><div><h1>O que ler agora?</h1><p class="sub">Sorteio entre os títulos não lidos da sua estante.</p></div></div>
  <div class="sorteio"><div class="painel ctl"><div class="cp">Quantos dias você tem?<div class="chips">${[7, 15, 30].map(d => `<button type="button" class="chip" data-dias="${d}" aria-pressed="${sorte.dias === d}">${d} dias</button>`).join('')}</div><input id="s-dias" aria-label="Outro número de dias" type="number" inputmode="numeric" min="1" max="365" value="${sorte.dias}"></div>
    <label class="cp">Páginas que você lê por dia<input id="s-pag" type="number" inputmode="numeric" min="1" max="999" value="${sorte.porDia}"></label>
    <label class="cp">Tema<select id="s-cat">${opCategorias(sorte.categoria, 'Qualquer tema')}</select></label>
    <label class="cp">Onde está<select id="s-fmt">${opcoes({ '': 'Qualquer lugar', ...FORMATOS }, sorte.formato)}</select></label>
    <button class="bt cheio" type="button" data-sortear ${c.cabem.length || c.semTotal.length ? '' : 'disabled'}>Sortear</button></div>${resultadoSorteio(c)}</div>`;
}
function resultadoSorteio(c) {
  const l = sorte.id && livro(sorte.id), cap = sorte.dias * sorte.porDia;
  const sem = c.semPaginas ? ` ${pl(c.semPaginas, 'título está', 'títulos estão')} sem total de páginas e só ${c.semPaginas === 1 ? 'entra' : 'entram'} no sorteio quando nenhum outro couber no tempo.` : '';
  if (l) { const n = Math.ceil((l.paginas - (l.lidas || 0)) / sorte.dias);
    return `<section class="resultado ${corDe(l)} ${sorte.girando ? 'girando' : ''}" aria-live="polite">${capaBt(l)}<div class="info"><h2>${h(l.titulo)}</h2><p>${h(l.autor)}</p>${l.paginas ? `<strong class="num">${pl(n, 'página', 'páginas')}/dia</strong>` : ''}<p>${l.paginas ? `${pl(l.paginas, 'página', 'páginas')} em ${pl(sorte.dias, 'dia', 'dias')}.` : 'Sem total de páginas na planilha, não dá para saber se cabe no seu tempo.'} ${lugar(l) ? `${h(lugar(l))}.` : ''}</p>${l.paginas ? `<p>Para começar, preencha o prazo <b>${Calc.somar(Calc.hoje(), sorte.dias).split('-').reverse().join('/')}</b> na planilha.</p>` : ''}
      <div class="linha">${naPlanilha(l, l.paginas ? 'I' : 'F', l.paginas ? 'Definir prazo na planilha' : 'Preencher páginas na planilha', 'bt cheio')}${(c.cabem.length || c.semTotal.length) > 1 ? '<button class="bt" type="button" data-sortear>Sortear outro</button>' : ''}</div></div></section>`; }
  const curto = c.naoCabem[0];
  return `<section class="resultado vazio c-agua">${c.cabem.length ? `<strong class="num">${pl(c.cabem.length, 'título cabe', 'títulos cabem')}</strong><p>em ${pl(sorte.dias, 'dia', 'dias')}, lendo até ${nf(cap)} páginas.${sem}</p><ul class="fileira" style="--w:88px;max-width:100%">${c.cabem.slice(0, 5).map(x => `<li>${capaBt(x, false)}</li>`).join('')}</ul>`
    : curto ? `<h2>Nenhum título cabe nesse tempo</h2><p>O mais curto é ${h(curto.titulo)}, com ${nf(curto.paginas)} páginas: seriam ${nf(Math.ceil(curto.paginas / sorte.dias))} por dia.${sem}</p><button class="bt" type="button" data-escolher="${h(curto.id)}">Ver esse título</button>`
    : c.semTotal.length ? `<h2>${c.semTotal.length === 1 ? 'Um título, sem total de páginas' : `${nf(c.semTotal.length)} títulos, todos sem total de páginas`}</h2><p>Dá para sortear mesmo assim, mas sem saber se cabe no seu tempo.</p><ul class="fileira" style="--w:88px;max-width:100%">${c.semTotal.slice(0, 5).map(x => `<li>${capaBt(x, false)}</li>`).join('')}</ul>`
    : `<h2>Nenhum título não lido com esses filtros</h2><p>Mude o tema ou o lugar, ou acrescente livros na planilha.</p>`}</section>`;
}
async function sortear() {
  const k = candidatos(), c = k.cabem.length ? k.cabem : k.semTotal; if (!c.length || sorte.girando) return;
  const outros = c.filter(l => l.id !== sorte.id), fim = (outros.length ? outros : c)[Math.floor(Math.random() * (outros.length || c.length))].id;
  if (c.length > 1 && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    sorte.girando = true;
    for (let i = 0; i < 9; i++) { sorte.id = c[i % c.length].id; desenhar(true); await new Promise(r => setTimeout(r, 70 + i * 14)); if (rota() !== 'sorteio') break; }
    sorte.girando = false;
  }
  sorte.id = fim; if (rota() === 'sorteio') desenhar(true);
}

/* ---------- Sugestões: sem IA, pelo catálogo da Apple Books ---------- */
const RECUSADOS = 'minha-estante-recusados';
const sug = { base: '', tema: '', itens: [], buscando: false, feito: false, erro: '' };
const chaveTit = t => normal(t.split(/[:(–]/)[0]).replace(/^(o|a|os|as|um|uma|the) /, '');
function telaSugestoes() {
  const ls = livros().filter(l => l.autor), bons = ls.filter(l => l.nota >= 4), fora = new Set(guardado(RECUSADOS) || []), itens = sug.itens.filter(x => !fora.has(chaveTit(x.titulo)));
  if (sug.base && !ls.some(l => l.id === sug.base)) sug.base = '';
  return `<div class="cab"><div><h1>Sugestões de novos títulos</h1><p class="sub">Outros livros em português dos autores que você gosta, ou sobre um assunto.</p></div></div>
  <form class="nota-bloco" id="fm-sug"><div class="campos"><label class="cp s3">A partir de<select id="g-base">${opcoes({ '': bons.length ? `Meus livros com 4 ou 5 estrelas (${bons.length})` : 'Meus livros com 4 ou 5 estrelas (nenhum ainda)', ...Object.fromEntries(ls.map(l => [l.id, l.titulo])) }, sug.base)}</select></label>
    <label class="cp s3">Ou um assunto<input id="g-tema" type="search" value="${h(sug.tema)}" placeholder="Ex.: tipografia, fantasia" autocomplete="off"></label>
    <div class="s6 linha"><button class="bt cheio" ${sug.buscando ? 'disabled' : ''}>${sug.buscando ? 'Buscando…' : 'Buscar sugestões'}</button><span class="erro" role="status">${h(sug.erro)}</span></div></div></form>
  ${itens.length ? `<section class="bloco"><h2>Indicações</h2><ul class="indica">${itens.map(x => {
    const q = encodeURIComponent(`${x.titulo} ${x.autor}`);
    return `<li>${capa({ titulo: x.titulo, autor: x.autor, link: x.capa, categoria: '' })}<div class="info"><div><h3>${h(x.titulo)}</h3><p>${h(x.autor)}</p></div><p class="sub peq">${h(x.motivo)}</p>
      <p class="peq">Procurar na Amazon: <a target="_blank" rel="noopener" href="https://www.amazon.com.br/s?k=${q}&i=digital-text">Kindle</a> ou <a target="_blank" rel="noopener" href="https://www.amazon.com.br/s?k=${q}&i=stripbooks">físico</a></p>
      <div class="linha"><button class="bt" type="button" data-copiar="${h(x.titulo)}">Copiar para a planilha</button><button class="bt texto" type="button" data-recusar="${h(x.titulo)}">Não me interessa</button></div></div></li>`; }).join('')}</ul></section>` : sug.feito && !sug.buscando && !sug.erro ? '<p class="nota-bloco" style="margin-top:16px">Nenhum título novo encontrado. Tente outro livro ou assunto.</p>' : ''}`;
}
async function buscarSugestoes() {
  const ls = livros(), tema = sug.tema.trim(), base = sug.base ? [livro(sug.base)] : ls.filter(l => l.nota >= 4);
  sug.erro = ''; sug.itens = []; sug.feito = false;
  if (!tema && !base.length) { sug.erro = 'Escolha um livro da lista, escreva um assunto ou dê nota 4 ou 5 a um livro na planilha.'; return desenhar(true); }
  sug.buscando = true; desenhar(true);
  const autores = [...new Map(base.map(l => [normal(l.autor), l])).values()].filter(l => l.autor).sort(() => Math.random() - .5).slice(0, 5);
  const buscas = tema ? [[tema, `Sobre ${tema}`]] : autores.map(l => [l.autor, `Do mesmo autor de ${l.titulo}`, normal(l.autor).split(' ').at(-1)]);
  const vistos = new Set(ls.map(l => chaveTit(l.titulo)));
  try {
    for (const [termo, motivo, sobrenome] of buscas) {
      let n = 0;
      for (const x of await Capas.apple(termo, 60)) {
        const k = chaveTit(x.titulo); if (n >= Math.ceil(16 / buscas.length)) break; if (!x.pt || k === normal(x.autor) || vistos.has(k) || (sobrenome && !normal(x.autor).split(' ').includes(sobrenome)) || [...vistos].some(v => v.length > 7 && normal(x.titulo).includes(v))) continue;
        vistos.add(k); sug.itens.push({ ...x, motivo }); n++;
      }
    }
  } catch { if (!sug.itens.length) sug.erro = 'A busca não respondeu. Tente de novo em um minuto.'; }
  sug.itens = sug.itens.slice(0, 16); sug.buscando = false; sug.feito = true; if (rota() === 'sugestoes') desenhar(true);
}

/* ---------- detalhe ---------- */
const dlg = $('#dlg'), elAviso = $('#aviso');
const fechar = () => dlg.close();
dlg.addEventListener('close', () => { document.body.append(elAviso); dlg.innerHTML = ''; });
dlg.addEventListener('mousedown', e => { if (e.target === dlg) fechar(); });
function detalhe(id) {
  const l = livro(id); if (!l) return;
  const r = ritmoDe(l), v = progresso(l), sugerido = !Dados.estado.livros[id].autor && l.autor;
  dlg.innerHTML = `<div class="dlg ${corDe(l)}"><div class="cab"><h2 id="dlg-titulo">${h(l.titulo)}</h2><button type="button" class="bt" data-fechar>Fechar</button></div><div class="det">${capa(l)}<div class="info"><p>${h(l.autor || 'Autor não informado')}${sugerido ? ' <span class="sub peq">(achado na busca da capa)</span>' : ''}</p>
    <dl><dt>Onde está</dt><dd>${onde(l) || 'Não informado'} ${h(l.local)}</dd><dt>Categoria</dt><dd>${h(cat(l.categoria).nome)}</dd><dt>Status</dt><dd>${STATUS[l.status]}${l.concluidoEm ? ` em ${dataCurta(l.concluidoEm)}` : ''}</dd>${l.prazo && l.status !== 'concluido' ? `<dt>Prazo</dt><dd>${dataCurta(l.prazo)}</dd>` : ''}${l.nota ? `<dt>Sua nota</dt><dd>${nota(l.nota)}</dd>` : ''}</dl></div>
    <div class="info baixo" style="grid-column:1/-1">${l.paginas || l.porcento ? `<div><div class="linha entre peq" style="margin-bottom:8px"><span>${l.paginas ? `${nf(l.lidas)} de ${pl(l.paginas, 'página', 'páginas')}` : 'Lido no Kindle'}</span><b>${Math.round(v)}%</b></div>${barra(v, 'Progresso')}</div>` : ''}
    <p class="ritmo">${l.status !== 'concluido' ? h(fraseRitmo(l, r)) : l.concluidoEm ? 'Leitura concluída.' : 'Todas as páginas lidas. Preencha "Concluído em" na planilha para contar nas metas.'}</p></div></div>
    <div class="linha">${naPlanilha(l, 'A', 'Editar na planilha', 'bt cheio')}${Capas.url(l) ? naPlanilha(l, 'O', 'Trocar a capa') : naPlanilha(l, 'O', 'Pôr link da capa')}</div></div>`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}

/* ---------- aviso, rotas, desenho ---------- */
let tAviso;
function aviso(t) { elAviso.innerHTML = `<span>${h(t)}</span>`; elAviso.hidden = false; (dlg.open ? dlg : document.body).append(elAviso); clearTimeout(tAviso); tAviso = setTimeout(() => elAviso.hidden = true, 6000); }
const TELAS = { hoje: telaHoje, estante: telaEstante, sorteio: telaSorteio, metas: telaMetas, sugestoes: telaSugestoes };
const rota = () => TELAS[location.hash.slice(1)] ? location.hash.slice(1) : 'hoje';
let pendente = false, ultima = '';
function desenhar(forcar) {
  const v = $('#vista'), foco = document.activeElement, s = Dados.situacao, faixa = $('#faixa'), hora = Dados.em && new Date(Dados.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const b = $('#atualizar'); b.disabled = Dados.lendo; b.textContent = Dados.lendo ? 'Lendo…' : 'Atualizar'; b.title = hora ? `Planilha lida em ${hora}` : '';
  const problema = { erro: 'Não consegui ler a planilha. Confira a internet e se ela continua compartilhada por link.', semrede: 'Sem internet.', colunas: 'Não encontrei a coluna Título na aba Livros. Confira se os nomes das colunas mudaram.' }[s];
  faixa.hidden = !problema; faixa.textContent = problema ? problema + (hora ? ` Mostrando o que foi lido em ${hora}.` : '') : '';
  if (!forcar && v.contains(foco) && foco.matches('input,select')) { pendente = true; return; }
  pendente = false;
  $$('.menu a').forEach(a => a.hash.slice(1) === rota() ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (s !== 'pronto' && !livros().length) { v.innerHTML = `<p class="carregando">${problema ? 'Estante indisponível agora.' : 'Lendo sua planilha…'}</p>`; return; }
  const id = v.contains(foco) ? foco.id : '', rolagem = $$('.fileira', v).map(x => x.scrollLeft);
  v.innerHTML = TELAS[rota()](); $$('.fileira', v).forEach((x, i) => x.scrollLeft = rolagem[i] || 0);
  if (id) document.getElementById(id)?.focus({ preventScroll: true });
  if (ultima !== rota()) { if (ultima) scrollTo(0, 0); ultima = rota(); }
}
let agendado = false;
const agendar = () => { if (!agendado) { agendado = true; requestAnimationFrame(() => { agendado = false; desenhar(); }); } };
addEventListener('hashchange', () => desenhar(true));
$('#vista').addEventListener('focusout', () => setTimeout(() => pendente && desenhar(), 0));
/* Ao voltar da planilha para o app, lê de novo. */
document.addEventListener('visibilitychange', () => { if (!document.hidden) Dados.atualizar(); });
document.addEventListener('error', e => { if (e.target.matches?.('.capa img')) e.target.remove(); }, true);

document.addEventListener('submit', e => { if (e.target.id !== 'fm-sug') return; e.preventDefault(); sug.tema = $('#g-tema').value; sug.base = $('#g-base').value; buscarSugestoes(); });
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (b.id === 'atualizar') { await Dados.atualizar(); if (Dados.situacao === 'pronto') aviso('Planilha lida agora.'); return; }
  if ('fechar' in d) return fechar();
  if (d.abrir) return detalhe(d.abrir);
  if (d.filtro) { filtro[d.filtro] = filtro[d.filtro] === d.v ? '' : d.v; return desenhar(true); }
  if (d.mes) { mesSel = d.mes; return desenhar(true); }
  if (d.ano) { mesSel = `${+mesSel.slice(0, 4) + +d.ano}${mesSel.slice(4)}`; return desenhar(true); }
  if (d.dias) { sorte.dias = +d.dias; sorte.id = ''; return desenhar(true); }
  if ('sortear' in d) return sortear();
  if (d.escolher) { sorte.id = d.escolher; return desenhar(true); }
  if (d.copiar) { const x = sug.itens.find(i => i.titulo === d.copiar); try { await navigator.clipboard.writeText(`${x.titulo}\t${x.autor}`); aviso('Copiado. Na planilha, cole na primeira linha vazia da coluna Título.'); } catch { aviso('Não consegui copiar. Digite o título na planilha.'); } return; }
  if (d.recusar) { guardar(RECUSADOS, [...new Set([...(guardado(RECUSADOS) || []), chaveTit(d.recusar)])]); return desenhar(true); }
});
$('#vista').addEventListener('input', e => { if (e.target.id === 'f-busca') { filtro.busca = e.target.value; $('#prateleiras').innerHTML = prateleiras(); } });
$('#vista').addEventListener('change', e => {
  const t = e.target, v = t.value, m = { 'f-agrupar': () => filtro.agrupar = v, 'f-ordem': () => filtro.ordem = v, 's-dias': () => sorte.dias = Math.max(1, Math.min(365, +v || 15)), 's-pag': () => sorte.porDia = Math.max(1, +v || 20), 's-cat': () => sorte.categoria = v, 's-fmt': () => sorte.formato = v }[t.id];
  if (!m) return; m(); if (t.id.startsWith('s-')) sorte.id = ''; desenhar(true);
});

Dados.iniciar(agendar);
agendar();
}
