// Zitto e pedala – Progressi: grafici di miglioramento (3 per pagina) e riassunto a voce
// Indicatori: efficienza (metri per battito), prova di controllo, recupero del battito, volume settimanale.
// Deriva del battito e VO2max verranno aggiunti con l'ellittica vera (servono Watt affidabili).
'use strict';

// ---------- Recupero del battito: quanti battiti scendono nel primo minuto dopo la fine ----------
// Si misura da solo se il cardio resta collegato; il valore va nel record dello storico dell'utente.
function misuraRecupero(rec, uid) {
  const inizio = battitoCardio;
  if (!inizio) return;
  setTimeout(() => {
    if (!battitoCardio || Date.now() - ultimoCardio > 5000) { Registro.scrivi('Recupero: cardio non disponibile dopo 1 minuto'); return; }
    const r = { fine: inizio, dopo: battitoCardio, calo: inizio - battitoCardio };
    const chiave = 'u.' + uid + '.storico', lista = Archivio.leggiGrezzo(chiave, []);
    const x = lista.find(y => y.data === rec.data);
    if (x) { x.recupero = r; Archivio.scriviGrezzo(chiave, lista); }
    if (uid === utenteId) { const y = storico.find(z => z.data === rec.data); if (y) y.recupero = r; }
    Registro.scrivi('Recupero: da ' + r.fine + ' a ' + r.dopo + ' in un minuto (' + r.calo + ' battiti)');
  }, 60000);
}

// ---------- Pesate della bilancia (Garmin Index S2, esportate da Garmin Connect in .csv) ----------
// Una pesata = { data (ISO), kg, bmi, grasso, muscoli, ossa, acqua }, per utente, dalla più vecchia.
let pesate = Archivio.leggi('pesate', []);
function caricaPesate() { pesate = Archivio.leggi('pesate', []); }
const MESI_GARMIN = { gen: 0, feb: 1, mar: 2, apr: 3, mag: 4, giu: 5, lug: 6, ago: 7, set: 8, ott: 9, nov: 10, dic: 11,
  jan: 0, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, dec: 11 };
// Formato: riga della data ("Dic 23, 2026"), poi una riga per pesata: "9:39 AM,80.0 kg,'+1.6 kg,27,31.6 %,29.5 kg,3.3 kg,49.9 %"
function leggiCsvPeso(testo) {
  const out = []; let giorno = null;
  const n = v => { const x = parseFloat(String(v || '').replace(/[^0-9.,-]/g, '').replace(',', '.')); return isNaN(x) ? null : x; };
  for (const grezza of testo.split(/\r?\n/)) {
    const riga = grezza.trim(); if (!riga) continue;
    const d = riga.replace(/"/g, '').match(/^([A-Za-zÀ-ú]{3})[a-zà-ú.]*\s+(\d{1,2}),?\s+(\d{4})$/);
    if (d) { const m = MESI_GARMIN[d[1].toLowerCase()]; giorno = m === undefined ? null : [+d[3], m, +d[2]]; continue; }
    const c = riga.split(',');
    const o = c[0].match(/^(\d{1,2}):(\d{2})\s*([AP]M)?$/i);
    if (!o || !giorno) continue;
    let h = +o[1]; if (o[3]) { const pm = o[3].toUpperCase() === 'PM'; if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
    const kg = n(c[1]); if (!kg) continue;
    out.push({ data: new Date(giorno[0], giorno[1], giorno[2], h, +o[2]).toISOString(), kg,
      bmi: n(c[3]), grasso: n(c[4]), muscoli: n(c[5]), ossa: n(c[6]), acqua: n(c[7]) });
  }
  return out;
}
$('filePeso').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const nuove = leggiCsvPeso(await f.text());
    if (!nuove.length) throw new Error('nessuna pesata trovata nel file');
    const viste = new Set(pesate.map(x => x.data)); let aggiunte = 0;
    for (const x of nuove) if (!viste.has(x.data)) { pesate.push(x); aggiunte++; }
    pesate.sort((a, b) => a.data.localeCompare(b.data));
    Archivio.scrivi('pesate', pesate);
    const u = utenteAttivo(), ultima = pesate[pesate.length - 1];
    u.peso = ultima.kg; salvaUtenti();             // il peso del profilo segue l'ultima pesata (serve anche per le calorie)
    Registro.scrivi('Peso Garmin: ' + nuove.length + ' pesate nel file, ' + aggiunte + ' nuove');
    parla('Pesate caricate: ' + (aggiunte === 1 ? 'una nuova' : aggiunte + ' nuove') + '. Ultimo peso ' + numeroParlato(ultima.kg) + ' chili.');
  } catch (err) { Registro.scrivi('Peso Garmin: ' + err.message); parla('File del peso non valido'); }
});

// ---------- Dati degli indicatori (dal più vecchio al più recente) ----------
const inOrdine = () => storico.slice().sort((a, b) => a.data.localeCompare(b.data));
// Efficienza: metri percorsi per ogni battito (sedute di almeno 10 minuti con il battito).
// Le prove di controllo sono escluse: hanno un ritmo diverso e il loro grafico (v0.19.2).
function datiEfficienza() {
  return inOrdine().filter(x => x.battMedio && x.secondi >= 600 && x.metri > 0 && !eProva(x))
    .map(x => ({ t: new Date(x.data), v: x.metri / (x.battMedio * x.secondi / 60) }));
}
// Prova di controllo: le sedute "prova" del piano (pista 8 giri, settimane 4 e 12) e ogni pista di 8 giri a livello 4
const eProva = x => (x.piano && x.piano.prova) || (x.pista === 'Pista: 8 giri' && Math.round(x.livMedio) === 4);
function datiProva() { return inOrdine().filter(x => eProva(x) && x.secondi > 0); }
function datiRecupero() { return inOrdine().filter(x => x.recupero).map(x => ({ t: new Date(x.data), v: x.recupero.calo })); }
// Volume: km e sedute per settimana (da lunedì), ultime 8 settimane
function lunedi(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
function datiVolume() {
  const oggi = lunedi(new Date()), sett = [];
  for (let i = 7; i >= 0; i--) { const t = new Date(oggi); t.setDate(t.getDate() - 7 * i); sett.push({ t, km: 0, sedute: 0, zona: 0 }); }
  for (const x of storico) {
    const l = lunedi(new Date(x.data)).getTime(), s = sett.find(y => y.t.getTime() === l);
    if (s) { s.km += x.metri / 1000; s.sedute++; if (x.zona) s.zona += x.zona.inZona / 60; }
  }
  return sett;
}

// ---------- Disegno (SVG su misura del riquadro) ----------
const dataBreve = t => t.getDate() + '/' + (t.getMonth() + 1) + '/' + String(t.getFullYear()).slice(-2);   // 29/12/25: con l'anno
function svgVuoto(w, h, testo) {
  return '<svg width="' + w + '" height="' + h + '"><text x="' + w / 2 + '" y="' + h / 2 + '" text-anchor="middle" ' +
    'dominant-baseline="middle" fill="#7E9A95" font-size="15">' + testo + '</text></svg>';
}
// Linee: serie = [{ punti: [{t, v}], colore }]; fmt = come scrivere i valori sull'asse
function svgLinee(w, h, serie, fmt, obiettivo) {   // obiettivo: linea tratteggiata (es. peso obiettivo)
  const tutti = serie.flatMap(s => s.punti);
  if (!tutti.length) return svgVuoto(w, h, 'Ancora nessun dato');
  const sx = 40, dx = 10, su = 8, giu = 20, W = w - sx - dx, H = h - su - giu;
  const valori = tutti.map(p => p.v).concat(obiettivo ? [obiettivo] : []);
  let vMin = Math.min(...valori), vMax = Math.max(...valori);
  if (vMax - vMin < 1e-9) { vMin -= 1; vMax += 1; }
  const pad = (vMax - vMin) * 0.1; vMin -= pad; vMax += pad;
  const t0 = Math.min(...tutti.map(p => +p.t)), t1 = Math.max(...tutti.map(p => +p.t));
  const X = t => t1 === t0 ? sx + W / 2 : sx + (t - t0) / (t1 - t0) * W;
  const Y = v => su + (1 - (v - vMin) / (vMax - vMin)) * H;
  let g = '<line x1="' + sx + '" y1="' + (su + H) + '" x2="' + (sx + W) + '" y2="' + (su + H) + '" stroke="#24403B"/>' +
    '<text x="' + (sx - 6) + '" y="' + (su + 10) + '" text-anchor="end" fill="#7E9A95" font-size="12">' + fmt(vMax - pad) + '</text>' +
    '<text x="' + (sx - 6) + '" y="' + (su + H) + '" text-anchor="end" fill="#7E9A95" font-size="12">' + fmt(vMin + pad) + '</text>' +
    '<text x="' + sx + '" y="' + (h - 4) + '" fill="#7E9A95" font-size="12">' + dataBreve(new Date(t0)) + '</text>' +
    '<text x="' + (sx + W) + '" y="' + (h - 4) + '" text-anchor="end" fill="#7E9A95" font-size="12">' + dataBreve(new Date(t1)) + '</text>';
  if (obiettivo) g += '<line x1="' + sx + '" y1="' + Y(obiettivo) + '" x2="' + (sx + W) + '" y2="' + Y(obiettivo) + '" stroke="#7E9A95" stroke-width="2" stroke-dasharray="6 5"/>' +
    '<text x="' + (sx + W) + '" y="' + (Y(obiettivo) - 5) + '" text-anchor="end" fill="#7E9A95" font-size="12">obiettivo ' + fmt(obiettivo) + '</text>';
  for (const s of serie) {
    if (!s.punti.length) continue;
    const pts = s.punti.map(p => X(+p.t).toFixed(1) + ',' + Y(p.v).toFixed(1));
    g += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + s.colore + '" stroke-width="3" stroke-linejoin="round"/>';
    const u = s.punti[s.punti.length - 1];
    g += '<circle cx="' + X(+u.t) + '" cy="' + Y(u.v) + '" r="5" fill="' + s.colore + '"/>';
  }
  return '<svg width="' + w + '" height="' + h + '">' + g + '</svg>';
}
function svgBarre(w, h, sett) {
  if (!sett.some(s => s.km > 0)) return svgVuoto(w, h, 'Ancora nessun allenamento');
  const sx = 8, dx = 8, su = 18, giu = 20, W = w - sx - dx, H = h - su - giu, n = sett.length;
  const max = Math.max(...sett.map(s => s.km)), lb = W / n;
  let g = '';
  sett.forEach((s, i) => {
    const bh = max ? s.km / max * H : 0, x = sx + i * lb + lb * 0.15, bw = lb * 0.7;
    g += '<rect x="' + x + '" y="' + (su + H - bh) + '" width="' + bw + '" height="' + bh + '" rx="3" fill="' + (i === n - 1 ? '#FF6A13' : '#2B6A63') + '"/>';
    if (s.km > 0) g += '<text x="' + (x + bw / 2) + '" y="' + (su + H - bh - 4) + '" text-anchor="middle" fill="#B9CFCB" font-size="12">' + Math.round(s.km) + '</text>';
  });
  g += '<text x="' + sx + '" y="' + (h - 4) + '" fill="#7E9A95" font-size="12">' + dataBreve(sett[0].t) + '</text>' +
       '<text x="' + (sx + W) + '" y="' + (h - 4) + '" text-anchor="end" fill="#7E9A95" font-size="12">questa settimana</text>';
  return '<svg width="' + w + '" height="' + h + '">' + g + '</svg>';
}

// ---------- Pagine dei grafici: 3 per pagina ----------
const GRAFICI = [
  { nome: 'Efficienza', voce: 'efficienza',
    valore: () => { const d = datiEfficienza(); return d.length ? virgola(d[d.length - 1].v, 2) + ' m/battito' : '– –'; },
    disegna: (w, h) => svgLinee(w, h, [{ punti: datiEfficienza(), colore: '#FF6A13' }], v => virgola(v, 2)) },
  { nome: 'Prova di controllo', voce: 'prova di controllo',
    valore: () => { const d = datiProva(); if (!d.length) return '– –'; const u = d[d.length - 1]; return durata(u.secondi) + (u.battMedio ? ' · ' + u.battMedio + ' bpm' : ''); },
    disegna: (w, h) => { const d = datiProva();
      return svgLinee(w, h, [{ punti: d.map(x => ({ t: new Date(x.data), v: x.secondi / 60 })), colore: '#FF6A13' }], v => virgola(v, 1) + '′'); } },
  { nome: 'Recupero in 1 minuto', voce: 'recupero del battito',
    valore: () => { const d = datiRecupero(); return d.length ? d[d.length - 1].v + ' battiti' : '– –'; },
    disegna: (w, h) => svgLinee(w, h, [{ punti: datiRecupero(), colore: '#FF6A13' }], v => String(Math.round(v))) },
  { nome: 'Km per settimana', voce: 'volume settimanale',
    valore: () => { const d = datiVolume(), u = d[d.length - 1]; return virgola(u.km, 1) + ' km · ' + u.sedute + (u.sedute === 1 ? ' seduta' : ' sedute'); },
    disegna: (w, h) => svgBarre(w, h, datiVolume()) },
  { nome: 'Peso', voce: 'peso',
    valore: () => pesate.length ? virgola(pesate[pesate.length - 1].kg, 1) + ' kg' : '– –',
    disegna: (w, h) => svgLinee(w, h, [{ punti: pesate.map(x => ({ t: new Date(x.data), v: x.kg })), colore: '#FF6A13' }],
      v => virgola(v, 1), utenteAttivo().pesoObiettivo || null) },
  { nome: 'Grasso corporeo', voce: 'grasso corporeo',
    valore: () => { const p = pesate.filter(x => x.grasso !== null); return p.length ? virgola(p[p.length - 1].grasso, 1) + ' %' : '– –'; },
    disegna: (w, h) => svgLinee(w, h, [{ punti: pesate.filter(x => x.grasso !== null).map(x => ({ t: new Date(x.data), v: x.grasso })), colore: '#FF6A13' }],
      v => virgola(v, 1) + '%') }
];
const PER_PAGINA = 3;
let paginaG = 0;
const numPagine = () => Math.ceil(GRAFICI.length / PER_PAGINA);

function mostraProgressi() {
  const box = $('grafici'); box.innerHTML = '';
  const scelti = GRAFICI.slice(paginaG * PER_PAGINA, paginaG * PER_PAGINA + PER_PAGINA);
  for (const g of scelti) {
    const c = document.createElement('div'); c.className = 'grafico riquadro';
    c.innerHTML = '<div class="testaG"><span class="nomeG"></span><b class="valoreG"></b></div><div class="areaG"></div>';
    c.querySelector('.nomeG').textContent = g.nome;
    c.querySelector('.valoreG').textContent = g.valore();
    box.appendChild(c);
  }
  // i riquadri si dividono lo spazio libero: si disegna dopo, con le misure vere
  requestAnimationFrame(() => {
    [...box.querySelectorAll('.areaG')].forEach((a, i) => {
      const w = Math.max(120, a.clientWidth), h = Math.max(60, a.clientHeight);
      a.innerHTML = scelti[i].disegna(w, h);
    });
  });
  $('paginaG').textContent = (paginaG + 1) + ' di ' + numPagine();
}
function cambiaPaginaG(d) {
  paginaG = (paginaG + d + numPagine()) % numPagine();
  mostraProgressi();
  const nomi = GRAFICI.slice(paginaG * PER_PAGINA, paginaG * PER_PAGINA + PER_PAGINA).map(g => g.voce);
  parla('Pagina ' + (paginaG + 1) + ': ' + nomi.join(', '));
}
$('btnPrecG').addEventListener('click', () => cambiaPaginaG(-1));
$('btnSuccG').addEventListener('click', () => cambiaPaginaG(1));
window.addEventListener('resize', () => { const p = document.querySelector('.pagina.attiva'); if (p && p.id === 'progressi') mostraProgressi(); });

// ---------- Riassunto a voce ----------
// Confronto: media delle ultime 3 sedute contro le 3 sedute di almeno 3 settimane prima.
function confronto(dati) {
  if (dati.length < 2) return null;
  const recenti = dati.slice(-3), limite = +recenti[0].t - 21 * 86400000;
  const prima = dati.filter(p => +p.t <= limite).slice(-3);
  if (!prima.length) return null;
  const m = a => a.reduce((s, p) => s + p.v, 0) / a.length;
  return { ora: m(recenti), prima: m(prima), giorni: Math.round((+recenti[recenti.length - 1].t - +prima[prima.length - 1].t) / 86400000) };
}
function riassuntoProgressi() {
  const f = [];
  const e = confronto(datiEfficienza());
  if (e) {
    const pct = Math.round((e.ora / e.prima - 1) * 100), sett = Math.max(1, Math.round(e.giorni / 7));
    f.push('Efficienza: rispetto a ' + sett + (sett === 1 ? ' settimana' : ' settimane') + ' fa, a parità di battito ' +
      (pct === 0 ? 'vai alla stessa velocità' : 'vai il ' + Math.abs(pct) + ' per cento ' + (pct > 0 ? 'più veloce' : 'più lento')) + '.');
  } else f.push('Efficienza: servono almeno 3 settimane di allenamenti con il battito per il confronto.');
  const p = datiProva();
  if (p.length >= 2) {
    const u = p[p.length - 1], q = p[p.length - 2];
    f.push('Prova di controllo: tempo ' + tempoCompletoParlato(u.secondi) + ', la volta prima ' + tempoCompletoParlato(q.secondi) +
      (u.battMedio && q.battMedio ? '; battito medio ' + u.battMedio + ', prima ' + q.battMedio : '') + '.');
  } else if (p.length === 1) f.push('Prova di controllo: fatta una volta, il confronto arriva con la prossima.');
  const r = datiRecupero();
  if (r.length) {
    const u = r[r.length - 1].v, prec = r.slice(-4, -1);
    f.push('Recupero: ' + u + ' battiti nel primo minuto' + (prec.length ? ', la media di prima era ' + Math.round(prec.reduce((s, x) => s + x.v, 0) / prec.length) : '') + '.');
  }
  const v = datiVolume(), a = v[v.length - 1], b = v[v.length - 2];
  f.push('Questa settimana ' + numeroParlato(a.km) + ' chilometri in ' + (a.sedute === 1 ? 'una seduta' : a.sedute + ' sedute') +
    '; la settimana scorsa ' + numeroParlato(b.km) + '.');
  if (pesate.length) {                               // peso: ultima pesata, la precedente e l'obiettivo
    const u = pesate[pesate.length - 1], p = pesate[pesate.length - 2], ob = utenteAttivo().pesoObiettivo;
    let t = 'Peso ' + numeroParlato(u.kg) + ' chili';
    if (p) {
      const d = Math.round((u.kg - p.kg) * 10) / 10, dp = new Date(p.data);
      const g = dp.getDate(), vocale = [1, 8, 11].includes(g);   // "dell'8 novembre", "del 5 novembre"
      t += d === 0 ? ', come ' + (vocale ? "l'" : 'il ') + g + ' ' + MESI_PARLATI[dp.getMonth()] :
        ', ' + numeroParlato(Math.abs(d)) + (d > 0 ? ' in più' : ' in meno') + (vocale ? " dell'" : ' del ') + g + ' ' + MESI_PARLATI[dp.getMonth()];
    }
    t += '.';
    if (ob) { const m = Math.round((u.kg - ob) * 10) / 10; t += m > 0 ? ' All\'obiettivo mancano ' + numeroParlato(m) + ' chili.' : ' Obiettivo raggiunto.'; }
    f.push(t);
  }
  return f.join(' ');
}
const MESI_PARLATI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
$('btnAscolta').addEventListener('click', () => parla(riassuntoProgressi()));
