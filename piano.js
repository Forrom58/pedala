// Zitto e pedala – piano di allenamento e esportazione per Excel
// Il piano è un elenco di sedute (settimana, lettera). L'app propone la prossima,
// la imposta da sola e a fine allenamento la segna come fatta (storico compreso).
'use strict';

// fc = [minimo, massimo] del battito; minimo null = solo "sotto il massimo"
const PIANO = {
  id: 'ripresa-2027',
  periodo: 'Ripresa 2027',
  sedute: [
    { s: 1, k: 'A', t: 'libero', liv: 3, min: 20, fc: [null, 110] },
    { s: 1, k: 'B', t: 'libero', liv: 3, min: 20, fc: [null, 110] },
    { s: 2, k: 'A', t: 'libero', liv: 4, min: 25, fc: [100, 115] },
    { s: 2, k: 'B', t: 'libero', liv: 4, min: 25, fc: [100, 115] },
    { s: 3, k: 'A', t: 'libero', liv: 4, min: 25, fc: [100, 115] },
    { s: 3, k: 'B', t: 'programma', id: 'progressivo', lmin: 3, lmax: 5, min: 30, fc: [100, 115] },
    { s: 3, k: 'C', t: 'libero', liv: 4, min: 25, fc: [100, 115] },
    { s: 4, k: 'A', t: 'libero', liv: 4, min: 30, fc: [100, 115] },
    { s: 4, k: 'B', t: 'programma', id: 'altopiano', lmin: 3, lmax: 5, min: 30, fc: [100, 115] },
    { s: 4, k: 'C', t: 'giri', giri: 8, liv: 4, fc: [100, 115], nota: 'Prova di partenza, da confrontare con la settimana 12' },
    { s: 5, k: 'A', t: 'libero', liv: 4, min: 35, fc: [100, 115] },
    { s: 5, k: 'B', t: 'programma', id: 'colline', lmin: 4, lmax: 6, min: 30, fc: [100, 125] },
    { s: 5, k: 'C', t: 'libero', liv: 4, min: 30, fc: [100, 115] },
    { s: 6, k: 'A', t: 'libero', liv: 4, min: 40, fc: [100, 115] },
    { s: 6, k: 'B', t: 'programma', id: 'progressivo', lmin: 4, lmax: 6, min: 35, fc: [100, 125] },
    { s: 6, k: 'C', t: 'percorso', nome: 'Lago tranquillo', fc: [100, 115] },
    { s: 7, k: 'A', t: 'libero', liv: 4, min: 45, fc: [100, 115] },
    { s: 7, k: 'B', t: 'programma', id: 'colline', lmin: 4, lmax: 7, min: 35, fc: [100, 128] },
    { s: 7, k: 'C', t: 'giri', giri: 13, liv: 4, fc: [100, 115] },
    { s: 8, k: 'A', t: 'libero', liv: 4, min: 30, fc: [100, 115], nota: 'Settimana di scarico' },
    { s: 8, k: 'B', t: 'programma', id: 'altopiano', lmin: 4, lmax: 5, min: 30, fc: [100, 115] },
    { s: 9, k: 'A', t: 'libero', liv: 5, min: 45, fc: [100, 115] },
    { s: 9, k: 'B', t: 'ripetute', num: 6, metri: 400, rec: 400, livR: 6, livRec: 4, fc: [100, 128],
      nota: 'Ripetute solo con il via del medico; altrimenti tasto Alternativa',
      alt: { t: 'programma', id: 'colline', lmin: 4, lmax: 6, min: 35, fc: [100, 125] } },
    { s: 9, k: 'C', t: 'percorso', nome: 'Colline dolci', fc: [100, 125] },
    { s: 10, k: 'A', t: 'libero', liv: 5, min: 50, fc: [100, 115] },
    { s: 10, k: 'B', t: 'programma', id: 'piramide', lmin: 4, lmax: 7, min: 40, fc: [100, 128] },
    { s: 10, k: 'C', t: 'percorso', nome: 'Discesa e risalita', fc: [100, 125] },
    { s: 11, k: 'A', t: 'libero', liv: 4, min: 55, fc: [100, 115] },
    { s: 11, k: 'B', t: 'ripetute', num: 8, metri: 400, rec: 400, livR: 7, livRec: 4, fc: [100, 128],
      nota: 'Ripetute solo con il via del medico; altrimenti tasto Alternativa',
      alt: { t: 'programma', id: 'colline', lmin: 4, lmax: 6, min: 35, fc: [100, 125] } },
    { s: 11, k: 'C', t: 'giri', giri: 18, liv: 4, fc: [100, 115] },
    { s: 12, k: 'A', t: 'libero', liv: 4, min: 40, fc: [100, 115] },
    { s: 12, k: 'B', t: 'giri', giri: 8, liv: 4, fc: [100, 115], nota: 'Prova di verifica: stessa prova della settimana 4' },
    { s: 12, k: 'C', t: 'libero', liv: 4, min: 30, fc: [100, 115] }
  ]
};

// Stato del piano dell'utente attivo (ognuno il suo); il piano c'è solo per chi ha utente.piano = PIANO.id
let statoPiano = null;
function caricaStatoPiano() {
  statoPiano = Archivio.leggi('piano', null);
  if (!statoPiano || statoPiano.id !== PIANO.id) statoPiano = { id: PIANO.id, indice: 0 };
}
caricaStatoPiano();
const haPiano = () => utenteAttivo().piano === PIANO.id;
const salvaPiano = () => Archivio.scrivi('piano', statoPiano);
const sedutaAttuale = () => PIANO.sedute[statoPiano.indice] || null;

// ---------- Descrizioni ----------
function descrizioneSeduta(x) {
  if (x.t === 'libero') return 'Allenamento libero a livello ' + x.liv + ', ' + x.min + ' minuti con riscaldamento e defaticamento';
  if (x.t === 'programma') {
    const p = PROGRAMMI.find(q => q.id === x.id);
    return p.nome + ', livello da ' + x.lmin + ' a ' + x.lmax + ', ' + x.min + ' minuti più 5 di riscaldamento e 5 di defaticamento';
  }
  if (x.t === 'giri') return 'Pista, ' + x.giri + ' giri (' + virgola(x.giri * GIRO / 1000, 1) + ' km) a livello ' + x.liv;
  if (x.t === 'ripetute') return x.num + ' ripetute da ' + x.metri + ' metri a livello ' + x.livR +
    ', recupero ' + x.rec + ' metri a livello ' + x.livRec;
  if (x.t === 'percorso') {
    const p = percorsi.find(q => q.nome === x.nome);
    return 'Percorso ' + x.nome + (p ? ' (' + virgola(p.metri / 1000, 1) + ' km)' : '');
  }
  return '';
}
const testoBattito = fc => fc[0] === null ? 'Battito sotto ' + fc[1] : 'Battito tra ' + fc[0] + ' e ' + fc[1];
// "2ª seduta della 3ª settimana" sul tasto e nella pagina; a voce "seconda seduta della terza settimana"
const ORDINALI = ['prima', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima', 'ottava', 'nona',
  'decima', 'undicesima', 'dodicesima'];
const numSeduta = e => e.k.charCodeAt(0) - 64;          // A → 1, B → 2, C → 3
const nomeSeduta = e => numSeduta(e) + 'ª seduta della ' + e.s + 'ª settimana';
const nomeSedutaParlato = e => (ORDINALI[numSeduta(e) - 1] || numSeduta(e)) + ' seduta della ' + (ORDINALI[e.s - 1] || e.s) + ' settimana';
function aggiornaTastoPiano() {
  const e = sedutaAttuale();
  $('btnPiano').hidden = !haPiano();
  $('btnPiano').textContent = e ? nomeSeduta(e) : 'Piano completato';
}

// ---------- Pagina del piano ----------
function mostraPiano() {
  const e = sedutaAttuale();
  $('pianoTitolo').textContent = PIANO.periodo;
  $('btnAvviaPiano').hidden = !e;
  $('btnAltPiano').hidden = !(e && e.alt);
  $('btnRipetiSett').hidden = statoPiano.indice === 0;
  if (!e) {
    $('pnSeduta').textContent = 'Piano completato';
    $('pnDesc').textContent = ''; $('pnFc').textContent = ''; $('pnNota').textContent = '';
    parla('Piano completato');
    return;
  }
  $('pnSeduta').textContent = nomeSeduta(e);
  $('pnDesc').textContent = descrizioneSeduta(e);
  $('pnFc').textContent = testoBattito(e.fc);
  $('pnNota').textContent = e.nota || '';
  $('pnMax').value = ''; $('pnMin').value = '';
  const n = nomeSedutaParlato(e);
  parla(n.charAt(0).toUpperCase() + n.slice(1) + '. ' + descrizioneSeduta(e) + '. ' + testoBattito(e.fc) + '.' + (e.nota ? ' ' + e.nota + '.' : ''));
}

function leggiPressione() {
  const a = parseInt($('pnMax').value), b = parseInt($('pnMin').value);
  return a >= 60 && a <= 260 && b >= 30 && b <= 160 ? { max: a, min: b } : null;
}

function avviaSeduta(alternativa) {
  const e = sedutaAttuale(); if (!e) return;
  const x = alternativa ? e.alt : e;
  if (!x) return;
  const tag = { periodo: PIANO.periodo, sett: e.s, seduta: e.k, desc: descrizioneSeduta(x), fc: x.fc,
    pressione: leggiPressione(), alternativa: !!alternativa };
  if (x.t === 'libero') {
    const prog = { nome: 'Libero livello ' + x.liv, min: Math.min(2, x.liv), max: x.liv, livelloA: () => x.liv,
      risc: FASE_RISC, defat: FASE_DEFAT, secondi: Math.max(5, x.min - 10) * 60,
      frase: 'Allenamento libero a livello ' + x.liv + ', ' + durataParlata(x.min * 60) + '. Inizio riscaldamento' };
    prog.totale = prog.risc + prog.secondi + prog.defat;
    iniziaSessione(null, prog, true, null, tag);
  } else if (x.t === 'programma') {
    const p = PROGRAMMI.find(q => q.id === x.id);
    const r = p.id === 'casuale' ? profiloCasuale() : null;
    const prog = { nome: p.nome, min: x.lmin, max: x.lmax, livelloA: u => p.f(u, x.lmin, x.lmax, r),
      risc: FASE_RISC, defat: FASE_DEFAT, secondi: x.min * 60 };
    prog.totale = prog.risc + prog.secondi + prog.defat;
    iniziaSessione(null, prog, true, null, tag);
  } else if (x.t === 'giri') {
    iniziaSessione(null, null, true, { giri: x.giri, metri: x.giri * GIRO, livello: x.liv,
      nome: 'Pista: ' + (x.giri === 1 ? '1 giro' : x.giri + ' giri') }, tag);
  } else if (x.t === 'ripetute') {
    const r = { num: x.num, metriRip: x.metri, metriRec: x.rec, livR: x.livR, livRec: x.livRec };
    const segmenti = segmentiRipetute(r);
    iniziaSessione(null, null, true, Object.assign({}, r, {
      segmenti, metri: segmenti[segmenti.length - 1].a, nome: 'Ripetute: ' + r.num + ' × ' + r.metriRip + ' m' }), tag);
  } else if (x.t === 'percorso') {
    const p = percorsi.find(q => q.nome === x.nome);
    if (!p) { parla('Percorso ' + x.nome + ' non trovato. Aggiungilo dalla pagina Percorsi, tasto Aggiungi percorsi pronti.'); return; }
    iniziaSessione(p, null, true, null, tag);
  }
}
aggiornaTastoPiano();
$('btnAvviaPiano').addEventListener('click', () => avviaSeduta(false));
$('btnAltPiano').addEventListener('click', () => avviaSeduta(true));

// Ripeti settimana: si riparte dalla prima seduta della settimana dell'ultima seduta fatta
doppioTocco($('btnRipetiSett'), 'Premi ancora per ripetere', () => {
  if (statoPiano.indice === 0) return;
  const sett = PIANO.sedute[statoPiano.indice - 1].s;
  statoPiano.indice = PIANO.sedute.findIndex(q => q.s === sett);
  salvaPiano();
  parla('Si riparte dalla ' + nomeSedutaParlato(PIANO.sedute[statoPiano.indice]));
  setTimeout(mostraPiano, 2500);
}, () => parla('Premi ancora per ripetere la settimana'));

// ---------- Fine di una seduta del piano (chiamata da terminaSessione, solo se l'allenamento è salvato) ----------
function frasePianoFine(rec) {
  let f = '';
  if (rec.battMedio) f += ' Battito medio ' + rec.battMedio;
  if (rec.zona) f += (f ? ', ' : ' ') + 'in zona per ' + Math.round(rec.zona.inZona / 60) + ' minuti';
  if (f) f += '.';
  statoPiano.indice++;
  salvaPiano();
  const e = sedutaAttuale();
  return f + (e ? ' Prossima seduta: ' + nomeSedutaParlato(e) + '.' : ' Piano completato.');
}

function testoPianoRiepilogo(r) {
  if (!r.piano) return '';
  let t = r.piano.periodo + ' · settimana ' + r.piano.sett + ', seduta ' + r.piano.seduta + (r.piano.alternativa ? ' (alternativa)' : '');
  if (r.zona) t += ' · in zona ' + Math.round(r.zona.inZona / 60) + ' min su ' + Math.round(r.zona.conBattito / 60);
  if (r.piano.pressione) t += ' · pressione ' + r.piano.pressione.max + '/' + r.piano.pressione.min;
  return t;
}

// ---------- Esporta per Excel ----------
// File .csv con il punto e virgola e la virgola dei decimali: Excel in italiano lo apre a colonne.
$('btnEsporta').addEventListener('click', async () => {
  const num = (n, d) => n === null || n === undefined ? '' : virgola(n, d);
  const intero = n => n === null || n === undefined ? '' : String(Math.round(n));
  const righe = [['Data', 'Ora', 'Periodo', 'Settimana', 'Seduta', 'Tipo', 'Km', 'Tempo', 'Media km/h',
    'Battito medio', 'Battito max', 'Minuti in zona', 'Livello medio', 'Livello max',
    'Pressione max', 'Pressione min', 'Calorie', 'RPM medio', 'Watt medio']];
  for (const x of storico.slice().reverse()) {   // dal più vecchio al più recente
    const d = new Date(x.data), p = x.piano || {};
    righe.push([
      d.toLocaleDateString('it-IT'), d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
      p.periodo || '', p.sett || '', p.seduta ? p.seduta + (p.alternativa ? ' alt' : '') : '',
      x.percorso ? 'Percorso: ' + x.percorso : x.programma ? 'Programma: ' + x.programma : x.pista || 'Allenamento libero',
      num(x.metri / 1000, 2), durata(x.secondi), x.secondi ? num(x.metri / x.secondi * 3.6, 1) : '',
      intero(x.battMedio), intero(x.battMax), x.zona ? intero(x.zona.inZona / 60) : '',
      intero(x.livMedio), intero(x.livMax),
      p.pressione ? p.pressione.max : '', p.pressione ? p.pressione.min : '',
      intero(x.kcal), intero(x.rpmMedio), intero(x.wattMedio)
    ]);
  }
  const testo = '\uFEFF' + righe.map(r => r.map(c => String(c).replace(/;/g, ',')).join(';')).join('\r\n');
  const nome = 'zitto-e-pedala-registro-' + utenteAttivo().nome.toLowerCase().replace(/[^a-z0-9àèéìòù]+/g, '-') + '-' + oggiPerNome() + '.csv';
  const file = new File([testo], nome, { type: 'text/csv' });
  Registro.scrivi('Esporta per Excel: ' + storico.length + ' allenamenti');
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Registro di ' + utenteAttivo().nome }); return; }
    catch (e) { if (e.name === 'AbortError') return; Registro.scrivi('Esporta: condivisione non riuscita, lo scarico'); }
  }
  const url = URL.createObjectURL(file), link = document.createElement('a');
  link.href = url; link.download = nome; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  parla('Registro salvato nei download');
});
