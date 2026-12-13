/* Nucleul aplicației: cursuri BNR, formatare, numere în litere și completarea șabloanelor .docx.
   Rulează atât în browser (window.Core) cât și în Node (module.exports) pentru teste. */
(function (G) {
  'use strict';
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

  /* ---------- Cursuri BNR ---------- */
  const Rates = {
    data: {}, keys: null,
    loadCompact(txt) {
      for (const it of String(txt).trim().split(',')) {
        const m = it.match(/^(\d\d)(\d\d)(\d\d)e(\d+)u(\d+)$/);
        if (!m) continue;
        const d = `20${m[1]}-${m[2]}-${m[3]}`;
        this.data[d] = Object.assign(this.data[d] || {}, { EUR: +m[4] / 1e4, USD: +m[5] / 1e4 });
      }
      this.keys = null;
    },
    /* XML oficial BNR (nbrfxrates.xml, nbrfxrates10days.xml, nbrfxratesYYYY.xml) */
    loadXml(xml) {
      let n = 0;
      const cubes = String(xml).matchAll(/<Cube\s+date="(\d{4}-\d{2}-\d{2})"\s*>([\s\S]*?)<\/Cube>/g);
      for (const c of cubes) {
        const o = this.data[c[1]] = this.data[c[1]] || {};
        for (const r of c[2].matchAll(/<Rate\s+currency="([A-Z]{3})"(?:\s+multiplier="(\d+)")?\s*>([\d.]+)<\/Rate>/g)) {
          o[r[1]] = +r[3] / (+r[2] || 1);
        }
        n++;
      }
      this.keys = null;
      return n;
    },
    lastDate() { this._k(); return this.keys[this.keys.length - 1]; },
    _k() { if (!this.keys) this.keys = Object.keys(this.data).sort(); },
    /* Cursul publicat la data actului; dacă e zi nelucrătoare, ultimul curs publicat înainte (max. 10 zile). */
    get(cur, date) {
      cur = String(cur || '').toUpperCase();
      if (!cur || cur === 'RON' || cur === 'LEI') return { rate: 1, date, exact: true };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null;
      this._k();
      let lo = 0, hi = this.keys.length - 1, best = -1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (this.keys[mid] <= date) { best = mid; lo = mid + 1; } else hi = mid - 1; }
      for (let i = best; i >= 0; i--) {
        const k = this.keys[i];
        if ((new Date(date) - new Date(k)) / 864e5 > 10) break;
        if (this.data[k][cur]) return { rate: this.data[k][cur], date: k, exact: k === date };
      }
      return null;
    }
  };

  /* ---------- Formatare ---------- */
  const fmt = (n, dec = 2) => {
    if (n === '' || n == null || isNaN(n)) return '';
    const s = Math.abs(+n).toFixed(dec); let [i, f] = s.split('.');
    i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (+n < 0 ? '-' : '') + i + (f ? ',' + f : '');
  };
  const round2 = n => Math.round((+n + Number.EPSILON) * 100) / 100;
  const dmy = iso => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}.${m[2]}.${m[1]}` : (iso || ''); };
  const parseNum = v => {
    if (typeof v === 'number') return v;
    let s = String(v ?? '').replace(/[^\d.,-]/g, '');
    if (!s) return NaN;
    const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc > ld) s = s.replace(/\./g, '').replace(',', '.');
    else if (ld > lc && lc >= 0) s = s.replace(/,/g, '');
    else if (lc === -1 && (s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
    return parseFloat(s);
  };

  /* ---------- Numere în litere (română) ---------- */
  const U = ['zero', 'unu', 'doi', 'trei', 'patru', 'cinci', 'șase', 'șapte', 'opt', 'nouă'];
  const TEEN = ['zece', 'unsprezece', 'doisprezece', 'treisprezece', 'paisprezece', 'cincisprezece', 'șaisprezece', 'șaptesprezece', 'optsprezece', 'nouăsprezece'];
  const TENS = ['', '', 'douăzeci', 'treizeci', 'patruzeci', 'cincizeci', 'șaizeci', 'șaptezeci', 'optzeci', 'nouăzeci'];
  const unit = (u, g) => u === 1 ? (g === 'f' ? 'una' : 'unu') : u === 2 ? (g === 'f' ? 'două' : 'doi') : U[u];
  const w2 = (r, g) => {
    if (r < 10) return unit(r, g);
    if (r < 20) return r === 12 && g === 'f' ? 'douăsprezece' : TEEN[r - 10];
    const t = Math.floor(r / 10), u = r % 10;
    return TENS[t] + (u ? ' și ' + unit(u, g) : '');
  };
  const w3 = (n, g) => {
    const h = Math.floor(n / 100), r = n % 100, out = [];
    if (h) out.push(h === 1 ? 'o sută' : (h === 2 ? 'două' : U[h]) + ' sute');
    if (r) out.push(w2(r, g));
    return out.join(' ');
  };
  const needsDe = n => { const r = n % 100; return n >= 20 && (r === 0 || r >= 20); };
  const words = (n, g = 'm') => {
    n = Math.floor(n);
    if (n === 0) return 'zero';
    const mil = Math.floor(n / 1e6), th = Math.floor(n / 1000) % 1000, rest = n % 1000, out = [];
    if (mil) out.push(mil === 1 ? 'un milion' : w3(mil, 'f') + (needsDe(mil) ? ' de' : '') + ' milioane');
    if (th) out.push(th === 1 ? 'o mie' : w3(th, 'f') + (needsDe(th) ? ' de' : '') + ' mii');
    if (rest) out.push(w3(rest, g));
    return out.join(' ');
  };
  const leiInLitere = x => {
    x = round2(x); const lei = Math.floor(x), bani = Math.round((x - lei) * 100);
    let s = lei === 1 ? 'un leu' : words(lei) + (needsDe(lei) ? ' de' : '') + ' lei';
    if (bani) s += ' și ' + (bani === 1 ? 'un ban' : words(bani) + (needsDe(bani) ? ' de' : '') + ' bani');
    return s;
  };

  /* ---------- Calcul rânduri ---------- */
  function computeRow(r) {
    const amount = parseNum(r.suma);
    const cur = (r.moneda || 'RON').toUpperCase();
    let rate = null, rateDate = null, exact = true, src = '';
    if (cur === 'RON') rate = 1;
    else if (r.cursManual !== '' && r.cursManual != null && !isNaN(parseNum(r.cursManual))) { rate = parseNum(r.cursManual); src = 'manual'; rateDate = r.data; }
    else { const g = Rates.get(cur, r.data); if (g) { rate = g.rate; rateDate = g.date; exact = g.exact; src = 'BNR'; } }
    const ron = rate != null && !isNaN(amount) ? round2(amount * rate) : null;
    return { amount, cur, rate, rateDate, exact, src, ron };
  }

  /* ---------- Etichete pentru memoriu ---------- */
  const joinRo = arr => arr.length <= 1 ? (arr[0] || '') : arr.slice(0, -1).join(', ') + ' și ' + arr[arr.length - 1];
  function catLabel(cats) {
    const order = ['Taxă de participare', 'Transport', 'Cazare', 'Diurnă', 'Taxă de publicare', 'Software și abonamente', 'Consumabile', 'Altele'];
    const u = [...new Set(cats)].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const s = joinRo(u.map((c, i) => i ? c.charAt(0).toLowerCase() + c.slice(1) : c));
    return s;
  }
  function groupByEvent(state) {
    const groups = new Map();
    for (const r of state.items) {
      if (!r.inDecont) continue;
      const c = computeRow(r);
      const key = (r.eveniment || '').trim() || '—';
      if (!groups.has(key)) groups.set(key, { eveniment: key === '—' ? '' : key, cats: [], sum: 0, rows: [] });
      const g = groups.get(key); g.cats.push(r.categorie || 'Altele'); g.sum = round2(g.sum + (c.ron || 0)); g.rows.push(r);
    }
    return [...groups.values()];
  }
  function totals(state) {
    let t = 0, missing = 0;
    for (const r of state.items) { if (!r.inDecont) continue; const c = computeRow(r); if (c.ron == null) missing++; else t = round2(t + c.ron); }
    return { total: t, missing };
  }

  /* ---------- Construire XML ---------- */
  const run = (text, o = {}) => `<w:r><w:rPr>${o.font ? '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/>' : ''}${o.b ? '<w:b/><w:bCs/>' : ''}${o.i ? '<w:i/><w:iCs/>' : ''}${o.u ? `<w:u w:val="${o.u === true ? 'single' : o.u}"/>` : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}${o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : ''}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
  const para = (pPr, runs) => `<w:p>${pPr || ''}${runs.join('')}</w:p>`;
  const BR = '</w:t></w:r><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:br/><w:t xml:space="preserve">';
  function fillTokens(xml, map) {
    return xml.replace(/\{\{(!?)([A-Z0-9_]+)\}\}/g, (_, raw, k) => {
      const v = map[k];
      if (raw) return v == null ? '' : v;
      return esc(v ?? '').replace(/\n/g, BR);
    });
  }
  async function zipDocx(JSZip, files, map, outType) {
    const z = new JSZip();
    for (const [name, c] of Object.entries(files)) {
      if (typeof c === 'string') z.file(name, name === 'word/document.xml' ? fillTokens(c, map) : c);
      else z.file(name, c.b64, { base64: true });
    }
    return z.generateAsync({ type: outType || 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
  }

  /* ---------- Decont de cheltuieli ---------- */
  function decontMap(T, state) {
    const p = state.profile || {}, d = state.decont || {};
    const rows = state.items.filter(r => r.inDecont);
    const { total } = totals(state);
    let rowsXml = '', foreign = 0;
    rows.forEach((r, i) => {
      const c = computeRow(r);
      let suma;
      if (c.cur === 'RON') suma = `${fmt(c.amount)} lei`;
      else {
        foreign++;
        suma = `${fmt(c.amount)} ${c.cur} = ${c.ron != null ? fmt(c.ron) : '……'} lei\ncurs ${c.cur} = ${c.rate != null ? fmt(c.rate, 4) : '……'}${c.rateDate && c.rateDate !== r.data ? ' (' + dmy(c.rateDate) + ')' : ''}`;
      }
      const felul = [r.tip, r.emitent].filter(Boolean).join(' ');
      const nrData = [r.numar, dmy(r.data)].filter(Boolean).join(' / ');
      rowsXml += fillTokens(T.row, { C0: (i + 1) + '.', C1: felul, C2: nrData, C3: suma, J: 'center' });
    });
    const pad = Math.max(0, 22 - rows.length - Math.ceil(foreign * 0.6));
    for (let i = 0; i < pad; i++) rowsXml += fillTokens(T.row, { J: 'center' });
    const avans = parseNum(d.avans);
    let dif = '';
    if (rows.length) {
      if (isNaN(avans)) dif = `${fmt(total)} (de primit)`;
      else { const x = round2(avans - total); dif = x > 0 ? `${fmt(x)} (de restituit)` : x < 0 ? `${fmt(-x)} (de primit)` : '0,00'; }
    }
    return {
      UNITATE: ' ' + (p.unitate || ''),
      NR_DECONT: d.nr ? ' ' + d.nr : '',
      SUBSEMNAT: p.nume ? (p.nume.toUpperCase() + ' ' + (p.prenume || '')).trim() : (p.prenume || ''),
      FUNCTIA: p.functia || '',
      DATA_AVANS: d.dataAvans ? dmy(d.dataAvans) : '',
      IN_BAZA: d.inBaza || '',
      AVANS: isNaN(avans) ? '' : fmt(avans),
      CHELT: rows.length ? fmt(total) : '',
      DIFERENTA: dif,
      ROWS: rowsXml,
      TOTAL: rows.length ? fmt(total) + ' lei' : '',
      TOTAL_LITERE: rows.length ? 'adică lei: ' + leiInLitere(total) : ''
    };
  }

  /* ---------- Memoriu justificativ ---------- */
  const PPR_LIST = '<w:pPr><w:spacing w:line="276" w:lineRule="auto"/><w:ind w:left="567" w:hanging="283"/><w:jc w:val="both"/></w:pPr>';
  const PPR_AVIZ = '<w:pPr><w:spacing w:line="360" w:lineRule="auto"/><w:ind w:firstLine="709"/><w:jc w:val="both"/></w:pPr>';
  const PPR_TEXT = '<w:pPr><w:spacing w:line="276" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr>';
  const pprOf = raw => (String(raw || '').match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0];

  function memoriuMap(T, state) {
    const P = T.parts, p = state.profile || {}, m = state.memoriu || {}, events = state.events || {};
    const { total } = totals(state);
    const mode = m.mode || 'dec';
    const box = on => ({ V: on ? '1' : '0', BOX: on ? '☒' : '☐' });
    const groups = groupByEvent(state);
    const evLine = g => {
      const e = events[g.eveniment] || {};
      const out = [run('• '), run(catLabel(g.cats) + ': ', { u: true })];
      if (g.eveniment) out.push(run('„' + g.eveniment + '”', { i: true, u: true }));
      if (e.locatie) out.push(run(', din ' + e.locatie, { u: true }));
      if (e.perioada) out.push(run(', pe perioada ' + e.perioada, { u: true }));
      out.push(run(' (' + fmt(g.sum) + ' lei)', { b: true }), run(';'));
      return para(PPR_LIST, out);
    };
    const nume = (p.prenume || '') && (p.nume || '') ? `${p.nume}, ${p.prenume}` : (p.nume || p.prenume || '');
    const map = {};
    const PB = `<w:pPr>${P.NUMPR}<w:ind w:left="5245" w:hanging="283"/><w:contextualSpacing/></w:pPr>`;
    map.P_NR = para(P.PPR_NR || '', [run('Nr. înregistrare: ', { i: true }), run(m.nr || '____________', { i: true }), run(' / ', { i: true }), run(m.data ? dmy(m.data) : '_____________', { i: true })]);
    map.P_SCHOLAR = para(PB, [run('Profil Google Scholar '), run('(' + (nume || 'nume, prenume') + ')', { i: true })]) +
      (p.scholar ? para(PB, [run(p.scholar, { i: true, sz: 16, color: '1F4E9A', u: true })]) : '');
    const orcid = (p.orcid || '').replace(/^https?:\/\/orcid\.org\//, '');
    map.P_ORCID = para(PB, [run('Cont ORCID: '), run('(' + (orcid || '0000-0000-0000-0000') + ')', { i: true })]) +
      (orcid ? para(PB, [run('https://orcid.org/' + orcid, { i: true, sz: 16, color: '1F4E9A', u: true })]) : '');
    const dec = box(mode === 'dec'), fac = box(mode === 'fac'), alo = box(mode === 'alo');
    Object.assign(map, { DEC_V: dec.V, DEC_BOX: dec.BOX, FAC_V: fac.V, FAC_BOX: fac.BOX, ALO_V: alo.V, ALO_BOX: alo.BOX });
    map.SUMA_DEC = mode === 'dec' ? run(fmt(total) + ' lei', { b: true, u: true }) : run('_________');
    map.LIST_DEC = mode === 'dec' && groups.length ? groups.map(evLine).join('') : P.RAW11;
    map.SUMA_FAC = mode === 'fac' ? fmt(total) + ' lei' : '___________';
    if (mode === 'fac') {
      const taxe = groups.filter(g => g.cats.includes('Taxă de participare'));
      map.P_TAXA = taxe.length ? para(pprOf(P.RAW14), [run('Taxa de participare: '), ...taxe.map((g, i) => { const e = events[g.eveniment] || {}; return run((i ? '; ' : '') + '„' + g.eveniment + '”' + (e.locatie ? ', ' + e.locatie : '') + (e.perioada ? ', ' + e.perioada : '') + ' (' + fmt(g.sum) + ' lei)', { i: true }); }), run(';')]) : P.RAW14;
    } else map.P_TAXA = P.RAW14;
    if (mode === 'fac' && m.pubTitlu) {
      map.P_PUBL = para(pprOf(P.RAW15), [run('Taxa de publicarea articolului cu titlul: '), run('„' + m.pubTitlu + '”', { i: true }), run(', în jurnalul '), run('„' + (m.pubJurnal || '') + '”', { i: true }), run(', ISSN: '), run(m.pubIssn || '__________', { i: true }), run(', încadrat în Quartila: '), run(m.pubQ || '_____', { i: true }), run(';')]);
    } else map.P_PUBL = P.RAW15;
    map.SUMA_ALO = mode === 'alo' ? run(fmt(total) + ' lei', { b: true, u: true }) : run('_______');
    if (mode === 'alo') {
      const lines = state.items.filter(r => r.inDecont).map(r => para(PPR_LIST, [run('• '), run(r.descriere || [r.tip, r.emitent].filter(Boolean).join(' ')), run(' (' + fmt(computeRow(r).ron || 0) + ' lei);')]));
      map.LIST_ALO = lines.join('') || P.RAW18;
    } else map.LIST_ALO = P.RAW18;
    map.AN_ANTERIOR = String(m.anAnterior || (new Date().getFullYear() - 1));
    const rez = String(m.rezultate || '').trim();
    map.REZULTATE = rez ? rez.split(/\n\s*\n|\n/).filter(Boolean).map(t => para(PPR_TEXT, [run(t.trim())])).join('') : P.RAW21;
    const sol = p.nume ? (p.nume.toUpperCase() + ' ' + (p.prenume || '')).trim() : '';
    map.P_SOL = sol ? para(pprOf(P.RAW23), [run(sol, { u: 'dotted' })]) : P.RAW23;
    const aviz = String(m.aviz || '').trim();
    map.AVIZ = aviz ? aviz.split(/\n\s*\n|\n/).map(t => t.trim()).filter(Boolean).map(t => para(PPR_AVIZ, [run(t)])).join('') : '';
    return map;
  }


  /* ---------- Etichetarea unui șablon Memoriu nou (descărcat de pe pagina UVT) ----------
     Caută paragrafele după text, nu după poziție, ca să funcționeze și cu versiunile din anii următori. */
  function tagMemoriu(files) {
    const x = files['word/document.xml'];
    const bStart = x.indexOf('<w:body>') + 8, bEnd = x.lastIndexOf('</w:body>');
    const head = x.slice(0, bStart), body = x.slice(bStart, bEnd);
    const re = /<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>|<w:tbl>[\s\S]*?<\/w:tbl>|<w:sectPr[\s\S]*?<\/w:sectPr>/g;
    const it = []; let m;
    while ((m = re.exec(body))) it.push(m[0]);
    const txt = s => (s.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join('');
    const T = it.map(txt);
    const find = (rx, from = 0) => { for (let i = from; i < it.length; i++) if (!it[i].startsWith('<w:tbl') && rx.test(T[i])) return i; return -1; };
    const isEmpty = i => i >= 0 && i < it.length && it[i].startsWith('<w:p') && !T[i].trim() && !/<w:drawing|<w:br w:type="page"|<w:sectPr/.test(it[i]);
    const ppr = p => (p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0];
    const out = it.slice(); const P = {}; const need = [];
    const req = (i, what) => { if (i < 0) need.push(what); return i; };
    const box = (p, k) => p.replace(/<w14:checked w14:val="0"\/>/, `<w14:checked w14:val="{{${k}_V}}"/>`).replace(/<w:t>☐<\/w:t>/, `<w:t>{{${k}_BOX}}</w:t>`);
    const iNr = req(find(/Nr\. înregistrare/), 'Nr. înregistrare');
    if (iNr >= 0) { P.PPR_NR = ppr(it[iNr]); out[iNr] = '{{!P_NR}}'; }
    const iSch = req(find(/Google Scholar/), 'Google Scholar'), iOr = req(find(/ORCID/), 'ORCID');
    if (iSch >= 0) { P.NUMPR = (it[iSch].match(/<w:numPr>[\s\S]*?<\/w:numPr>/) || [''])[0]; P.PPR_SCHOLAR = ppr(it[iSch]); out[iSch] = '{{!P_SCHOLAR}}'; }
    if (iOr >= 0) { P.PPR_ORCID = ppr(it[iOr]); out[iOr] = '{{!P_ORCID}}'; }
    const iAp = find(/^\s*Aprobat,?\s*$/); if (isEmpty(iAp + 1)) out[iAp + 1] = '';
    const iCat = find(/Către Conducerea/); if (isEmpty(iCat - 1)) out[iCat - 1] = '';
    const iDec = req(find(/decontarea/), 'decontarea');
    if (iDec >= 0) {
      let p = box(it[iDec], 'DEC');
      const a = p.indexOf('sumei de:'), b = p.indexOf('în vederea');
      if (a > 0 && b > a) {
        const rs = p.lastIndexOf('<w:r', a), rs2 = p.lastIndexOf('<w:r>', a) > p.lastIndexOf('<w:r ', a) ? p.lastIndexOf('<w:r>', a) : p.lastIndexOf('<w:r ', a);
        const rb = Math.max(p.lastIndexOf('<w:r>', b), p.lastIndexOf('<w:r ', b)), re2 = p.indexOf('</w:r>', b) + 6;
        const after = txt(p.slice(rb, re2)); const afterTxt = after.slice(after.indexOf('în vederea'));
        p = p.slice(0, rs2) + run(' sumei de: ') + '{{!SUMA_DEC}}' + run(' ' + afterTxt) + p.slice(re2);
        void rs;
      }
      out[iDec] = p; P.RAW11 = it[iDec + 1]; out[iDec + 1] = '{{!LIST_DEC}}';
    }
    const iFac = req(find(/plata facturii/), 'plata facturii');
    if (iFac >= 0) {
      out[iFac] = box(it[iFac], 'FAC').replace(/în valoare de _+/, 'în valoare de {{SUMA_FAC}}');
      const iT = find(/Taxa de participare/, iFac + 1), iPb = find(/Taxa de publicare/, iFac + 1);
      if (iT >= 0) { P.RAW14 = it[iT]; out[iT] = '{{!P_TAXA}}'; }
      if (iPb >= 0) { P.RAW15 = it[iPb]; out[iPb] = '{{!P_PUBL}}'; }
    }
    const iAlo = req(find(/alocarea fondurilor/), 'alocarea fondurilor');
    if (iAlo >= 0) {
      let p = box(it[iAlo], 'ALO');
      const k = p.indexOf('în valoare de'); const e = p.indexOf('pentru achizi');
      if (k > 0 && e > k) { const r1 = p.indexOf('</w:r>', k) + 6; const r2 = Math.max(p.lastIndexOf('<w:r>', e), p.lastIndexOf('<w:r ', e)); if (r2 >= r1) p = p.slice(0, r1) + '{{!SUMA_ALO}}' + p.slice(r2); }
      out[iAlo] = p; P.RAW18 = it[iAlo + 1]; out[iAlo + 1] = '{{!LIST_ALO}}';
    }
    const iAn = req(find(/pe parcursul anului/), 'rezultate an anterior');
    if (iAn >= 0) {
      const flat = it[iAn].replace(/(anului\s*)((?:<[^>]+>)*?)(\d)((?:<[^>]+>)*?)(\d)((?:<[^>]+>)*?)(\d)((?:<[^>]+>)*?)(\d)/, (m0, a, g1, d1, g2, d2, g3, d3, g4, d4) => a + '{{AN_ANTERIOR}}' + g1 + g2 + g3 + g4);
      out[iAn] = flat; P.RAW21 = it[iAn + 1]; out[iAn + 1] = '{{!REZULTATE}}';
    }
    const iSol = req(find(/^\s*Solicitant/), 'Solicitant');
    let iTbl = it.findIndex((s, i) => i > iSol && s.startsWith('<w:tbl') && /Aviz/.test(T[i]));
    if (iSol >= 0) { P.RAW23 = it[iSol + 1] || ''; out[iSol + 1] = '{{!P_SOL}}'; }
    if (iSol >= 0 && iTbl > 0) {
      for (let i = iSol + 2; i < iTbl; i++) out[i] = '';
      if (!/<w:br w:type="page"\/>/.test(it[iTbl])) out[iSol + 2] = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    } else need.push('tabelul de avize');
    const iAv = req(find(/AVIZ DE OPORTUNITATE/), 'AVIZ DE OPORTUNITATE');
    if (iAv >= 0) {
      let i = iAv + 1; out[i] = '{{!AVIZ}}'; i++;
      while (i < it.length && isEmpty(i)) out[i++] = '';
      // tot ce urmează (pagina de informare) se scoate, păstrând secțiunea finală
      for (; i < it.length; i++) if (!it[i].startsWith('<w:sectPr')) out[i] = /<w:sectPr/.test(it[i]) ? '<w:p><w:pPr>' + it[i].match(/<w:sectPr[\s\S]*?<\/w:sectPr>/)[0] + '</w:pPr></w:p>' : '';
    }
    if (need.length) throw new Error('Nu am recunoscut în șablon: ' + need.join(', '));
    const nf = Object.assign({}, files);
    nf['word/document.xml'] = head + out.join('') + x.slice(bEnd);
    return { files: nf, parts: P };
  }


  /* ---------- Citire fără AI: extrage nr., dată, sumă, monedă din textul unui act ---------- */
  const LUNI = { ian:1, ianuarie:1, jan:1, january:1, feb:2, februarie:2, february:2, mar:3, martie:3, march:3, apr:4, aprilie:4, april:4, mai:5, may:5, iun:6, iunie:6, jun:6, june:6, iul:7, iulie:7, jul:7, july:7, aug:8, august:8, sep:9, sept:9, septembrie:9, september:9, oct:10, octombrie:10, october:10, noi:11, nov:11, noiembrie:11, november:11, dec:12, decembrie:12, december:12 };
  const pad = n => String(n).padStart(2, '0');
  function findDates(t) {
    const out = [];
    for (const m of t.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/g)) { let y = +m[3]; if (y < 100) y += 2000; const d = +m[1], mo = +m[2]; if (d <= 31 && mo <= 12 && y > 2000 && y < 2100) out.push({ i: m.index, v: `${y}-${pad(mo)}-${pad(d)}` }); }
    for (const m of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) out.push({ i: m.index, v: m[0] });
    for (const m of t.matchAll(/\b(\d{1,2})\s+([A-Za-zăâîșțĂÂÎȘȚ]{3,10})\.?\s+(\d{4})\b/g)) { const mo = LUNI[m[2].toLowerCase()]; if (mo) out.push({ i: m.index, v: `${m[3]}-${pad(mo)}-${pad(+m[1])}` }); }
    return out.sort((a, b) => a.i - b.i);
  }
  const CUR_RE = '(RON|LEI|Lei|lei|EUR|EURO|Euro|€|USD|\\$|GBP|£|CHF)';
  const normCur = c => ({ 'LEI': 'RON', 'Lei': 'RON', 'lei': 'RON', '€': 'EUR', 'EURO': 'EUR', 'Euro': 'EUR', '$': 'USD', '£': 'GBP' }[c] || c || '');
  function extractFromText(text) {
    const t = String(text || '').replace(/ /g, ' ');
    const low = t.toLowerCase();
    const tip = /chitan/.test(low) ? 'Chitanță' : /factur|invoice/.test(low) ? 'Factură' : /bon fiscal/.test(low) ? 'Bon fiscal' : /confirmare plat|payment confirmation|transfer credit/.test(low) ? 'Confirmare plată bancară' : /receipt|dovad|proof of payment/.test(low) ? 'Dovadă de plată' : /bilet|ticket|boarding/.test(low) ? 'Bilet' : 'Altul';
    // suma: preferă rândurile cu „total de plată / amount paid / total”, ultima apariție
    const NUM = '(?<![\\d.,])(\\d{1,3}(?:[.\\s]\\d{3})*(?:[.,]\\d{1,2})|\\d+(?:[.,]\\d{1,2})?)';
    const keys = ['total de plat[aă]', 'total plat[aă]', 'amount paid', 'suma de plat[aă]', 'total general', 'total', 'suma', 'valoare', 'amount'];
    let suma = NaN, cur = '';
    for (const k of keys) {
      const re = new RegExp(k + '[^\\d\\n€$£]{0,40}?(?:' + CUR_RE + '\\s*)?' + NUM + '\\s*' + CUR_RE + '?', 'gi');
      const ms = [...t.matchAll(re)];
      if (ms.length) { const m = ms[ms.length - 1]; suma = parseNum(m[2]); cur = normCur(m[1] || m[3]); if (!isNaN(suma) && suma > 0) break; }
    }
    if (isNaN(suma)) { const ms = [...t.matchAll(new RegExp(NUM + '\\s*' + CUR_RE, 'g'))]; if (ms.length) { const best = ms.map(m => ({ v: parseNum(m[1]), c: normCur(m[2]) })).sort((a, b) => b.v - a.v)[0]; suma = best.v; cur = best.c; } }
    if (!cur) { const c = t.match(new RegExp(CUR_RE)); cur = c ? normCur(c[1]) : 'RON'; }
    // număr
    let numar = '';
    const nm = t.match(/seria\s*([A-Z]{1,6})\s*(?:nr\.?|num[aă]r)?\s*[:.]?\s*(\d{2,12})/i) || t.match(/factur[aă]\s*(?:fiscal[aă])?\s*(?:seria\s*)?([A-Z]{1,6})?\s*(?:nr\.?|num[aă]r(?:ul)?)?\s*[:.#]?\s*(\d{2,12})/i)
      || t.match(/(?:invoice|receipt|chitan[țt][aă])\s*(?:no\.?|number|nr\.?)?\s*[:#]?\s*([A-Z]{0,6})[\s-]?(\d{3,12})/i) || t.match(/\bnr\.?\s*[:#]?\s*([A-Z]{0,6})\s?(\d{3,12})/i)
      || t.match(/(?:reference|referin[țt][aă])\s*[:#]?\s*()([\w-]{5,20})/i);
    if (nm) numar = [nm[1], nm[2]].filter(Boolean).join(' ').trim();
    // data: preferă „data emiterii / data / date”
    let data = '';
    const dk = t.search(/data emiterii|data facturii|data:|issue date|invoice date|transaction date|data plății|date:/i);
    const ds = findDates(t);
    if (ds.length) data = (dk >= 0 ? (ds.find(d => d.i >= dk) || ds[0]) : ds[0]).v;
    // emitent
    let emitent = '';
    const em = t.match(/(?:furnizor|emitent|unitatea|supplier|seller|vânzător)\s*:?\s*\n?\s*([^\n]{3,70})/i);
    if (em) emitent = em[1].replace(/^[:\s]+/, '').trim();
    else { const f = t.split('\n').map(x => x.trim()).find(x => /[A-Za-z]{3}/.test(x) && x.length < 60); emitent = f || ''; }
    if (/booking\.com/i.test(t)) emitent = 'Booking.com';
    const cat = /cazare|hotel|accommodation/i.test(t) ? 'Cazare' : /zbor|flight|airline|→|otopeni|tarom|wizz|ryanair|tren|cfr|bilet|ticket|transport/i.test(t) ? 'Transport' : /taxa de participare|participare|registration|conference fee/i.test(t) ? 'Taxă de participare' : /publicare|apc|article processing/i.test(t) ? 'Taxă de publicare' : 'Altele';
    if (isNaN(suma) && !data && !numar) return null;
    const om = t.match(new RegExp('(?:orig(?:inal)?|suma original[aă])\\s*:?\\s*' + NUM + '\\s*' + CUR_RE, 'i'));
    return { suma_in_alta_moneda: om ? { suma: parseNum(om[1]), moneda: normCur(om[2]) } : null, tip_act: tip, emitent, numar, data, suma: isNaN(suma) ? '' : suma, moneda: cur || 'RON', categorie: cat, descriere: '', eveniment: {}, este_dovada_plata_bancara: tip === 'Confirmare plată bancară' };
  }

  /* ---------- Aviz de oportunitate fără AI, după modelul unui aviz real ---------- */
  const GEN = { 'contabilitate': 'contabilității', 'economie': 'economiei', 'finanțe': 'finanțelor', 'informatică economică': 'informaticii economice', 'management': 'managementului', 'marketing': 'marketingului' };
  const CAT_ART = { 'Taxă de participare': 'taxele de participare', 'Transport': 'transportul', 'Cazare': 'cazarea', 'Diurnă': 'diurna', 'Taxă de publicare': 'taxa de publicare', 'Software și abonamente': 'abonamentele și aplicațiile software', 'Consumabile': 'consumabilele', 'Altele': 'cheltuielile aferente' };
  function avizTemplate(o) {
    const dom = o.domeniu ? 'domeniul ' + (GEN[o.domeniu.toLowerCase()] || o.domeniu) : 'domeniul de specialitate';
    const who = o.who || 'solicitantul';
    const cats = [...new Set(o.cats)].map(c => CAT_ART[c] || c.toLowerCase());
    let ce = joinRo(cats); ce = ce ? ce.charAt(0).toUpperCase() + ce.slice(1) : 'Cheltuielile';
    const evs = o.events || [];
    const conf = evs.some(e => /confer|congres|symposium|simpozion/i.test(e));
    const evNoun = evs.length > 1 ? (conf ? 'conferințele internaționale' : 'evenimentele științifice') : (conf ? 'conferința internațională' : 'evenimentul științific');
    const evRef = evs.length > 1 ? (conf ? 'aceste conferințe' : 'aceste evenimente') : (conf ? 'această conferință' : 'acest eveniment');
    const p = [];
    p.push(`Pentru a sprijini dezvoltarea competențelor profesionale și alinierea la bunele practici internaționale din ${dom}, se propune aprobarea următoarelor plăți:`);
    if (o.pub) p.push(`${ce} pentru ${who}, în vederea publicării articolului „${o.pub}”${o.jurnal ? ` în jurnalul ${o.jurnal}` : ''}.`);
    else p.push(`${ce} pentru ${who}${evs.length ? `, în vederea participării la ${evNoun} ${joinRo(evs)}` : ''}.`);
    if (o.pub) p.push(`Publicarea acestui articol oferă ${who} oportunitatea de a-și valorifica rezultatele cercetării într-o revistă cu vizibilitate internațională și de a se raporta critic la evoluțiile recente din ${dom}. Totodată, publicarea contribuie la consolidarea profilului științific al autorului și la creșterea numărului de lucrări cu afiliere la Universitatea de Vest din Timișoara.`);
    else p.push(`Participarea la ${evRef} oferă ${who} oportunitatea de a-și consolida competențele de cercetare și de comunicare științifică, de a valorifica rezultatele proprii în contexte internaționale și de a se raporta critic la evoluțiile recente din ${dom}. Totodată, implicarea activă în sesiunile științifice și în schimburile de idei va contribui la dezvoltarea unei perspective interdisciplinare, la identificarea de noi direcții de cercetare și la extinderea rețelei profesionale și academice. Prin aceste demersuri, ${who} nu doar își consolidează profilul profesional și vizibilitatea academică, ci contribuie și la creșterea prestigiului Universității de Vest din Timișoara, prin reprezentarea instituției în contexte științifice internaționale, facilitarea de noi colaborări și promovarea rezultatelor de cercetare realizate sub egida acesteia.`);
    if (o.idei) p.push(o.idei.trim().replace(/\s*[–—]\s*/g, ', ').replace(/([^.!?])$/, '$1.'));
    p.push(`Prin ${o.pub ? 'această publicare' : 'participarea la ' + (evs.length > 1 ? 'aceste evenimente' : 'acest eveniment')}, se facilitează alinierea la standardele internaționale de cercetare și inovare, precum și integrarea celor mai recente perspective, metodologii și instrumente în activitatea didactică și științifică a instituției.`);
    p.push(`Sprijinind ${o.pub ? 'publicarea rezultatelor cercetării' : 'participarea la ' + (evs.length > 1 ? 'aceste ' + (conf ? 'conferințe internaționale' : 'evenimente') : (conf ? 'această conferință internațională' : 'acest eveniment'))}, Universitatea de Vest din Timișoara consolidează cultura performanței academice și implicarea activă în evoluția domeniilor emergente, contribuind la dezvoltarea unei comunități academice conectate global.`);
    return p.join('\n\n');
  }

  const DOCS = {
    decont: { title: 'Decont de cheltuieli', file: s => `Decont_de_cheltuieli${s.profile?.nume ? '_' + s.profile.nume : ''}.docx`, map: decontMap },
    memoriu: { title: 'Memoriu justificativ (Grant DEVELOP)', file: s => `Memoriu_GRANT_DEVELOP${s.profile?.nume ? '_' + s.profile.nume : ''}.docx`, map: memoriuMap }
  };
  async function buildDoc(JSZip, templates, id, state, outType) {
    const T = templates[id];
    return zipDocx(JSZip, T.files, DOCS[id].map(T, state), outType);
  }

  const Core = { esc, Rates, fmt, round2, dmy, parseNum, words, leiInLitere, computeRow, totals, groupByEvent, catLabel, DOCS, buildDoc, tagMemoriu, extractFromText, avizTemplate };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core; else G.Core = Core;
})(typeof window !== 'undefined' ? window : globalThis);
