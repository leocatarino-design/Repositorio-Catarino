/* Armazenamento local (localStorage) e regras de negócio da Arena Primos Beach. */
(function () {
  const KEY = 'arena-primos-beach:v1';

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => isoDate(new Date());

  function seed() {
    const quadras = [
      { id: uid(), nome: 'Quadra 1', modalidade: 'Beach Tennis', precoHora: 120 },
      { id: uid(), nome: 'Quadra 2', modalidade: 'Beach Tennis', precoHora: 120 },
      { id: uid(), nome: 'Quadra 3', modalidade: 'Vôlei de Praia', precoHora: 100 },
      { id: uid(), nome: 'Quadra 4', modalidade: 'Futevôlei', precoHora: 100 },
    ];
    const planos = [
      { id: uid(), nome: 'Aulas 2x/semana', valor: 280 },
      { id: uid(), nome: 'Aulas 3x/semana', valor: 380 },
      { id: uid(), nome: 'Horário fixo mensal', valor: 420 },
    ];
    const produtos = [
      { id: uid(), nome: 'Água 500ml', categoria: 'Bebidas', preco: 5, estoque: 48 },
      { id: uid(), nome: 'Isotônico', categoria: 'Bebidas', preco: 9, estoque: 24 },
      { id: uid(), nome: 'Água de coco', categoria: 'Bebidas', preco: 10, estoque: 20 },
      { id: uid(), nome: 'Cerveja lata', categoria: 'Bebidas', preco: 8, estoque: 60 },
      { id: uid(), nome: 'Açaí 300ml', categoria: 'Lanches', preco: 18, estoque: 15 },
      { id: uid(), nome: 'Bola de beach tennis', categoria: 'Loja', preco: 25, estoque: 12 },
      { id: uid(), nome: 'Aluguel de raquete', categoria: 'Aluguel', preco: 15, estoque: 999 },
    ];
    return {
      config: { nome: 'Arena Primos Beach', abre: 6, fecha: 23, diaVencimento: 10, tema: 'sistema', cor: '#2f6fd6', logo: null },
      quadras, planos, produtos,
      clientes: [], reservas: [], mensalidades: [], vendas: [], lancamentos: [],
      turmas: [], presencas: [], equipe: [], fechamentos: [], comunicados: [],
    };
  }

  let state;
  try { const salvo = JSON.parse(window.localStorage && localStorage.getItem(KEY)); state = salvo ? { ...seed(), ...salvo } : seed(); } catch (e) { state = seed(); }
  // migração: despesas antigas sem status passam a ser pagas
  state.lancamentos.forEach((l) => { if (l.tipo === 'saida' && l.pago === undefined) l.pago = true; });
  if (!state.config.tema) state.config.tema = 'sistema';
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { if (e && e.name === 'QuotaExceededError') throw new Error('Sem espaço para salvar no aparelho. Use uma logo menor ou faça backup e limpe dados antigos.'); }
  };
  save();

  const listeners = [];
  function commit() { save(); listeners.forEach((fn) => fn()); }

  const byId = (col, id) => state[col].find((x) => x.id === id);
  function upsert(col, obj) {
    if (!obj.id) { obj.id = uid(); state[col].push(obj); }
    else {
      const i = state[col].findIndex((x) => x.id === obj.id);
      if (i >= 0) state[col][i] = { ...state[col][i], ...obj }; else state[col].push(obj);
    }
    return byId(col, obj.id);
  }
  function remove(col, id) { state[col] = state[col].filter((x) => x.id !== id); }

  /* Lançamento financeiro vinculado a uma origem (reserva, mensalidade, venda). */
  function syncLancamento(origemTipo, origemId, dados) {
    state.lancamentos = state.lancamentos.filter((l) => !(l.origem && l.origem.tipo === origemTipo && l.origem.id === origemId));
    if (dados) state.lancamentos.push({ id: uid(), tipo: 'entrada', origem: { tipo: origemTipo, id: origemId }, ...dados });
  }

  function clienteNome(id, fallback) { const c = id && byId('clientes', id); return c ? c.nome : (fallback || 'Avulso'); }

  /* ---------- Reservas ---------- */
  const diaSemana = (iso) => new Date(iso + 'T12:00:00').getDay();
  /* Aulas das turmas que acontecem numa data (ocupam a quadra na agenda). */
  function sessoesTurma(data) {
    const d = diaSemana(data);
    return state.turmas.filter((t) => t.ativa !== false && (t.dias || []).includes(d) && (!t.inicio || t.inicio <= data))
      .map((t) => ({ id: 'turma:' + t.id, turmaId: t.id, quadraId: t.quadraId, data, hora: Number(t.hora), duracao: Number(t.duracao || 1), tipo: 'turma', nome: t.nome }));
  }
  function conflito(r) {
    const sobrepoe = (o) => o.quadraId === r.quadraId && o.hora < r.hora + r.duracao && r.hora < o.hora + o.duracao;
    const res = state.reservas.find((o) => o.id !== r.id && o.data === r.data && sobrepoe(o));
    if (res) return res;
    const t = sessoesTurma(r.data).find(sobrepoe);
    return t ? { ...t, clienteNome: 'Turma ' + t.nome } : null;
  }
  function syncReserva(r) {
    const q = byId('quadras', r.quadraId);
    syncLancamento('reserva', r.id, r.pago && r.valor > 0 ? {
      data: r.pagoEm || r.data, valor: Number(r.valor), categoria: r.tipo === 'aula' ? 'Aulas' : 'Locação de quadra',
      descricao: `${q ? q.nome : 'Quadra'} · ${clienteNome(r.clienteId, r.clienteNome)} · ${r.data} ${pad(r.hora)}h`, forma: r.forma,
    } : null);
  }
  function salvarReserva(dados, repetirSemanas = 1) {
    const criadas = [];
    const grupo = repetirSemanas > 1 ? uid() : dados.grupo;
    for (let i = 0; i < repetirSemanas; i++) {
      const d = new Date(dados.data + 'T12:00:00');
      d.setDate(d.getDate() + 7 * i);
      const r = { ...dados, data: isoDate(d), grupo };
      if (i > 0) { delete r.id; r.pago = false; delete r.pagoEm; }
      const c = conflito(r);
      if (c) {
        if (i === 0) throw new Error(`Conflito com ${clienteNome(c.clienteId, c.clienteNome)} às ${pad(c.hora)}h.`);
        continue; // semanas seguintes com conflito são puladas
      }
      if (r.pago && !r.pagoEm) r.pagoEm = today();
      if (!r.pago) delete r.pagoEm;
      const salvo = upsert('reservas', r);
      syncReserva(salvo);
      criadas.push(salvo);
    }
    commit();
    return { criadas: criadas.length, puladas: repetirSemanas - criadas.length };
  }
  function excluirReserva(id, todasDoGrupo) {
    const r = byId('reservas', id);
    const alvos = todasDoGrupo && r.grupo ? state.reservas.filter((x) => x.grupo === r.grupo && x.data >= r.data) : [r];
    alvos.forEach((x) => { remove('reservas', x.id); syncLancamento('reserva', x.id, null); });
    commit();
  }

  /* ---------- Clientes ---------- */
  function salvarCliente(c) { const s = upsert('clientes', c); commit(); return s; }
  function excluirCliente(id) {
    state.turmas.forEach((t) => { t.alunos = (t.alunos || []).filter((a) => a !== id); });
    if (state.reservas.some((r) => r.clienteId === id && r.data >= today()))
      throw new Error('Cliente possui reservas futuras. Exclua-as antes ou inative o cliente.');
    remove('clientes', id);
    state.mensalidades.filter((m) => m.clienteId === id && !m.pago).forEach((m) => remove('mensalidades', m.id));
    commit();
  }

  /* ---------- Mensalidades ---------- */
  function gerarMensalidades(competencia) {
    const [y, m] = competencia.split('-').map(Number);
    const venc = `${competencia}-${pad(Math.min(state.config.diaVencimento, new Date(y, m, 0).getDate()))}`;
    let n = 0;
    state.clientes.filter((c) => c.ativo !== false && c.planoId).forEach((c) => {
      if (state.mensalidades.some((x) => x.clienteId === c.id && x.competencia === competencia)) return;
      const p = byId('planos', c.planoId);
      if (!p) return;
      state.mensalidades.push({ id: uid(), clienteId: c.id, planoId: p.id, competencia, vencimento: venc, valor: Number(p.valor), pago: false });
      n++;
    });
    commit();
    return n;
  }
  function pagarMensalidade(id, pago, forma) {
    const m = byId('mensalidades', id);
    m.pago = pago; m.forma = pago ? forma : undefined; m.pagoEm = pago ? today() : undefined;
    const p = byId('planos', m.planoId);
    syncLancamento('mensalidade', id, pago ? {
      data: m.pagoEm, valor: m.valor, categoria: 'Mensalidades', forma,
      descricao: `${clienteNome(m.clienteId)} · ${p ? p.nome : 'Plano'} · ${m.competencia}`,
    } : null);
    commit();
  }
  function excluirMensalidade(id) { remove('mensalidades', id); syncLancamento('mensalidade', id, null); commit(); }

  /* ---------- Bar & Loja ---------- */
  function salvarProduto(p) { const s = upsert('produtos', p); commit(); return s; }
  function excluirProduto(id) { remove('produtos', id); commit(); }
  function registrarVenda(itens, forma, clienteId) {
    for (const it of itens) {
      const p = byId('produtos', it.produtoId);
      if (!p || p.estoque < it.qtd) throw new Error(`Estoque insuficiente de ${it.nome}.`);
    }
    itens.forEach((it) => { byId('produtos', it.produtoId).estoque -= it.qtd; });
    const total = itens.reduce((s, it) => s + it.qtd * it.preco, 0);
    const v = { id: uid(), data: today(), hora: new Date().toTimeString().slice(0, 5), itens, total, forma, clienteId: clienteId || null };
    state.vendas.push(v);
    syncLancamento('venda', v.id, {
      data: v.data, valor: total, categoria: 'Bar & Loja', forma,
      descricao: itens.map((i) => `${i.qtd}× ${i.nome}`).join(', '),
    });
    commit();
    return v;
  }
  function cancelarVenda(id) {
    const v = byId('vendas', id);
    v.itens.forEach((it) => { const p = byId('produtos', it.produtoId); if (p) p.estoque += it.qtd; });
    remove('vendas', id); syncLancamento('venda', id, null); commit();
  }

  /* ---------- Financeiro ---------- */
  function salvarLancamento(l) { const s = upsert('lancamentos', l); commit(); return s; }
  function excluirLancamento(id) {
    const l = byId('lancamentos', id);
    if (l && l.origem) throw new Error('Este lançamento é automático. Altere-o pela reserva, mensalidade ou venda de origem.');
    remove('lancamentos', id); commit();
  }

  function pagarDespesa(id, pago, forma) {
    const l = byId('lancamentos', id);
    l.pago = pago; l.pagoEm = pago ? today() : undefined; if (forma) l.forma = forma;
    commit();
  }

  /* ---------- Turmas & presença ---------- */
  function salvarTurma(t) {
    const tmp = { ...t };
    // a turma não pode ocupar quadra já reservada no mesmo dia da semana/horário de outra turma
    const outra = state.turmas.find((o) => o.id !== t.id && o.ativa !== false && o.quadraId === t.quadraId &&
      (o.dias || []).some((d) => (t.dias || []).includes(d)) && Number(o.hora) < Number(t.hora) + Number(t.duracao) && Number(t.hora) < Number(o.hora) + Number(o.duracao));
    if (outra && t.ativa !== false) throw new Error(`Conflito com a turma ${outra.nome} na mesma quadra e horário.`);
    const s2 = upsert('turmas', tmp); commit(); return s2;
  }
  function excluirTurma(id) {
    remove('turmas', id);
    state.presencas = state.presencas.filter((p) => p.turmaId !== id);
    commit();
  }
  function marcarPresenca(turmaId, clienteId, data, presente) {
    state.presencas = state.presencas.filter((p) => !(p.turmaId === turmaId && p.clienteId === clienteId && p.data === data));
    if (presente) state.presencas.push({ id: uid(), turmaId, clienteId, data });
    commit();
  }
  function ultimaPresenca(clienteId) {
    return state.presencas.filter((p) => p.clienteId === clienteId).reduce((m, p) => (p.data > m ? p.data : m), '');
  }

  /* ---------- Equipe & remuneração ---------- */
  function salvarMembro(m) { const s2 = upsert('equipe', m); commit(); return s2; }
  function excluirMembro(id) {
    if (state.turmas.some((t) => t.professorId === id)) throw new Error('Este profissional é responsável por turmas. Troque o professor das turmas antes.');
    remove('equipe', id); commit();
  }
  function aulasDadas(membroId, competencia) {
    const turmas = new Set(state.turmas.filter((t) => t.professorId === membroId).map((t) => t.id));
    return new Set(state.presencas.filter((p) => turmas.has(p.turmaId) && p.data.startsWith(competencia)).map((p) => p.turmaId + p.data)).size;
  }
  function previaFechamento(competencia) {
    return state.equipe.filter((m) => m.ativo !== false).map((m) => {
      const aulas = aulasDadas(m.id, competencia);
      const fixo = Number(m.salarioFixo || 0), valorAula = Number(m.valorAula || 0);
      const feito = state.fechamentos.find((f) => f.membroId === m.id && f.competencia === competencia);
      return { membroId: m.id, nome: m.nome, funcao: m.funcao, fixo, aulas, valorAula, total: fixo + aulas * valorAula, feito };
    });
  }
  function fecharPeriodo(competencia, vencimento) {
    let n = 0;
    previaFechamento(competencia).forEach((p) => {
      if (p.feito || p.total <= 0) return;
      const l = { id: uid(), tipo: 'saida', data: vencimento, valor: p.total, pago: false, categoria: 'Salários / professores',
        descricao: `Remuneração ${p.nome} · ${competencia} (fixo ${p.fixo.toFixed(2)} + ${p.aulas} aulas)` };
      state.lancamentos.push(l);
      state.fechamentos.push({ id: uid(), membroId: p.membroId, competencia, fixo: p.fixo, aulas: p.aulas, valorAula: p.valorAula, total: p.total, lancamentoId: l.id, criadoEm: today() });
      n++;
    });
    commit();
    return n;
  }

  /* ---------- Comunicados ---------- */
  function salvarComunicado(c) { const s2 = upsert('comunicados', { data: today(), ...c }); commit(); return s2; }
  function excluirComunicado(id) { remove('comunicados', id); commit(); }

  /* ---------- Configuração / backup ---------- */
  function salvarConfig(cfg) { state.config = { ...state.config, ...cfg }; commit(); }
  function salvarQuadra(q) { const s = upsert('quadras', q); commit(); return s; }
  function excluirQuadra(id) {
    if (state.reservas.some((r) => r.quadraId === id && r.data >= today())) throw new Error('Quadra possui reservas futuras.');
    remove('quadras', id); commit();
  }
  function salvarPlano(p) { const s = upsert('planos', p); commit(); return s; }
  function excluirPlano(id) {
    if (state.clientes.some((c) => c.planoId === id)) throw new Error('Há clientes neste plano.');
    remove('planos', id); commit();
  }
  function exportar() { return JSON.stringify(state, null, 2); }
  function importar(json) {
    const d = JSON.parse(json);
    if (!d || !Array.isArray(d.quadras) || !Array.isArray(d.reservas)) throw new Error('Arquivo de backup inválido.');
    state = { ...seed(), ...d }; commit();
  }
  function resetar() { state = seed(); commit(); }

  window.Store = {
    get state() { return state; }, onChange: (fn) => listeners.push(fn),
    uid, pad, isoDate, today, byId, clienteNome,
    salvarReserva, excluirReserva, conflito,
    salvarCliente, excluirCliente,
    gerarMensalidades, pagarMensalidade, excluirMensalidade,
    salvarProduto, excluirProduto, registrarVenda, cancelarVenda,
    salvarLancamento, excluirLancamento, pagarDespesa,
    sessoesTurma, salvarTurma, excluirTurma, marcarPresenca, ultimaPresenca,
    salvarMembro, excluirMembro, aulasDadas, previaFechamento, fecharPeriodo,
    salvarComunicado, excluirComunicado,
    salvarConfig, salvarQuadra, excluirQuadra, salvarPlano, excluirPlano,
    exportar, importar, resetar,
  };
})();
