// Pedala – logica dell'app
'use strict';

const VERSIONE = 'v0.6.0';
const $ = (id) => document.getElementById(id);

// ---------- Archivio locale ----------
const Archivio = {
  leggi(chiave, predefinito) {
    try { const v = localStorage.getItem('pedala.' + chiave); return v ? JSON.parse(v) : predefinito; }
    catch (e) { return predefinito; }
  },
  scrivi(chiave, valore) {
    try { localStorage.setItem('pedala.' + chiave, JSON.stringify(valore)); return true; }
    catch (e) { alert('Memoria piena: impossibile salvare.'); return false; }
  }
};

const IMPOSTAZIONI_BASE = { motore: 'sim', veloce: false, voce: true, voceLivello: true, max: 20, pianura: 8, perPct: 1 };
let imp = Object.assign({}, IMPOSTAZIONI_BASE, Archivio.leggi('impostazioni', {}));
let percorsi = Archivio.leggi('percorsi', []);
let storico = Archivio.leggi('storico', []);

// ---------- Formati ----------
const virgola = (n, dec) => n.toFixed(dec).replace('.', ',');
function durata(s) {
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0')
           : m + ':' + String(x).padStart(2, '0');
}

// ---------- Navigazione ----------
function vai(id) {
  document.querySelectorAll('.pagina').forEach(p => p.classList.toggle('attiva', p.id === id));
  document.body.classList.toggle('allenamento', id === 'allenamento');
  if (id === 'percorsi') mostraPercorsi();
  if (id === 'storico') mostraStorico();
  if (id === 'impostazioni') mostraImpostazioni();
  if (id === 'registro') mostraRegistro();
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-vai]').forEach(b => b.addEventListener('click', () => vai(b.dataset.vai)));

// Tasto da premere due volte (al posto delle finestre di conferma)
function doppioTocco(btn, testoConferma, azione, allaPrima) {
  let timer = null; const testo = btn.textContent;
  btn.addEventListener('click', () => {
    if (timer) { clearTimeout(timer); timer = null; btn.textContent = testo; btn.classList.remove('conferma'); azione(); return; }
    if (allaPrima) allaPrima();
    btn.textContent = testoConferma; btn.classList.add('conferma');
    timer = setTimeout(() => { timer = null; btn.textContent = testo; btn.classList.remove('conferma'); }, 3000);
  });
}

// ---------- Voce ----------
let voceIt = null;
function caricaVoci() {
  const v = speechSynthesis.getVoices();
  voceIt = v.find(x => x.lang === 'it-IT') || v.find(x => x.lang && x.lang.startsWith('it')) || null;
}
if ('speechSynthesis' in window) { caricaVoci(); speechSynthesis.onvoiceschanged = caricaVoci; }

let kmInCorso = false;     // l'annuncio del km non va mai interrotto
let frasePendente = null;  // frase di un tasto arrivata durante l'annuncio del km

function pronuncia(testo, allaFine) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(testo);
  u.lang = 'it-IT'; u.rate = 1.15; if (voceIt) u.voice = voceIt;
  if (allaFine) { u.onend = allaFine; u.onerror = allaFine; }
  speechSynthesis.speak(u);
}
// Frasi dei tasti: interrompono la frase precedente (se premi + tre volte dice solo l'ultimo livello)
let timerFrase = null;
function parla(testo) {
  if (!('speechSynthesis' in window)) return;
  if (kmInCorso) { frasePendente = testo; return; }
  speechSynthesis.cancel();
  clearTimeout(timerFrase);   // pressioni rapide: parte solo l'ultima frase
  timerFrase = setTimeout(() => { if (kmInCorso) frasePendente = testo; else pronuncia(testo); }, 250);
}
// Annuncio del km: dopo, dice l'eventuale frase rimasta in attesa
function parlaKm(testo) {
  if (!('speechSynthesis' in window)) return;
  kmInCorso = true;
  clearTimeout(timerFrase);
  speechSynthesis.cancel();
  setTimeout(() => pronuncia(testo, () => {
    kmInCorso = false;
    if (frasePendente) { const f = frasePendente; frasePendente = null; pronuncia(f); }
  }), 60);
}
function numeroParlato(n) {
  const r = Math.round(n * 10) / 10;
  const i = Math.floor(r), d = Math.round((r - i) * 10);
  return d ? i + ' virgola ' + d : String(i);
}
function tempoParlato(s) {
  s = Math.round(s);
  const m = Math.floor(s / 60), x = s % 60;
  const pm = m === 1 ? '1 minuto' : m + ' minuti';
  const px = x === 1 ? '1 secondo' : x + ' secondi';
  if (!m) return px;
  return x ? pm + ' e ' + px : pm;
}
function durataParlata(s) {
  const min = Math.round(s / 60), h = Math.floor(min / 60), m = min % 60;
  const ph = h === 1 ? '1 ora' : h + ' ore', pm = m === 1 ? '1 minuto' : m + ' minuti';
  if (!h) return pm;
  return m ? ph + ' e ' + pm : ph;
}

// ---------- Tasti di collegamento: verde collegato, rosso non collegato, grigio mentre si collega ----------
function statoTasto(btn, stato, testi) {
  btn.classList.remove('ok', 'no', 'attesa');
  btn.classList.add(stato);
  btn.textContent = testi[stato];
}
const TESTI_ELLITTICA = { ok: 'Ellittica collegata', no: 'Collega ellittica', attesa: 'Collegamento…' };
const TESTI_CARDIO = { ok: 'Cardio collegato', no: 'Collega cardio', attesa: 'Collegamento…' };

// ---------- Motore e cardio ----------
let motore = null;
const cardio = new Cardio();

function creaMotore() {
  if (motore) motore.disconnetti();
  motore = imp.motore === 'ftms' ? new MotoreFTMS()
         : imp.motore === 'iconsole' ? new MotoreIConsole()
         : new MotoreSimulatore(imp.veloce);
  motore.suDati = riceviDati;
  let eraCollegata = false;
  motore.suStato = (t, ok) => {
    const inCorso = !ok && t.startsWith('collegamento');
    statoTasto($('btnCollega'), ok ? 'ok' : inCorso ? 'attesa' : 'no', TESTI_ELLITTICA);
    if (eraCollegata && !ok) parla('Ellittica scollegata');
    if (!eraCollegata && ok) parla('Ellittica collegata');
    eraCollegata = ok;
    const av = $('avvisoConn');
    if (sessione && !ok) { av.hidden = false; av.textContent = 'Ellittica: ' + t; }
    else av.hidden = true;
  };
  $('nomeMotore').textContent = motore.nome;
  statoTasto($('btnCollega'), 'no', TESTI_ELLITTICA);
}

async function collegaEllittica() {
  if (imp.motore !== 'sim' && !navigator.bluetooth) {
    parla('Bluetooth non disponibile'); Registro.scrivi('Bluetooth non disponibile in questo browser');
    return;
  }
  statoTasto($('btnCollega'), 'attesa', TESTI_ELLITTICA);
  try { await motore.connetti(); }
  catch (e) { Registro.scrivi('Errore collegamento: ' + e.message); }
  if (!motore.collegato) { statoTasto($('btnCollega'), 'no', TESTI_ELLITTICA); parla('Ellittica non collegata'); }
}

$('btnCollega').addEventListener('click', () => {
  if (motore.collegato) { motore.disconnetti(); return; }   // tasto verde: scollega
  collegaEllittica();
});

let battitoCardio = null;
let cardioCollegato = false;
cardio.suBattito = (b) => { battitoCardio = b; if (sessione) sessione.battito = b; aggiornaSchermo(); };
cardio.suStato = (t, ok) => {
  statoTasto($('btnCardio'), ok ? 'ok' : 'no', TESTI_CARDIO);
  if (ok && !cardioCollegato) parla('Cardio collegato');
  if (!ok && cardioCollegato) parla('Cardio scollegato');
  cardioCollegato = ok;
  if (!ok) battitoCardio = null;
};
$('btnCardio').addEventListener('click', async () => {
  if (cardioCollegato) { cardio.disconnetti(); return; }     // tasto verde: scollega
  if (!navigator.bluetooth) { parla('Bluetooth non disponibile'); return; }
  statoTasto($('btnCardio'), 'attesa', TESTI_CARDIO);
  try { await cardio.connetti(); }
  catch (e) { Registro.scrivi('Cardio: ' + e.message); }
  if (!cardioCollegato) { statoTasto($('btnCardio'), 'no', TESTI_CARDIO); parla('Cardio non collegato'); }
});
statoTasto($('btnCardio'), 'no', TESTI_CARDIO);

// ---------- Sessione di allenamento ----------
let sessione = null;
let wakeLock = null;

async function bloccaSchermo() {
  try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); }
  catch (e) { Registro.scrivi('Schermo sempre acceso non disponibile: ' + e.message); }
}
document.addEventListener('visibilitychange', () => {
  if (sessione && document.visibilityState === 'visible') bloccaSchermo();
});

async function iniziaSessione(percorso) {
  // Se l'ellittica non è collegata (per esempio dopo aver riaperto l'app) la collega adesso;
  // se non ci riesce torna alla pagina iniziale, dove si vede lo stato.
  if (!motore.collegato) {
    await collegaEllittica();
    if (!motore.collegato) { vai('home'); return; }
  }
  sessione = {
    inizio: Date.now(), secondi: 0, inPausa: false, ultimoTick: Date.now(),
    distanza: 0, ultimaDistMacchina: null, ultimoDato: null,
    velocita: 0, cadenza: null, potenza: null, battito: battitoCardio,
    kcal: null, kcalInizio: null,
    livello: imp.pianura, correzione: 0,
    km: [], ultimoKmTempo: 0,
    percorso: percorso || null, percorsoFinito: false, ultimoInvio: 0, livelloInviato: null
  };
  $('pannelloPercorso').hidden = !percorso;
  document.querySelector('.preimpostati').hidden = !!percorso;   // sui percorsi niente livelli preimpostati
  $('btnPausa').textContent = 'Pausa';
  vai('allenamento');
  parla(percorso ? 'Percorso iniziato, ' + numeroParlato(percorso.metri / 1000) + ' chilometri' : 'Allenamento iniziato');
  bloccaSchermo();
  motore.avvia();
  inviaLivello(true);
  aggiornaSchermo();
  disegnaProfilo();
}

$('btnLibero').addEventListener('click', () => iniziaSessione(null));

// Il tempo scorre ogni secondo (anche se la macchina non manda dati)
setInterval(() => {
  if (!sessione) return;
  const ora = Date.now();
  if (!sessione.inPausa) sessione.secondi += (ora - sessione.ultimoTick) / 1000;
  sessione.ultimoTick = ora;
  if (sessione.ultimoDato && ora - sessione.ultimoDato > 4000) sessione.velocita = 0;
  aggiornaSchermo();
}, 1000);

function riceviDati(d) {
  if (!sessione) return;
  const ora = Date.now();
  const dt = sessione.ultimoDato ? (ora - sessione.ultimoDato) / 1000 : 0;
  sessione.ultimoDato = ora;
  if (d.velocita !== undefined) sessione.velocita = d.velocita;
  if (d.cadenza !== undefined) sessione.cadenza = d.cadenza;
  if (d.potenza !== undefined) sessione.potenza = d.potenza;
  if (d.battito !== undefined && !battitoCardio) sessione.battito = d.battito;
  if (d.kcal !== undefined) {
    if (sessione.kcalInizio === null) sessione.kcalInizio = d.kcal;
    sessione.kcal = Math.max(0, d.kcal - sessione.kcalInizio);
  }

  // Distanza: dalla macchina se la manda, altrimenti dalla velocità
  let passo = 0;
  if (d.distanza !== undefined) {
    if (sessione.ultimaDistMacchina !== null) {
      const delta = d.distanza - sessione.ultimaDistMacchina;
      if (delta > 0 && delta < 200) passo = delta;
    }
    sessione.ultimaDistMacchina = d.distanza;
  } else if (dt > 0 && dt < 5) {
    passo = sessione.velocita / 3.6 * dt;
  }
  if (sessione.inPausa) return;
  sessione.distanza += passo;

  controllaKm();
  if (sessione.percorso) guidaPercorso();
  aggiornaSchermo();
}

function controllaKm() {
  const kmFatti = Math.floor(sessione.distanza / 1000);
  while (sessione.km.length < kmFatti) {
    const n = sessione.km.length + 1;
    const t = sessione.secondi - sessione.ultimoKmTempo;
    sessione.ultimoKmTempo = sessione.secondi;
    sessione.km.push(Math.round(t));
    if (imp.voce) {
      const vel = t > 0 ? 3600 / t : 0;
      parlaKm('Chilometro ' + n + '. Velocità ' + numeroParlato(vel) + ' chilometri orari. Tempo ' + tempoParlato(t) + '.');
    }
  }
}

// ---------- Livello ----------
function limita(n, min, max) { return Math.max(min, Math.min(max, n)); }

async function inviaLivello(subito) {
  if (!sessione) return;
  const ora = Date.now();
  if (!subito && ora - sessione.ultimoInvio < 2500) return;
  if (sessione.livello === sessione.livelloInviato) return;
  sessione.ultimoInvio = ora;
  sessione.livelloInviato = sessione.livello;
  await motore.impostaLivello(sessione.livello);
}

function cambiaLivello(delta) {
  if (!sessione) return;
  const prima = sessione.livello;
  if (sessione.percorso && !sessione.percorsoFinito) {
    sessione.correzione += delta;
    guidaPercorso(true);
    if (delta && sessione.livello === prima) sessione.correzione -= delta;   // al limite: niente correzione nascosta
  } else {
    sessione.livello = limita(sessione.livello + delta, motore.livelloMin, Math.min(imp.max, motore.livelloMax));
    inviaLivello(true);
  }
  const l = sessione.livello;
  if (delta > 0 && l === prima) parla('Livello massimo ' + l);
  else if (delta < 0 && l === prima) parla('Livello minimo ' + l);
  else if (delta > 0 && l < prima + delta) parla('Livello massimo ' + l);   // livello preimpostato oltre il massimo
  else parla('Livello ' + l);
  aggiornaSchermo();
}
// Livelli preimpostati: portano subito al livello scelto (mai oltre il massimo di sicurezza)
document.querySelectorAll('.preimpostati .tasto').forEach(b => b.addEventListener('click', () => {
  if (!sessione) return;
  cambiaLivello(parseInt(b.dataset.livello) - sessione.livello);
}));
$('btnMeno').addEventListener('click', () => cambiaLivello(-1));
$('btnPiu').addEventListener('click', () => cambiaLivello(1));

$('btnPausa').addEventListener('click', () => {
  if (!sessione) return;
  sessione.inPausa = !sessione.inPausa;
  $('btnPausa').textContent = sessione.inPausa ? 'Riprendi' : 'Pausa';
  parla(sessione.inPausa ? 'In pausa' : 'Allenamento ripreso');
});

doppioTocco($('btnFine'), 'Premi ancora per finire', () => {
  if (!sessione) return;
  if (sessione.distanza >= 50) {
    storico.unshift({
      data: new Date(sessione.inizio).toISOString(),
      secondi: Math.round(sessione.secondi),
      metri: Math.round(sessione.distanza),
      kcal: sessione.kcal,
      percorso: sessione.percorso ? sessione.percorso.nome : null,
      km: sessione.km
    });
    Archivio.scrivi('storico', storico);
  }
  parla('Allenamento finito. ' + numeroParlato(sessione.distanza / 1000) + ' chilometri in ' + durataParlata(sessione.secondi));
  motore.ferma();
  sessione = null;
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  vai('home');
}, () => parla('Premi ancora per finire'));

// ---------- Percorsi .gpx ----------
function distanzaGeo(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

function leggiGpx(testo, nomeFile) {
  const xml = new DOMParser().parseFromString(testo, 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('il file non è un GPX valido');
  let nodi = xml.getElementsByTagName('trkpt');
  if (!nodi.length) nodi = xml.getElementsByTagName('rtept');
  if (nodi.length < 2) throw new Error('il file non contiene un percorso');
  const punti = [];
  let conQuota = 0;
  for (const n of nodi) {
    const e = n.getElementsByTagName('ele')[0];
    const ele = e ? parseFloat(e.textContent) : NaN;
    if (!isNaN(ele)) conQuota++;
    punti.push({ lat: parseFloat(n.getAttribute('lat')), lon: parseFloat(n.getAttribute('lon')), ele });
  }
  if (!conQuota) throw new Error('il file non ha le altitudini: la pendenza non si può calcolare');
  // riempi quote mancanti
  let ultima = punti.find(p => !isNaN(p.ele)).ele;
  for (const p of punti) { if (isNaN(p.ele)) p.ele = ultima; else ultima = p.ele; }
  // distanza cumulata
  let d = 0; const grezzi = [[0, punti[0].ele]];
  for (let i = 1; i < punti.length; i++) { d += distanzaGeo(punti[i - 1], punti[i]); grezzi.push([d, punti[i].ele]); }
  // ricampiona ogni 25 m
  const PASSO = 25, campioni = [];
  let j = 0;
  for (let x = 0; x <= d; x += PASSO) {
    while (j < grezzi.length - 2 && grezzi[j + 1][0] < x) j++;
    const [d0, e0] = grezzi[j], [d1, e1] = grezzi[j + 1];
    const t = d1 > d0 ? (x - d0) / (d1 - d0) : 0;
    campioni.push(e0 + (e1 - e0) * limita(t, 0, 1));
  }
  // smussa (media su 5 campioni = 125 m) per togliere il rumore del GPS
  const liscio = campioni.map((_, i) => {
    let s = 0, n = 0;
    for (let k = i - 2; k <= i + 2; k++) if (k >= 0 && k < campioni.length) { s += campioni[k]; n++; }
    return Math.round(s / n * 10) / 10;
  });
  let salita = 0;
  for (let i = 1; i < liscio.length; i++) if (liscio[i] > liscio[i - 1]) salita += liscio[i] - liscio[i - 1];
  const nomeTag = xml.getElementsByTagName('name')[0];
  const nome = (nomeTag && nomeTag.textContent.trim()) || nomeFile.replace(/\.gpx$/i, '');
  return { id: Date.now(), nome, passo: PASSO, quote: liscio, metri: Math.round(d), salita: Math.round(salita) };
}

$('fileGpx').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const p = leggiGpx(await f.text(), f.name);
    percorsi.push(p);
    if (!Archivio.scrivi('percorsi', percorsi)) percorsi.pop();
  } catch (err) { alert('Impossibile caricare: ' + err.message); }
  mostraPercorsi();
});

function mostraPercorsi() {
  const el = $('elencoPercorsi'); el.innerHTML = '';
  if (!percorsi.length) { el.innerHTML = '<p>Nessun percorso. Aggiungi un file .gpx.</p>'; return; }
  for (const p of percorsi) {
    const box = document.createElement('div'); box.className = 'voce';
    box.innerHTML = '<div class="titolo"></div><div class="info">' + virgola(p.metri / 1000, 1) +
      ' km · salita ' + p.salita + ' m</div><div class="comandi"><button class="tasto">Avvia</button><button class="tasto">Elimina</button></div>';
    box.querySelector('.titolo').textContent = p.nome;
    const [avvia, elimina] = box.querySelectorAll('button');
    avvia.addEventListener('click', () => iniziaSessione(p));
    doppioTocco(elimina, 'Conferma', () => {
      percorsi = percorsi.filter(x => x.id !== p.id); Archivio.scrivi('percorsi', percorsi); mostraPercorsi();
    });
    el.appendChild(box);
  }
}

function quotaA(p, m) {
  const i = limita(m / p.passo, 0, p.quote.length - 1);
  const a = Math.floor(i), b = Math.min(a + 1, p.quote.length - 1);
  return p.quote[a] + (p.quote[b] - p.quote[a]) * (i - a);
}
function pendenzaA(p, m) {
  const tot = (p.quote.length - 1) * p.passo;
  const a = limita(m - 50, 0, tot), b = limita(m + 50, 0, tot);
  if (b - a < 10) return 0;
  return limita((quotaA(p, b) - quotaA(p, a)) / (b - a) * 100, -15, 15);
}

function guidaPercorso(subito) {
  const p = sessione.percorso;
  if (sessione.percorsoFinito) return;
  if (sessione.distanza >= p.metri) {
    sessione.percorsoFinito = true;
    if (imp.voce) parla('Percorso completato.');
    return;
  }
  const pend = pendenzaA(p, sessione.distanza);
  const max = Math.min(imp.max, motore.livelloMax);
  const voluto = Math.round(imp.pianura + pend * imp.perPct + sessione.correzione);
  const prima = sessione.livello;
  sessione.livello = limita(voluto, motore.livelloMin, max);
  if (!subito && imp.voceLivello && sessione.livello !== prima) parla('Livello ' + sessione.livello);
  inviaLivello(subito);
}

function disegnaProfilo() {
  if (!sessione || !sessione.percorso) return;
  const c = $('profilo'), p = sessione.percorso;
  const w = c.clientWidth || 300, h = Math.max(20, c.clientHeight || 70);
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  const q = p.quote, min = Math.min(...q), max = Math.max(...q), span = Math.max(10, max - min);
  const X = i => i / (q.length - 1) * w, Y = e => h - 6 - (e - min) / span * (h - 14);
  g.beginPath(); g.moveTo(0, h);
  q.forEach((e, i) => g.lineTo(X(i), Y(e)));
  g.lineTo(w, h); g.closePath(); g.fillStyle = '#173F3A'; g.fill();
  g.beginPath(); q.forEach((e, i) => i ? g.lineTo(X(i), Y(e)) : g.moveTo(X(i), Y(e)));
  g.strokeStyle = '#5FA89C'; g.lineWidth = 2; g.stroke();
  const x = limita(sessione.distanza / p.metri, 0, 1) * w;
  g.fillStyle = '#CFE3DF'; g.fillRect(x - 1.5, 0, 3, h);
}

// ---------- Schermo allenamento ----------
function aggiornaSchermo() {
  if (!sessione) return;
  const s = sessione;
  $('vVel').textContent = virgola(s.velocita, 1);
  $('vDist').textContent = virgola(s.distanza / 1000, 2);
  const t = durata(s.secondi);
  $('vTempo').textContent = t;
  // distanza e tempo sempre della stessa grandezza
  $('vTempo').classList.toggle('lungo', t.length > 5);
  $('vDist').classList.toggle('lungo', t.length > 5);
  $('vLiv').textContent = s.livello;
  document.querySelectorAll('.preimpostati .tasto').forEach(b =>
    b.classList.toggle('scelto', parseInt(b.dataset.livello) === s.livello));
  $('vBatt').textContent = s.battito ? s.battito : '–';
  $('vPasso').textContent = s.velocita > 0.5 ? durata(3600 / s.velocita) : '–';
  $('vKcal').textContent = s.kcal !== null ? Math.round(s.kcal) : '–';
  $('vCad').textContent = s.cadenza !== null ? Math.round(s.cadenza) : '–';
  $('vWatt').textContent = s.potenza !== null ? s.potenza : '–';
  if (s.percorso) {
    $('vMancano').textContent = virgola(Math.max(0, s.percorso.metri - s.distanza) / 1000, 2);
    disegnaProfilo();
  }
}

// ---------- Storico ----------
function mostraStorico() {
  const tot = storico.reduce((a, x) => (a.m += x.metri, a.s += x.secondi, a), { m: 0, s: 0 });
  const ora = new Date();
  const mese = storico.filter(x => { const d = new Date(x.data); return d.getMonth() === ora.getMonth() && d.getFullYear() === ora.getFullYear(); });
  const kmMese = mese.reduce((a, x) => a + x.metri, 0);
  $('totali').innerHTML =
    '<div class="riga"><span>Allenamenti</span><b>' + storico.length + '</b></div>' +
    '<div class="riga"><span>Km totali</span><b>' + virgola(tot.m / 1000, 1) + '</b></div>' +
    '<div class="riga"><span>Tempo totale</span><b>' + durata(tot.s) + '</b></div>' +
    '<div class="riga"><span>Km questo mese</span><b>' + virgola(kmMese / 1000, 1) + '</b></div>';
  const el = $('elencoStorico'); el.innerHTML = '';
  storico.forEach((x, idx) => {
    const d = new Date(x.data);
    const media = x.secondi ? x.metri / x.secondi * 3.6 : 0;
    const box = document.createElement('div'); box.className = 'voce';
    box.innerHTML = '<div class="titolo">' + d.toLocaleDateString('it-IT') + ' ' +
      d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) + '</div>' +
      '<div class="info">' + virgola(x.metri / 1000, 2) + ' km · ' + durata(x.secondi) + ' · ' +
      virgola(media, 1) + ' km/h' + (x.kcal !== null && x.kcal !== undefined ? ' · ' + Math.round(x.kcal) + ' kcal' : '') +
      '</div><div class="info percorso"></div><div class="comandi"><button class="tasto">Elimina</button></div>';
    if (x.percorso) box.querySelector('.percorso').textContent = 'Percorso: ' + x.percorso;
    doppioTocco(box.querySelector('button'), 'Conferma', () => {
      storico.splice(idx, 1); Archivio.scrivi('storico', storico); mostraStorico();
    });
    el.appendChild(box);
  });
}

// ---------- Impostazioni ----------
function mostraImpostazioni() {
  $('iMotore').value = imp.motore; $('iVeloce').checked = imp.veloce; $('iVoce').checked = imp.voce;
  $('iVoceLiv').checked = imp.voceLivello;
  $('iMax').value = imp.max; $('iPianura').value = imp.pianura; $('iPerPct').value = imp.perPct;
}
function salvaImpostazioni() {
  const motorePrima = imp.motore, velocePrima = imp.veloce;
  imp.motore = $('iMotore').value; imp.veloce = $('iVeloce').checked; imp.voce = $('iVoce').checked;
  imp.voceLivello = $('iVoceLiv').checked;
  imp.max = limita(parseInt($('iMax').value) || 20, 1, 32);
  imp.pianura = limita(parseInt($('iPianura').value) || 8, 1, 32);
  imp.perPct = limita(parseFloat(String($('iPerPct').value).replace(',', '.')) || 0, 0, 5);
  Archivio.scrivi('impostazioni', imp);
  if (imp.motore !== motorePrima || (imp.motore === 'sim' && imp.veloce !== velocePrima)) creaMotore();
}
['iMotore', 'iVeloce', 'iVoce', 'iVoceLiv', 'iMax', 'iPianura', 'iPerPct'].forEach(id => $(id).addEventListener('change', salvaImpostazioni));
$('btnProvaVoce').addEventListener('click', () =>
  parla('Chilometro 1. Velocità ' + numeroParlato(12.4) + ' chilometri orari. Tempo ' + tempoParlato(290) + '.'));

// ---------- Registro ----------
function mostraRegistro() { $('testoRegistro').textContent = Registro.righe.join('\n') || '(vuoto)'; }
Registro.allaModifica = () => { if ($('registro').classList.contains('attiva')) mostraRegistro(); };
$('btnCopiaReg').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(Registro.righe.join('\n')); $('btnCopiaReg').textContent = 'Copiato'; }
  catch (e) { $('btnCopiaReg').textContent = 'Copia non riuscita'; }
  setTimeout(() => $('btnCopiaReg').textContent = 'Copia', 2000);
});
$('btnSvuotaReg').addEventListener('click', () => { Registro.righe = []; mostraRegistro(); });

// ---------- Avvio ----------
$('versione').textContent = VERSIONE;
creaMotore();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
