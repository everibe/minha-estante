/* Minha Estante: contas de ritmo, metas e sorteio. Sem tela e sem banco aqui. */
const Calc = (() => {
  const p2 = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const hoje = () => iso(new Date());
  const data = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };
  const dias = (de, ate) => Math.round((data(ate) - data(de)) / 864e5);
  const somar = (s, n) => { const d = data(s); d.setDate(d.getDate() + n); return iso(d); };
  const fimDoMes = s => { const d = data(s); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); };

  /* Ritmo: páginas que faltam divididas pelos dias até o prazo.
     240 páginas, prazo daqui a 12 dias: 20 por dia. Refeito a cada dia que passa. */
  function ritmo(l, lidasHoje = 0, dia = hoje()) {
    const total = +l.paginas || 0, lidas = +l.lidas || 0, falta = Math.max(0, total - lidas);
    if (!total) return { tipo: 'sem-paginas' };
    if (!falta) return { tipo: 'pronto' };
    if (!l.prazo) return { tipo: 'sem-prazo', falta };
    const d = dias(dia, l.prazo);
    if (d < 0) return { tipo: 'vencido', atraso: -d, falta };
    const feito = Math.max(0, lidasHoje);
    const porDia = Math.ceil((falta + feito) / Math.max(1, d));
    const r = { tipo: 'ok', dias: d, falta, porDia, feito, hoje: Math.max(0, Math.min(porDia - feito, falta)) };
    if (l.planoDesde && dias(l.planoDesde, l.prazo) > 0) {
      const janela = dias(l.planoDesde, l.prazo), ini = +l.planoLidas || 0;
      r.inicial = Math.ceil((total - ini) / janela);
      r.esperado = Math.min(total, ini + (total - ini) * Math.max(0, dias(l.planoDesde, dia)) / janela);
    }
    return r;
  }

  const soma = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
  const lidasNoDia = (leituras, dia, id) => {
    const d = leituras[dia.slice(0, 7)]?.dias?.[dia] || {};
    return id ? (+d[id] || 0) : soma(d);
  };
  const paginasNoMes = (leituras, mes) =>
    Math.max(0, Object.values(leituras[mes]?.dias || {}).reduce((a, d) => a + soma(d), 0));
  const mesesDoAno = ano => Array.from({ length: 12 }, (_, i) => `${ano}-${p2(i + 1)}`);
  const paginasNoAno = (leituras, ano) => mesesDoAno(ano).reduce((a, m) => a + paginasNoMes(leituras, m), 0);
  const concluidosEm = (livros, prefixo) =>
    livros.filter(l => l.status === 'concluido' && (l.concluidoEm || '').startsWith(prefixo));

  /* A meta de um ano vale para os seguintes até você mudar. */
  function metaDoAno(metas, ano) {
    const anos = Object.keys(metas).filter(a => a <= String(ano)).sort();
    return anos.length ? metas[anos.at(-1)] : null;
  }

  function mediaPorDia(leituras, dia = hoje()) {
    const v = [];
    for (let i = 0; i < 30; i++) { const n = lidasNoDia(leituras, somar(dia, -i)); if (n > 0) v.push(n); }
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;
  }

  function candidatos(livros, { dias: d, porDia, categoria, formato }) {
    const fila = livros.filter(l => l.status === 'nao'
      && (!categoria || l.categoria === categoria) && (!formato || l.formato === formato));
    const com = fila.filter(l => +l.paginas > 0).sort((a, b) => a.paginas - b.paginas);
    const cabe = l => l.paginas - (l.lidas || 0) <= d * porDia;
    return { cabem: com.filter(cabe), naoCabem: com.filter(l => !cabe(l)), semPaginas: fila.length - com.length };
  }

  return { iso, hoje, data, dias, somar, fimDoMes, ritmo, lidasNoDia, paginasNoMes, mesesDoAno, paginasNoAno,
    concluidosEm, metaDoAno, mediaPorDia, candidatos };
})();
