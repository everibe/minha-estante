/* Minha Estante: lê a planilha do Google e procura as capas. O app só lê; quem edita é você, na planilha. */
const PLANILHA = { id: '1A9N6qbsbjCYtsM5030X3GNHcjLjVGoSZwm-neqZnVZo', livros: '1247469279', metas: '1947254012', opcoes: '1891715574' };
const CORES = ['agua', 'rosa', 'ceu', 'salvia', 'pessego', 'manteiga', 'malva', 'pedra']; // mesma ordem das cores na planilha
const normal = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const guardado = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

const Dados = (() => {
  const CHAVE = 'minha-estante-planilha';
  let estado = { livros: {}, leituras: {}, metas: {}, categorias: [] }, situacao = 'carregando', em = 0, lendo = null, avisar = () => {};

  function lerCSV(t) {
    const linhas = [[]]; let v = '', aspas = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (aspas) { if (c !== '"') v += c; else if (t[i + 1] === '"') { v += '"'; i++; } else aspas = false; }
      else if (c === '"') aspas = true;
      else if (c === ',' || c === '\n') { linhas.at(-1).push(v.trim()); v = ''; if (c === '\n') linhas.push([]); }
      else if (c !== '\r') v += c;
    }
    linhas.at(-1).push(v.trim()); return linhas;
  }
  const numero = s => { const n = parseFloat(String(s || '').replace(/[^\d.,-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return n > 0 ? n : 0; };
  const data = s => {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s || ''); if (!m) return '';
    const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return Calc.iso(Calc.data(iso)) === iso ? iso : '';
  };
  async function aba(gid) {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${PLANILHA.id}/export?format=csv&gid=${gid}`, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('csv')) throw new Error('planilha');
    return lerCSV(await r.text());
  }

  function montar([tl, tm, to]) {
    const cab = tl[0].map(normal), col = n => cab.indexOf(normal(n)); if (col('Título') < 0) throw new Error('colunas');
    const nomes = to.slice(1).map(r => r[0]).filter(Boolean), livros = {}, leituras = {};
    tl.slice(1).forEach((r, i) => {
      const v = n => r[col(n)] || '', titulo = v('Título'); if (!titulo) return;
      const linha = i + 2, id = 'l' + linha, paginas = Math.round(numero(v('Total de páginas'))), p = v('% no Kindle'), porcento = Math.min(100, numero(p));
      const concluidoEm = data(v('Concluído em')), categoria = v('Categoria');
      let lidas = concluidoEm ? paginas : p !== '' ? Math.round(porcento * paginas / 100) : Math.round(numero(v('Página atual')));
      if (paginas) lidas = Math.min(lidas, paginas);
      const status = concluidoEm || (paginas && lidas >= paginas) ? 'concluido' : lidas || porcento ? 'lendo' : 'nao';
      if (categoria && !nomes.some(n => normal(n) === normal(categoria))) nomes.push(categoria);
      const formato = { fisico: 'fisico', kindle: 'kindle', pdf: 'pdf' }[normal(v('Onde está'))] || '';
      livros[id] = { linha, titulo, autor: v('Autor'), categoria: normal(categoria), formato, tipo: formato === 'pdf' ? 'artigo' : 'livro', local: v('Lugar'), paginas, lidas, porcento, status,
        prazo: data(v('Prazo')), concluidoEm, nota: Math.min(5, Math.round(numero(v('Nota (1 a 5)')))), link: v('Link da capa') };
      if (concluidoEm && paginas) ((leituras[concluidoEm.slice(0, 7)] ||= { dias: {} }).dias[concluidoEm] ||= {})[id] = paginas;
    });
    const mc = tm[0].map(normal), meta = (periodo, n) => Math.round(numero(tm.find(r => normal(r[0]) === periodo)?.[mc.indexOf(normal(n))]));
    return { livros, leituras, categorias: nomes.map((nome, i) => ({ id: normal(nome), nome, cor: CORES[i < 8 ? i : i % 7] })),
      metas: { 2000: { mesLivros: meta('este mes', 'Meta de livros'), mesPaginas: meta('este mes', 'Meta de páginas'), anoLivros: meta('este ano', 'Meta de livros'), anoPaginas: meta('este ano', 'Meta de páginas') } } };
  }

  function atualizar() {
    return lendo ||= (async () => {
      avisar();
      try {
        const abas = await Promise.all([PLANILHA.livros, PLANILHA.metas, PLANILHA.opcoes].map(aba));
        estado = montar(abas); em = Date.now(); situacao = 'pronto'; guardar(CHAVE, { abas, em });
      } catch (e) { situacao = e.message === 'colunas' ? 'colunas' : navigator.onLine === false ? 'semrede' : 'erro'; }
      lendo = null; avisar(); Capas.procurar(Object.values(estado.livros), avisar);
    })();
  }
  function iniciar(f) {
    avisar = f; const g = guardado(CHAVE);
    if (g) try { estado = montar(g.abas); em = g.em; } catch {}
    return atualizar();
  }
  const link = (l, coluna = 'A') => `https://docs.google.com/spreadsheets/d/${PLANILHA.id}/edit#gid=${PLANILHA.livros}${l ? `&range=${coluna}${l.linha}` : ''}`;
  const linkMetas = `https://docs.google.com/spreadsheets/d/${PLANILHA.id}/edit#gid=${PLANILHA.metas}`;
  return { iniciar, atualizar, link, linkMetas, lerCSV, get estado() { return estado; }, get situacao() { return situacao; }, get em() { return em; }, get lendo() { return !!lendo; } };
})();

/* Capas: link da planilha primeiro; depois Apple Books e Open Library. O que já foi achado fica guardado no aparelho. */
const Capas = (() => {
  const CHAVE = 'minha-estante-capas', achadas = guardado(CHAVE) || {}; let rodando = false;
  const chave = l => normal(l.titulo) + '|' + normal(l.autor);
  const semArtigo = s => normal(s).replace(/^(o|a|os|as|um|uma|the) /, '');
  const json = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const emPortugues = x => /ção|ções|ões|não|você/i.test(x.description || '');
  const apple = async (termo, n = 15) => ((await json(`https://itunes.apple.com/search?${new URLSearchParams({ term: termo, media: 'ebook', country: 'BR', limit: n })}`)).results || [])
    .filter(x => x.trackName && x.artistName).map(x => ({ titulo: x.trackName, autor: x.artistName, pt: emPortugues(x), capa: /^https:/.test(x.artworkUrl100) ? x.artworkUrl100.replace('100x100bb', '600x600bb') : '' }));
  const openLibrary = async l => ((await json(`https://openlibrary.org/search.json?${new URLSearchParams({ title: l.titulo, ...(l.autor && { author: l.autor }), limit: 10, fields: 'title,author_name,cover_i' })}`)).docs || [])
    .map(x => ({ titulo: x.title, autor: x.author_name?.[0] || '', capa: x.cover_i ? `https://covers.openlibrary.org/b/id/${x.cover_i}-L.jpg` : '' }));
  /* Só aceita título igual (sem contar o artigo inicial) ou igual até o subtítulo; com autor na planilha, o sobrenome precisa bater. */
  function melhor(l, itens) {
    const t = semArtigo(l.titulo), sobrenome = normal(l.autor).split(' ').at(-1);
    const ponto = x => { const y = semArtigo(x.titulo), curto = semArtigo(x.titulo.split(/[:(–]| - /)[0]); return y === t ? 3 : curto === t || y === semArtigo(l.titulo.split(':')[0]) ? 2 : 0; };
    return itens.filter(x => x.capa && ponto(x) && (!sobrenome || normal(x.autor).split(' ').includes(sobrenome))).sort((a, b) => ponto(b) - ponto(a) || !!b.pt - !!a.pt)[0];
  }
  function doLink(u) {
    if (!/^https:\/\//.test(u || '')) return '';
    const d = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*id=)([\w-]+)/.exec(u); return d ? `https://drive.google.com/thumbnail?id=${d[1]}&sz=w600` : u;
  }
  const url = l => l.capa || doLink(l.link) || achadas[chave(l)]?.capa || '';
  const autorAchado = l => l.autor ? '' : achadas[chave(l)]?.autor || '';
  async function procurar(livros, mudou) {
    if (rodando) return; rodando = true;
    for (const l of livros) {
      const k = chave(l), a = achadas[k]; if (doLink(l.link) || a?.capa || (a && Date.now() - a.em < 6048e5)) continue;
      let falhas = 0, x;
      try { x = melhor(l, await apple(`${l.titulo} ${l.autor}`.trim())); } catch { falhas++; }
      if (!x) try { x = melhor(l, await openLibrary(l)); } catch { falhas++; }
      if (falhas === 2) break; // sem rede ou limite atingido: tenta de novo na próxima abertura
      if (x || !falhas) { achadas[k] = { capa: x?.capa || '', autor: x?.autor || '', em: Date.now() }; guardar(CHAVE, achadas); if (x) mudou(); }
      await new Promise(r => setTimeout(r, 1500)); // a Apple aceita poucas buscas por minuto
    }
    rodando = false;
  }
  return { url, autorAchado, procurar, apple };
})();
