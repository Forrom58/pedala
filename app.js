// Pedala – logica dell'app
'use strict';

const VERSIONE = 'v0.23.1';
const $ = (id) => document.getElementById(id);

// ---------- Archivio locale ----------
// Ogni utente ha i suoi dati: pedala.u.<id>.storico / programmi / pista / piano / impostazioni.
// In comune: percorsi, utenti, utenteAttivo e le impostazioni dell'apparecchio (motore, simulatore veloce).
const CHIAVI_UTENTE = ['storico', 'programmi', 'pista', 'piano', 'pesate', 'motti'];
const IMP_DISPOSITIVO = ['motore', 'veloce'];
let utenteId = null;
const Archivio = {
  leggiGrezzo(chiave, predefinito) {
    try { const v = localStorage.getItem('pedala.' + chiave); return v ? JSON.parse(v) : predefinito; }
    catch (e) { return predefinito; }
  },
  scriviGrezzo(chiave, valore) {
    try { localStorage.setItem('pedala.' + chiave, JSON.stringify(valore)); return true; }
    catch (e) { alert('Memoria piena: impossibile salvare.'); return false; }
  },
  leggi(chiave, predefinito) {
    if (chiave === 'impostazioni')
      return Object.assign({}, this.leggiGrezzo('u.' + utenteId + '.impostazioni', {}), this.leggiGrezzo('dispositivo', {}));
    return this.leggiGrezzo(CHIAVI_UTENTE.includes(chiave) ? 'u.' + utenteId + '.' + chiave : chiave, predefinito);
  },
  scrivi(chiave, valore) {
    if (chiave === 'impostazioni') {
      const disp = {}, ut = {};
      for (const k in valore) (IMP_DISPOSITIVO.includes(k) ? disp : ut)[k] = valore[k];
      return this.scriviGrezzo('dispositivo', disp) && this.scriviGrezzo('u.' + utenteId + '.impostazioni', ut);
    }
    return this.scriviGrezzo(CHIAVI_UTENTE.includes(chiave) ? 'u.' + utenteId + '.' + chiave : chiave, valore);
  }
};

// ---------- Utenti ----------
// Alla prima apertura di questa versione: 4 utenti; i dati di prima (un solo utente) passano a Romeo.
// Le vecchie chiavi (pedala.storico ecc.) restano dove sono, come riserva.
const nuovoUtente = (id, nome, sesso) => ({ id, nome, foto: null, sesso: sesso || null, nascita: '', altezza: null,
  peso: null, fcRiposo: null, fcMax: null, zone: null, piano: null });
let utenti = Archivio.leggiGrezzo('utenti', null);
if (!utenti) {
  utenti = [nuovoUtente('romeo', 'Romeo', 'M'), nuovoUtente('rosita', 'Rosita', 'F'),
            nuovoUtente('daniel', 'Daniel', 'M'), nuovoUtente('noemi', 'Noemi', 'F')];
  utenti[0].piano = 'ripresa-2027';
  for (const k of CHIAVI_UTENTE) {
    const v = localStorage.getItem('pedala.' + k);
    if (v !== null) localStorage.setItem('pedala.u.romeo.' + k, v);
  }
  const vecchie = Archivio.leggiGrezzo('impostazioni', null);
  if (vecchie) {
    const disp = {}, ut = {};
    for (const k in vecchie) (IMP_DISPOSITIVO.includes(k) ? disp : ut)[k] = vecchie[k];
    Archivio.scriviGrezzo('dispositivo', disp); Archivio.scriviGrezzo('u.romeo.impostazioni', ut);
  }
  Archivio.scriviGrezzo('utenti', utenti);
}
utenteId = Archivio.leggiGrezzo('utenteAttivo', null);
if (!utenti.some(u => u.id === utenteId)) utenteId = utenti[0] ? utenti[0].id : 'romeo';
const utenteAttivo = () => utenti.find(u => u.id === utenteId) || utenti[0];
const salvaUtenti = () => Archivio.scriviGrezzo('utenti', utenti);

const IMPOSTAZIONI_BASE = { motore: 'sim', veloce: false, voce: true, max: 20, pianura: 8, perPct: 1 };
let imp = Object.assign({}, IMPOSTAZIONI_BASE, Archivio.leggi('impostazioni', {}));
let percorsi = Archivio.leggi('percorsi', []);
let storico = Archivio.leggi('storico', []);
let sceltePrg = Archivio.leggi('programmi', {});   // ultime impostazioni di ogni programma
let sceltePista = Archivio.leggi('pista', null);    // ultime impostazioni delle ripetute

// Cambio utente: si ricaricano i suoi dati (il collegamento all'ellittica e al cardio resta)
function caricaUtente(id) {
  utenteId = id; Archivio.scriviGrezzo('utenteAttivo', id);
  imp = Object.assign({}, IMPOSTAZIONI_BASE, Archivio.leggi('impostazioni', {}));
  storico = Archivio.leggi('storico', []);
  sceltePrg = Archivio.leggi('programmi', {});
  sceltePista = Archivio.leggi('pista', null);
  if (typeof caricaStatoPiano === 'function') caricaStatoPiano();
  if (typeof caricaPesate === 'function') caricaPesate();
}

// ---------- Formati ----------
const MANCA = '– –';   // dato mancante: due trattini (i valori hanno sempre almeno due cifre)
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
  if (id === 'mese') mostraMese();
  if (id === 'programmi') mostraProgrammi();
  if (id === 'pista') mostraPaginaPista();
  if (id === 'impostazioni') mostraImpostazioni();
  if (id === 'registro') mostraRegistro();
  if (id === 'piano') mostraPiano();
  if (id === 'home') { aggiornaTastoPiano(); }
  if (id === 'utenti') mostraUtenti();
  if (id === 'profiloUtente') mostraProfilo();
  if (id === 'progressi') mostraProgressi();
  mostraIntestazione(id);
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

// Il sergente (v0.22.0): saluto registrato in voci/<id>.mp3, detto toccando il proprio nome in "Chi fatica oggi?".
// Vale solo finché nome e sesso sono quelli della registrazione; per gli altri parla la voce del telefono.
const SERGENTE = { romeo: 'Romeo M', rosita: 'Rosita F', daniel: 'Daniel M', noemi: 'Noemi F' };
// Frasi del sergente (v0.23.0): una a metà allenamento e una alla fine; file voci/<nome>.mp3
const MOTTI = { meta: ['meta-divano', 'meta-lamenti', 'meta-respira', 'meta-smettere'],
                fine: ['fine-missione', 'fine-non-male', 'fine-prossima', 'fine-riposo'] };
const audioSergente = {};
let sergenteInCorso = null;
function preparaSergente() {   // file già in memoria: al tocco il saluto parte subito
  for (const id of Object.keys(SERGENTE).concat(MOTTI.meta, MOTTI.fine)) fetch('voci/' + id + '.mp3')
    .then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then(b => { audioSergente[id] = new Audio(URL.createObjectURL(b)); })
    .catch(e => Registro.scrivi('Sergente: ' + id + '.mp3 non caricato (' + e.message + ')'));
}
function fermaSergente() {
  if (!sergenteInCorso) return;
  sergenteInCorso.pause(); sergenteInCorso = null;
}
// Vero se il saluto è partito; se il file non si riesce a suonare chiama riserva
function salutaSergente(u, riserva) {
  const a = audioSergente[u.id];
  if (!a || SERGENTE[u.id] !== u.nome + ' ' + u.sesso) return false;
  zitta();
  suonaSergente(a, riserva);
  return true;
}
function suonaSergente(a, riserva) {
  const turno = turnoVoce;
  sergenteInCorso = a; a.currentTime = 0;
  a.onended = () => { if (sergenteInCorso === a) sergenteInCorso = null; };
  a.play().catch(e => {
    if (turno !== turnoVoce || sergenteInCorso !== a) return;   // fermato da un'altra frase o da Indietro
    sergenteInCorso = null;
    Registro.scrivi('Sergente: ' + e.message); if (riserva) riserva();
  });
}
// Una frase a caso, mai la stessa due volte di seguito (ultima ricordata per ogni utente)
function dilloSergente(tipo) {
  const ultime = Archivio.leggi('motti', {});
  const pronte = MOTTI[tipo].filter(n => audioSergente[n]);
  const nuove = pronte.filter(n => n !== ultime[tipo]);
  const scelte = nuove.length ? nuove : pronte;
  if (!scelte.length) return;
  const nome = scelte[Math.floor(Math.random() * scelte.length)];
  ultime[tipo] = nome; Archivio.scrivi('motti', ultime);
  suonaSergente(audioSergente[nome]);
}

// Protezione: la sintesi vocale di Chrome su Android a volte resta bloccata o in pausa.
// Prima di ogni frase la "sveglia"; se una frase dura da troppo la sblocca; se una frase
// non parte la riprova con la voce standard; gli errori vanno nel Registro.
let inizioFrase = 0;
function pronuncia(testo, allaFine, senzaVoceScelta) {
  fermaSergente();
  if (!('speechSynthesis' in window)) { if (allaFine) allaFine(); return; }
  if (speechSynthesis.speaking && Date.now() - inizioFrase > 15000) {
    Registro.scrivi('Voce: sintesi bloccata, la sblocco');
    speechSynthesis.cancel();
  }
  speechSynthesis.resume();
  const u = new SpeechSynthesisUtterance(testo);
  u.lang = 'it-IT'; u.rate = 1.15;
  if (voceIt && !senzaVoceScelta) u.voice = voceIt;
  u.onstart = () => { inizioFrase = Date.now(); };
  u.onend = () => { if (allaFine) allaFine(); };
  u.onerror = (e) => {
    Registro.scrivi('Voce: errore "' + (e.error || '?') + '" su: ' + testo);
    if (e.error === 'interrupted' || e.error === 'canceled') { if (allaFine) allaFine(); return; }
    if (u.voice) pronuncia(testo, allaFine, true);          // riprova con la voce standard
    else if (allaFine) allaFine();
  };
  inizioFrase = Date.now();
  speechSynthesis.speak(u);
}
// Frasi dei tasti: interrompono la frase precedente (se premi + tre volte dice solo l'ultimo livello)
let timerFrase = null;
let turnoVoce = 0;            // cresce a ogni nuova frase: una seconda parte rimasta in attesa non parte più
let ultimaParla = 0;          // quando è stata chiesta l'ultima frase (parla aspetta 250 ms prima di dirla)
function parla(testo) {
  if (!('speechSynthesis' in window)) return;
  if (kmInCorso) { frasePendente = testo; return; }
  turnoVoce++; ultimaParla = Date.now(); fermaSergente();
  speechSynthesis.cancel();
  clearTimeout(timerFrase);   // pressioni rapide: parte solo l'ultima frase
  timerFrase = setTimeout(() => { if (kmInCorso) frasePendente = testo; else pronuncia(testo); }, 250);
}
// Due frasi con una pausa precisa in mezzo ("Romeo" … 0,5 s … "zitto e pedala"): il punto non basta
function parlaConPausa(prima, dopo, ms) {
  if (!('speechSynthesis' in window)) return;
  const turno = ++turnoVoce;
  speechSynthesis.cancel();
  clearTimeout(timerFrase);
  timerFrase = setTimeout(() => {
    let fatto = false;
    pronuncia(prima, () => {
      if (fatto || turno !== turnoVoce) return;
      fatto = true;
      setTimeout(() => { if (turno === turnoVoce) pronuncia(dopo); }, ms);
    });
  }, 250);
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
// Indietro (v0.21.1): la voce della pagina che si lascia si ferma subito, comprese le frasi in attesa.
// Prima di cambiare pagina (fase di cattura). Nel profilo resta la frase nata dallo stesso tocco ("Zone non valide…").
function zitta() {
  fermaSergente();
  if (!('speechSynthesis' in window)) return;
  turnoVoce++; frasePendente = null; kmInCorso = false;
  clearTimeout(timerFrase);
  speechSynthesis.cancel();
}
document.addEventListener('click', e => {
  const b = e.target.closest('.tasto.indietro');
  if (b && !(b.id === 'btnIndietroProfilo' && Date.now() - ultimaParla < 400)) zitta();
}, true);
// La voce sta parlando o sta per farlo (parla aspetta 250 ms prima di dire la frase)
const voceOccupata = () => 'speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending) ||
  kmInCorso || !!sergenteInCorso || Date.now() - ultimaParla < 400;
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
// Tempo completo per la frase di fine: "45 minuti e 32 secondi", "1 ora, 5 minuti e 32 secondi"
function tempoCompletoParlato(s) {
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const parti = [];
  if (h) parti.push(h === 1 ? '1 ora' : h + ' ore');
  if (m) parti.push(m === 1 ? '1 minuto' : m + ' minuti');
  if (x || !parti.length) parti.push(x === 1 ? '1 secondo' : x + ' secondi');
  return parti.length > 1 ? parti.slice(0, -1).join(', ') + ' e ' + parti[parti.length - 1] : parti[0];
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
const BATTERIA_AVVISO = 30, BATTERIA_CRITICA = 10;   // % del braccialetto: avviso a fine allenamento / durante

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
let ultimoCardio = 0;          // ora dell'ultimo dato arrivato dal braccialetto
// Col braccialetto collegato conta solo il suo battito (null = tolto o senza segnale: trattino)
cardio.suBattito = (b) => { battitoCardio = b; ultimoCardio = Date.now(); if (sessione) sessione.battito = b; aggiornaSchermo(); };
// Riquadro del battito arancio scuro mentre il braccialetto si sta ricollegando
function segnaCardio() { $('vBatt').parentElement.classList.toggle('scollegato', cardio.voluto && !cardioCollegato); }
// Percentuale della batteria sul tasto verde (arancio sotto la soglia)
function mostraBatteriaCardio() {
  const btn = $('btnCardio');
  if (!btn.classList.contains('ok') || cardio.batteria === null) return;
  btn.innerHTML = 'Cardio collegato <span class="batt' + (cardio.batteria < BATTERIA_AVVISO ? ' bassa' : '') + '">' +
    cardio.batteria + '%</span>';
}
cardio.suBatteria = (b) => {
  mostraBatteriaCardio();
  if (sessione && b !== null && b <= BATTERIA_CRITICA && !sessione.avvisoBatteria) {   // una volta sola
    sessione.avvisoBatteria = true;
    parla('Batteria del braccialetto al ' + b + ' per cento.');
  }
};
cardio.suStato = (t, ok) => {
  // caduto da solo: grigio "Collegamento…" mentre riprova; scollegato dall'utente: arancio
  statoTasto($('btnCardio'), ok ? 'ok' : cardio.voluto ? 'attesa' : 'no', TESTI_CARDIO);
  mostraBatteriaCardio();
  if (ok && !cardioCollegato) parla('Cardio collegato');
  if (!ok && cardioCollegato) parla('Cardio scollegato');
  cardioCollegato = ok;
  segnaCardio();
  if (ok) ultimoCardio = Date.now();
  if (!ok) { battitoCardio = null; if (sessione) sessione.battito = null; aggiornaSchermo(); }
};
$('btnCardio').addEventListener('click', async () => {
  if (cardioCollegato || cardio.voluto) { cardio.disconnetti(); return; }   // verde: scollega; grigio mentre riprova: smette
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

async function iniziaSessione(percorso, programma, conRovescia, pista, piano) {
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
    percorso: percorso || null, percorsoFinito: false, ultimoInvio: 0, livelloInviato: null,
    programma: programma || null, fase: null,
    battInizio: cardioCollegato ? cardio.batteria : null,
    piano: piano || null,                           // seduta del piano (piano.js), se partita da lì
    pista: pista || null, pistaFinita: false, giriFatti: 0, giroInizio: 0, segIdx: 0, segInizio: 0,
    conto: conRovescia ? 5 : 0,
    baseUltima: null,                               // livello del percorso senza correzione (per azzerarla al cambio)
    stat: { velMax: 0, nLiv: 0, sLiv: 0, maxLiv: 0, nBatt: 0, sBatt: 0, maxBatt: 0, nRpm: 0, sRpm: 0, nWatt: 0, sWatt: 0, nFc: 0, inZona: 0, sopra: 0 },
    allarme: { attivo: false, ultimo: 0, rientro: 0, attesa: 0 }   // voce del battito sorvegliato
  };
  sessione.motto = finestraMotto(sessione);
  disponiBattito();
  // la pista compare solo dopo il conto alla rovescia, al posto del "Via!"
  // durante attesa e conto alla rovescia il riquadro (Mancano e grafico) resta nascosto: compare al Via al posto dell'anello
  $('pannelloPercorso').hidden = conRovescia || (!percorso && !programma && !pista);
  $('pannelloPercorso').classList.toggle('pista', !!pista);
  $('etiMancano').textContent = 'Mancano';
  $('unitaMancano').textContent = programma ? '' : 'km';
  // sui percorsi, programmi e pista niente livelli preimpostati
  document.querySelector('.preimpostati').hidden = !!(percorso || programma || pista);
  if (pista && pista.segmenti) sessione.livello = limita(pista.segmenti[0].livello, motore.livelloMin, Math.min(imp.max, motore.livelloMax));
  else if (pista && pista.livello) sessione.livello = limita(pista.livello, motore.livelloMin, Math.min(imp.max, motore.livelloMax));
  if (programma) {
    sessione.fase = pianoProgramma(programma, 0).fase;
    guidaProgramma(true);
  }
  $('btnPausa').textContent = 'Pausa';
  $('contoRovescia').hidden = !conRovescia;
  sessione.da = (document.querySelector('.pagina.attiva') || {}).id || 'home';   // per Indietro prima di partire
  vai('allenamento');
  const frase = programma ? programma.frase || 'Programma ' + programma.nome + ' iniziato, ' + durataParlata(programma.secondi) +
      (sessione.fase === 'riscaldamento' ? '. Inizio riscaldamento' : '')
    : percorso ? 'Percorso iniziato, ' + numeroParlato(percorso.metri / 1000) + ' chilometri'
    : pista ? (pista.segmenti ? 'Ripetute iniziate, ' + pista.num + ' da ' + pista.metriRip + ' metri'
                              : 'Pista iniziata, ' + (pista.giri === 1 ? '1 giro' : pista.giri + ' giri'))
    : 'Allenamento iniziato';
  if (sessione.conto > 0) {          // prima si aspetta il tasto Avvia, poi il conto alla rovescia; il tempo parte dopo il Via
    sessione.inPausa = true;
    sessione.fraseVia = percorso || programma || pista ? 'Via. ' + frase : 'Via';
    mostraAttesa();
  } else parla(frase);
  bloccaSchermo();
  motore.avvia();
  if (!programma) inviaLivello(true);
  aggiornaSchermo();
  disegnaProfilo();
}

$('btnLibero').addEventListener('click', () => iniziaSessione(null, null, true));

// Attesa prima di partire (v0.18.0): si vedono già livello, battito, ellittica e cardio;
// al centro il cerchio arancio "Avvia" fa partire il conto alla rovescia; Indietro torna senza partire.
function mostraAttesa() {
  sessione.attesa = true;
  $('etiConto').textContent = 'Pronto';
  $('vConto').textContent = 'Avvia'; $('vConto').classList.add('avvia');
  const a = $('anelloPieno'); a.style.transition = 'none'; a.style.strokeDashoffset = '0';   // anello pieno
  $('comandiCorsa').hidden = true; $('btnIndietroAll').hidden = false;
  // "Pronto…" aspetta che la voce finisca la frase in corso (es. "Ellittica collegata"), al massimo 5 secondi
  const inizio = Date.now();
  const prova = () => {
    if (!sessione || !sessione.attesa) return;
    if (voceOccupata() && Date.now() - inizio < 5000) { setTimeout(prova, 200); return; }
    parla('Pronto, tocca il tasto Avvia.');
  };
  setTimeout(prova, 700);
}
function chiudiAttesa() {
  $('vConto').classList.remove('avvia');
  $('comandiCorsa').hidden = false; $('btnIndietroAll').hidden = true;
}
$('anelloConto').addEventListener('click', () => {
  if (!sessione || !sessione.attesa) return;
  sessione.attesa = false;
  chiudiAttesa();
  $('etiConto').textContent = 'Si parte tra';
  $('vConto').textContent = sessione.conto;
  avviaConto(sessione.fraseVia);
});
$('btnIndietroAll').addEventListener('click', () => {
  if (!sessione || !sessione.attesa) return;
  const da = sessione.da;
  motore.ferma();
  sessione = null;
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  chiudiAttesa();
  parla('Allenamento annullato');
  vai(da === 'allenamento' ? 'home' : da);
});

// Conto alla rovescia: parte solo quando la pagina dell'allenamento è già sullo schermo.
// La voce dice "Si parte tra" (col 5 fermo), poi 5, 4, 3, 2, 1 e Via, un secondo esatto l'uno dall'altro;
// intorno al numero un anello arancio si riempie in un secondo e riparte vuoto.
function riempiAnello() {
  const a = $('anelloPieno');
  a.style.transition = 'none'; a.style.strokeDashoffset = '276.5';
  a.getBoundingClientRect();                     // fa ripartire l'animazione da vuoto
  a.style.transition = 'stroke-dashoffset 1s linear'; a.style.strokeDashoffset = '0';
}
function svuotaAnello() { const a = $('anelloPieno'); a.style.transition = 'none'; a.style.strokeDashoffset = '276.5'; }

function avviaConto(fraseVia) {
  const s = sessione;
  const numero = () => {
    $('vConto').textContent = s.conto;
    riempiAnello();
    speechSynthesis.cancel(); pronuncia(String(s.conto));
  };
  const avanti = () => {
    if (sessione !== s) return;                  // allenamento chiuso con Fine
    numero();
    s.timerConto = setInterval(() => {
      if (sessione !== s) { clearInterval(s.timerConto); return; }
      s.conto--;
      if (s.conto > 0) numero();
      else {
        clearInterval(s.timerConto);
        const anello = document.querySelector('.anello');
        anello.classList.add('partito');                     // animazione del "Via!"
        setTimeout(() => {
          $('contoRovescia').hidden = true; anello.classList.remove('partito');
          if (sessione === s && (s.pista || s.percorso || s.programma)) { $('pannelloPercorso').hidden = false; requestAnimationFrame(aggiornaSchermo); }
        }, 900);
        s.inPausa = false; s.ultimoTick = Date.now();
        s.kcalInizio = null; s.kcal = s.kcalMacchina ? 0 : null;   // calorie da zero al Via (niente di quelle dell'attesa)
        speechSynthesis.cancel(); pronuncia(fraseVia);
      }
    }, 1000);
  };
  svuotaAnello();
  requestAnimationFrame(() => setTimeout(() => {
    if (sessione !== s) return;
    if (!('speechSynthesis' in window)) return avanti();
    let fatto = false;
    const poi = () => { if (!fatto) { fatto = true; avanti(); } };
    pronuncia('Si parte tra', poi);              // in coda: un eventuale "Ellittica collegata" finisce prima
    setTimeout(poi, 4000);                       // se la voce non avvisa della fine
  }, 300));
}

// ---------- Battito sorvegliato (v0.21.0) ----------
// Solo nelle sedute del piano con una zona del battito: il riquadro Battito diventa grande al posto della Distanza,
// che scende tra i riquadri medi come "Km". Il livello non cambia mai da solo: lo abbassa chi pedala.
const BATT_VICINO = 5;         // ultimi battiti prima del massimo, massimo compreso: bordo arancio
const BATT_RIPETI = 30000;     // sopra il massimo la voce si ripete ogni 30 secondi
const BATT_RIENTRO = 5;        // secondi di fila sotto il massimo prima di dire "Battito a posto"
const zonaSeduta = () => sessione && sessione.piano && sessione.piano.fc || null;
function disponiBattito() {
  const fc = zonaSeduta(), batt = $('vBatt').parentElement, dist = $('vDist').parentElement;
  const grandi = document.querySelector('#allenamento .grandi'), medi = document.querySelector('#allenamento .medi');
  grandi.prepend(fc ? batt : dist);
  medi.append(fc ? dist : batt);
  $('etiDist').textContent = fc ? 'Km' : 'Distanza km';
  $('vLimiti').hidden = !fc;
  if (fc) $('vLimiti').textContent = fc[0] === null ? 'max ' + fc[1] : fc[0] + '–' + fc[1];
}
function coloraBattito() {
  const fc = zonaSeduta(), b = sessione.battito, c = $('vBatt').parentElement.classList;
  c.toggle('vicino', !!(fc && b && b <= fc[1] && b > fc[1] - BATT_VICINO));
  c.toggle('alto', !!(fc && b && b > fc[1]));
}
// Una volta al secondo, solo ad allenamento in corso (non in attesa, nel conto alla rovescia o in pausa)
function sorvegliaBattito() {
  const fc = zonaSeduta(), a = sessione.allarme, b = sessione.battito;
  if (!fc || !b) return;
  const ora = Date.now(), sopra = b > fc[1];
  a.rientro = sopra ? 0 : a.rientro + 1;
  const alto = sopra && (!a.attivo || ora - a.ultimo >= BATT_RIPETI);
  const aPosto = a.attivo && a.rientro >= BATT_RIENTRO;
  if (!alto && !aPosto) { a.attesa = 0; return; }
  // aspetta che finisca la frase in corso (al massimo 8 secondi, se la sintesi resta bloccata)
  if (!a.attesa) a.attesa = ora;
  if (voceOccupata() && !sergenteInCorso && ora - a.attesa < 8000) return;   // il sergente invece si interrompe subito
  a.attesa = 0; a.attivo = alto;
  if (alto) a.ultimo = ora;
  parlaKm(alto ? 'Battito alto, ' + b + ', abbassa il livello' : 'Battito a posto');   // come i km: non si interrompe
}

// ---------- Il sergente a metà allenamento e alla fine (v0.23.0) ----------
// Metà: una volta sola, intorno a metà (o tra 10 e 15 minuti nel libero), se la voce è libera e il battito è tranquillo;
// se non trova il momento giusto, per quella volta tace.
function finestraMotto(s) {
  return s.programma || s.pista || s.percorso ? { da: 0.45 + Math.random() * 0.1, a: 0.7 } : { da: 600 + Math.random() * 240, a: 900 };
}
function avanzamento(s) {     // da 0 a 1 se la fine è stabilita, altrimenti secondi
  if (s.programma) return s.secondi / s.programma.totale;
  if (s.pista || s.percorso) return s.distanza / (s.pista || s.percorso).metri;
  return s.secondi;
}
function battitoTranquillo() {
  const b = sessione.battito, fc = zonaSeduta();
  if (!b) return true;
  if (fc) return b <= fc[1] - BATT_VICINO && !sessione.allarme.attivo;
  const z = zoneDi(utenteAttivo());                // fuori dal piano: sotto l'inizio della zona 4 del profilo
  return !z || b < z[3];
}
function controllaMotto() {
  const m = sessione.motto, x = avanzamento(sessione);
  if (m.fatto || x < m.da) return;
  if (x > m.a) { m.fatto = true; return; }
  if (voceOccupata() || !battitoTranquillo()) return;
  m.fatto = true;
  dilloSergente('meta');
}
// Fine: dopo la frase finale. Se intanto parte un'altra frase, si preme Indietro o si ricomincia, tace.
function mottoFinale() {
  const turno = turnoVoce, inizio = Date.now();
  const prova = () => {
    if (turno !== turnoVoce || sessione || Date.now() - inizio > 60000) return;
    if (voceOccupata()) { setTimeout(prova, 300); return; }
    dilloSergente('fine');
  };
  setTimeout(prova, 700);
}

// Il tempo scorre ogni secondo (anche se la macchina non manda dati)
setInterval(() => {
  if (!sessione) return;
  const ora = Date.now();
  if (sessione.conto > 0) { sessione.ultimoTick = ora; aggiornaSchermo(); return; }   // conto alla rovescia in corso
  if (!sessione.inPausa) sessione.secondi += (ora - sessione.ultimoTick) / 1000;
  sessione.ultimoTick = ora;
  if (sessione.programma && !sessione.inPausa) guidaProgramma(false);
  if (!sessione) return;                            // il programma può essere appena finito
  if (sessione.ultimoDato && ora - sessione.ultimoDato > 4000) sessione.velocita = 0;
  if (cardioCollegato && battitoCardio !== null && ora - ultimoCardio > 5000) {   // braccialetto muto da 5 s
    Registro.scrivi('Cardio: nessun dato da 5 secondi');
    battitoCardio = null; sessione.battito = null;
  }
  if (!sessione.inPausa) {                          // dati per il riepilogo, un campione al secondo
    const st = sessione.stat, s = sessione;
    st.velMax = Math.max(st.velMax, s.velocita);
    st.nLiv++; st.sLiv += s.livello; st.maxLiv = Math.max(st.maxLiv, s.livello);
    if (s.battito) { st.nBatt++; st.sBatt += s.battito; st.maxBatt = Math.max(st.maxBatt, s.battito); }
    if (s.cadenza !== null && s.velocita > 0) { st.nRpm++; st.sRpm += s.cadenza; }
    if (s.potenza !== null && s.velocita > 0) { st.nWatt++; st.sWatt += s.potenza; }
    if (s.battito && !s.kcalMacchina) {             // calorie stimate dal battito, se la macchina non le manda
      const k = stimaKcalMinuto(s.battito);
      if (k > 0) s.kcal = (s.kcal || 0) + k / 60;
    }
    if (zonaSeduta() && s.battito) {                    // minuti con il battito nella zona della seduta del piano
      const [lo, hi] = s.piano.fc; st.nFc++;
      if ((lo === null || s.battito >= lo) && s.battito <= hi) st.inZona++;
      if (s.battito > hi) st.sopra++;
    }
    sorvegliaBattito();
    controllaMotto();
  }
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
  if (d.battito !== undefined && !cardio.voluto) sessione.battito = d.battito;   // col braccialetto (anche mentre si ricollega) solo il suo
  if (d.kcal !== undefined) {
    if (!sessione.kcalMacchina) { sessione.kcalMacchina = true; sessione.kcalInizio = null; }   // la macchina le manda: niente stima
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
  if (sessione && sessione.pista) guidaPista();
  aggiornaSchermo();
}

function controllaKm() {
  const kmFatti = Math.floor(sessione.distanza / 1000);
  while (sessione.km.length < kmFatti) {
    const n = sessione.km.length + 1;
    const t = sessione.secondi - sessione.ultimoKmTempo;
    sessione.ultimoKmTempo = sessione.secondi;
    sessione.km.push(Math.round(t));
    if (imp.voce && !sessione.programma && !sessione.pista) {   // nei programmi e in pista niente voce dei km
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
    if (!sessione) return;
    if (delta && sessione.livello === prima) sessione.correzione -= delta;   // al limite: niente correzione nascosta
  } else if (sessione.pista && sessione.pista.segmenti && !sessione.pistaFinita) {
    sessione.correzione += delta;
    guidaPista(true);
    if (!sessione) return;
    if (delta && sessione.livello === prima) sessione.correzione -= delta;
  } else if (sessione.programma && sessione.fase !== 'fine') {
    sessione.correzione += delta;
    guidaProgramma(true);
    if (!sessione) return;
    if (delta && sessione.livello === prima) sessione.correzione -= delta;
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
  if (!sessione || sessione.conto > 0) return;
  sessione.inPausa = !sessione.inPausa;
  $('btnPausa').textContent = sessione.inPausa ? 'Riprendi' : 'Pausa';
  parla(sessione.inPausa ? 'In pausa' : 'Allenamento ripreso');
});

// Fine dell'allenamento (tasto Fine, percorso completato o programma finito): salva e mostra il riepilogo
function terminaSessione(frase, conTempo = true) {   // nei programmi il tempo non si dice: è già stabilito
  if (!sessione) return;
  const s = sessione, st = s.stat, media = (n, t) => n ? Math.round(t / n) : null;
  const rec = {
    data: new Date(s.inizio).toISOString(),
    secondi: Math.round(s.secondi),
    metri: Math.round(s.distanza),
    kcal: s.kcal,
    percorso: s.percorso ? s.percorso.nome : null,
    programma: s.programma ? s.programma.nome : null,
    pista: s.pista ? s.pista.nome : null,
    km: s.km,
    velMax: Math.round(st.velMax * 10) / 10,
    livMedio: media(st.nLiv, st.sLiv), livMax: st.maxLiv || null,
    battMedio: media(st.nBatt, st.sBatt), battMax: st.maxBatt || null,
    rpmMedio: media(st.nRpm, st.sRpm), wattMedio: media(st.nWatt, st.sWatt)
  };
  if (s.piano) {
    rec.piano = s.piano;
    rec.zona = st.nFc ? { inZona: st.inZona, conBattito: st.nFc, sopra: st.sopra } : null;
  }
  if (s.distanza >= 50) { storico.unshift(rec); Archivio.scrivi('storico', storico); misuraRecupero(rec, utenteId); }   // recupero: battito 1 minuto dopo
  const frasePiano = s.piano && s.distanza >= 50 ? frasePianoFine(rec) : '';   // la seduta del piano conta come fatta
  // batteria del braccialetto: nel registro il consumo; sotto la soglia avviso per il prossimo allenamento
  let avvisoBatt = null;
  if (cardioCollegato && cardio.batteria !== null) {
    Registro.scrivi('Cardio: batteria a fine allenamento ' + cardio.batteria + '%' +
      (s.battInizio !== null ? ' (all\'inizio ' + s.battInizio + '%)' : ''));
    if (cardio.batteria < BATTERIA_AVVISO) avvisoBatt = cardio.batteria;
  }
  parla(frase + ' ' + numeroParlato(s.distanza / 1000) + ' chilometri' + (conTempo ? ' in ' + tempoCompletoParlato(s.secondi) : '') + '.' + frasePiano +
    (avvisoBatt !== null ? ' Batteria del braccialetto al ' + avvisoBatt + ' per cento, ricaricalo prima del prossimo allenamento.' : ''));
  motore.ferma();
  clearInterval(s.timerConto);
  sessione = null;
  if (s.distanza >= 50) mottoFinale();            // il sergente, dopo la frase finale
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  mostraRiepilogo(rec, avvisoBatt);
}
doppioTocco($('btnFine'), 'Premi ancora per finire', () => terminaSessione('Allenamento finito.'),
  () => parla('Premi ancora per finire'));

function mostraRiepilogo(r, avvisoBatt) {
  $('rpBatteria').hidden = avvisoBatt === null || avvisoBatt === undefined;
  if (!$('rpBatteria').hidden) $('rpBatteria').textContent = 'Braccialetto al ' + avvisoBatt + '%: ricaricalo prima del prossimo allenamento';
  const d = new Date(r.data);
  const quando = d.toLocaleDateString('it-IT') + ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  $('rpPiano').textContent = testoPianoRiepilogo(r);
  $('rpPiano').hidden = !r.piano;
  $('rpSopra').hidden = !(r.piano && r.zona);
  if (r.piano && r.zona) $('rpSopra').textContent = 'Tempo sopra ' + r.piano.fc[1] + ': ' + durata(r.zona.sopra);
  $('rpTipo').textContent = (r.percorso ? 'Percorso: ' + r.percorso : r.programma ? 'Programma: ' + r.programma : r.pista ? r.pista : 'Allenamento libero') + ' · ' + quando;
  const v = x => x === null || x === undefined ? MANCA : x;
  $('rpDist').textContent = virgola(r.metri / 1000, 2);
  $('rpTempo').textContent = durata(r.secondi);
  $('rpMedia').textContent = r.secondi ? virgola(r.metri / r.secondi * 3.6, 1) : MANCA;
  $('rpMax').textContent = r.velMax ? virgola(r.velMax, 1) : MANCA;
  $('rpKcal').textContent = r.kcal !== null && r.kcal !== undefined ? Math.round(r.kcal) : MANCA;
  $('rpBatt').textContent = v(r.battMedio);
  $('rpBattMax').textContent = v(r.battMax);
  $('rpPasso').textContent = r.metri >= 50 ? durata(r.secondi / (r.metri / 1000)) : MANCA;
  $('rpLiv').textContent = v(r.livMedio);
  $('rpLivMax').textContent = v(r.livMax);
  $('rpRpm').textContent = v(r.rpmMedio);
  $('rpWatt').textContent = v(r.wattMedio);
  vai('riepilogo');
}

// ---------- Percorsi .gpx ----------
// I grafici dei percorsi valgono sempre almeno 150 m di dislivello in altezza: una pianura resta piatta.
const DISLIVELLO_MIN_GRAFICO = 150;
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

// Percorsi pronti: stanno nella cartella percorsi/ del sito (elenco.json); si aggiungono quelli non ancora presenti
$('btnPronti').addEventListener('click', async () => {
  const btn = $('btnPronti'); btn.disabled = true;
  let aggiunti = 0;
  try {
    const elenco = await (await fetch('percorsi/elenco.json', { cache: 'no-cache' })).json();
    for (const f of elenco) {
      const p = leggiGpx(await (await fetch('percorsi/' + f, { cache: 'no-cache' })).text(), f);
      if (percorsi.some(x => x.nome === p.nome)) continue;
      p.id = Date.now() + aggiunti; percorsi.push(p); aggiunti++;
    }
    Archivio.scrivi('percorsi', percorsi);
    Registro.scrivi('Percorsi pronti: aggiunti ' + aggiunti);
    parla(aggiunti ? (aggiunti === 1 ? '1 percorso aggiunto' : aggiunti + ' percorsi aggiunti') : 'I percorsi pronti ci sono già tutti');
  } catch (e) {
    Registro.scrivi('Percorsi pronti: errore ' + e.message);
    parla('Percorsi pronti non disponibili, serve la connessione');
  }
  btn.disabled = false;
  mostraPercorsi();
});

function mostraPercorsi() {
  const el = $('elencoPercorsi'); el.innerHTML = '';
  if (!percorsi.length) { el.innerHTML = '<p>Nessun percorso. Aggiungi un file .gpx.</p>'; return; }
  for (const p of percorsi) {
    const box = document.createElement('div'); box.className = 'voce';
    box.innerHTML = '<div class="titolo"></div><div class="info">' + virgola(p.metri / 1000, 1) +
      ' km · salita ' + p.salita + ' m</div><div class="comandi"><button class="tasto">Avanti</button><button class="tasto">Elimina</button></div>';
    box.querySelector('.titolo').textContent = p.nome;
    box.querySelector('.titolo').classList.add('toccabile');
    box.querySelector('.titolo').addEventListener('click', () => apriScheda(p));
    const [avvia, elimina] = box.querySelectorAll('button');
    avvia.addEventListener('click', () => iniziaSessione(p, null, true));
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
  if (sessione.distanza >= p.metri) {             // percorso finito: l'allenamento si chiude da solo
    sessione.percorsoFinito = true;
    terminaSessione('Percorso completato.');
    return;
  }
  const pend = pendenzaA(p, sessione.distanza);
  const max = Math.min(imp.max, motore.livelloMax);
  // la correzione di + e − dura finché il percorso non cambia livello da solo
  const base = Math.round(imp.pianura + pend * imp.perPct);
  if (sessione.baseUltima !== null && base !== sessione.baseUltima) sessione.correzione = 0;
  sessione.baseUltima = base;
  const voluto = base + sessione.correzione;
  sessione.livello = limita(voluto, motore.livelloMin, max);
  inviaLivello(subito);
}

// Grafico a barre di un percorso: ogni barra è un tratto di 100 m, alta quanto il livello di quel tratto
// (da 1 al livello massimo di sicurezza); la linea bianca sopra è la forma del percorso (altitudine).
// Le barre già percorse sono arancio, quella in corso arancio chiaro, quelle da fare verdi.
const TRATTO_BARRE = 100;
function disegnaBarre(g, p, x0, w, h, da, a, pos) {
  const max = Math.min(imp.max, 32), tot = p.metri;
  const Y = l => h - 2 - l / max * (h - 6);   // scala da 0, così anche il livello 1 si vede
  const liv = m => limita(Math.round(imp.pianura + pendenzaA(p, m) * imp.perPct), 1, max);
  const mx = m => x0 + (m - da) / (a - da) * w;
  for (let m0 = Math.max(0, Math.floor(da / TRATTO_BARRE) * TRATTO_BARRE); m0 < Math.min(tot, a); m0 += TRATTO_BARRE) {
    const xa = Math.max(x0, mx(m0)), xb = Math.min(x0 + w, mx(Math.min(tot, m0 + TRATTO_BARRE)));
    if (xb <= xa) continue;
    const y = Y(liv(m0 + TRATTO_BARRE / 2));
    g.fillStyle = pos === null ? '#1F5A52' : m0 + TRATTO_BARRE <= pos ? '#FF6A13' : m0 <= pos ? '#FF9A5C' : '#1F5A52';
    g.fillRect(xa + 0.5, y, Math.max(1, xb - xa - 1), h - y);
  }
  const q = p.quote, mnq = Math.min(...q), spq = Math.max(DISLIVELLO_MIN_GRAFICO, Math.max(...q) - mnq);
  g.beginPath(); let primo = true;
  for (let x = 0; x <= w; x++) {
    const m = da + x / w * (a - da); if (m < 0 || m > tot) continue;
    const y = h - 4 - (quotaA(p, m) - mnq) / spq * (h - 10);
    primo ? g.moveTo(x0 + x, y) : g.lineTo(x0 + x, y); primo = false;
  }
  g.strokeStyle = '#E2F1EE'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
  return Y;
}

// Durante l'allenamento: finestra che scorre, 500 m dietro e 2,5 km davanti
function disegnaProfilo() {
  if (sessione && sessione.programma) return disegnaPiano();
  if (!sessione || !sessione.percorso) return;
  const c = $('profilo'), p = sessione.percorso;
  const w = c.clientWidth || 300, h = Math.max(20, c.clientHeight || 70);
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  // finestra di 3 km: 500 m dietro e 2,5 km davanti; ai bordi del percorso si ferma e si sposta la linea
  const tot = p.metri, pos = Math.min(sessione.distanza, tot), L = Math.min(3000, tot);
  const da = limita(pos - 500, 0, tot - L), a = da + L;
  disegnaBarre(g, p, 0, w, h, da, a, pos);
  const xp = (pos - da) / (a - da) * w;
  g.fillStyle = '#E2F1EE'; g.fillRect(xp - 1, 0, 2, h);
}

// ---------- Programmi ----------
// Ogni programma è una funzione: x = punto del programma (da 0 a 1) → livello intero tra min e max.
// Le salite e le discese sono fatte a gradini tutti uguali: un livello alla volta, stessa durata per ogni gradino.
function gradino(u, min, max) {                  // u da 0 a 1 → gradini uguali da min a max
  const span = max - min;
  return min + Math.min(span, Math.floor(limita(u, 0, 1) * (span + 1)));
}
// Su e giù a gradini uguali: 2·span+1 gradini, la punta dura come gli altri
const punta = (x, min, max) => Math.min(2 * (max - min), Math.floor(limita(x, 0, 1) * (2 * (max - min) + 1)));
const onda = (f, min, max) => Math.round(min + limita(f, 0, 1) * (max - min));
const PROGRAMMI = [
  { id: 'progressivo', nome: 'Progressivo', desc: 'Sale a gradini uguali fino alla fine', f: (x, a, b) => gradino(x, a, b) },
  { id: 'piramide', nome: 'Piramide', desc: 'Sale e poi scende a gradini uguali',
    f: (x, a, b) => { const k = punta(x, a, b); return a + (k <= b - a ? k : 2 * (b - a) - k); } },
  { id: 'scala', nome: 'Scala a gradini', desc: 'Sale a 4 gradini, poi riparte dal basso (3 volte)',
    f: (x, a, b) => onda(Math.min(3, Math.floor((x * 3 % 1) * 4)) / 3, a, b) },
  { id: 'intervalli', nome: 'Intervalli', desc: 'Alterna leggero e forte (12 tratti)',
    f: (x, a, b) => Math.floor(x * 12) % 2 ? b : a },
  { id: 'colline', nome: 'Colline', desc: 'Tre saliscendi dolci',
    f: (x, a, b) => onda((1 - Math.cos(2 * Math.PI * 3 * x)) / 2, a, b) },
  { id: 'altopiano', nome: 'Altopiano', desc: 'Sale, resta in alto, scende',
    f: (x, a, b) => x < 0.25 ? gradino(x * 4, a, b) : x < 0.75 ? b : gradino((1 - x) * 4, a, b) },
  { id: 'valle', nome: 'Valle', desc: 'Scende e poi risale a gradini uguali',
    f: (x, a, b) => { const k = punta(x, a, b); return a + (k <= b - a ? b - a - k : k - (b - a)); } },
  { id: 'bruciagrassi', nome: 'Brucia grassi', desc: 'A metà tra minimo e massimo, con piccole onde',
    f: (x, a, b) => onda(0.5 + 0.2 * Math.sin(2 * Math.PI * 4 * x), a, b) },
  { id: 'casuale', nome: 'Casuale', desc: 'Cambia senza schema, ogni volta diverso',
    f: (x, a, b, r) => onda((r || ESEMPIO_CASUALE)[Math.min(11, Math.floor(x * 12))], a, b) }
];
const ESEMPIO_CASUALE = [0.3, 0.7, 0.2, 0.6, 1, 0.1, 0.5, 0.9, 0.3, 0.8, 0.2, 0.6];
const FASE_RISC = 300, FASE_DEFAT = 300;   // 5 minuti fissi

function profiloCasuale() {                      // 12 tratti, ognuno ben diverso dal precedente
  const r = []; let ultimo = -1;
  while (r.length < 12) { const x = Math.floor(Math.random() * 10) / 9; if (Math.abs(x - ultimo) >= 0.25) { r.push(x); ultimo = x; } }
  return r;
}
function scelteDi(id) {
  return Object.assign({ min: imp.pianura, max: Math.min(imp.max, imp.pianura + 10), durata: 30, risc: true, defat: true },
    sceltePrg[id] || {});
}
// Disegno del programma: area arancio a gradini, campionata 240 volte
function profiloSvg(p, min, max) {
  const w = 240, h = 56, span = Math.max(1, max - min);
  let d = 'M0 ' + h;
  for (let i = 0; i < w; i++) {
    const y = (h - 6 - (p.f((i + 0.5) / w, min, max) - min) / span * (h - 10)).toFixed(1);
    d += ' L' + i + ' ' + y + ' L' + (i + 1) + ' ' + y;
  }
  return '<svg class="barre" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
    '<path d="' + d + ' L' + w + ' ' + h + ' Z" fill="#FF6A13"/></svg>';
}

function mostraProgrammi() {
  const el = $('elencoProgrammi'); el.innerHTML = '';
  for (const p of PROGRAMMI) {
    const box = document.createElement('div'); box.className = 'voce';
    box.innerHTML = '<div class="titolo"></div><div class="info"></div>' + profiloSvg(p, 1, 10) +
      '<div class="comandi"><button class="tasto">Scegli</button></div>';
    box.querySelector('.titolo').textContent = p.nome;
    box.querySelector('.info').textContent = p.desc;
    box.querySelector('button').addEventListener('click', () => apriProgramma(p.id));
    el.appendChild(box);
  }
}

let programmaAperto = null;
function apriProgramma(id) {
  const p = PROGRAMMI.find(x => x.id === id), s = scelteDi(id);
  programmaAperto = p;
  $('nomeProgramma').textContent = p.nome;
  $('descProgramma').textContent = p.desc;
  $('pMin').value = s.min; $('pMax').value = s.max; $('pDurata').value = s.durata;
  $('pRisc').checked = s.risc; $('pDefat').checked = s.defat;
  vai('programma');
  aggiornaAnteprima();
}
function leggiScelte() {
  const min = limita(parseInt($('pMin').value) || 1, 1, 32);
  const max = limita(parseInt($('pMax').value) || min, min, 32);
  const durata = limita(parseInt($('pDurata').value) || 30, 5, 180);
  return { min, max, durata, risc: $('pRisc').checked, defat: $('pDefat').checked };
}
function aggiornaAnteprima() {
  if (!programmaAperto) return;
  const s = leggiScelte();
  $('anteprimaProgramma').innerHTML = profiloSvg(programmaAperto, s.min, s.max);
}
['pMin', 'pMax', 'pDurata'].forEach(id => $(id).addEventListener('input', aggiornaAnteprima));

$('btnAvviaProg').addEventListener('click', () => {
  const p = programmaAperto; if (!p) return;
  const s = leggiScelte();
  sceltePrg[p.id] = s; Archivio.scrivi('programmi', sceltePrg);
  const r = p.id === 'casuale' ? profiloCasuale() : null;
  const prog = {
    nome: p.nome, min: s.min, max: s.max,
    livelloA: x => p.f(x, s.min, s.max, r),
    risc: s.risc ? FASE_RISC : 0, defat: s.defat ? FASE_DEFAT : 0,
    secondi: s.durata * 60
  };
  prog.totale = prog.risc + prog.secondi + prog.defat;
  iniziaSessione(null, prog, true);
});

// Fase e livello del programma al secondo t
// Riscaldamento e defaticamento: anche loro a gradini uguali di un livello.
function pianoProgramma(p, t) {
  const primo = p.livelloA(0), ultimo = p.livelloA(0.99999);
  if (t < p.risc) return { fase: 'riscaldamento', livello: gradino(t / p.risc, p.min, Math.max(p.min, primo)) };
  t -= p.risc;
  if (t < p.secondi) return { fase: 'programma', livello: p.livelloA(t / p.secondi) };
  t -= p.secondi;
  if (t < p.defat) return { fase: 'defaticamento', livello: ultimo - (gradino(t / p.defat, p.min, Math.max(p.min, ultimo)) - p.min) };
  return { fase: 'fine', livello: p.min };
}

const FRASI_FASE = { riscaldamento: 'Inizio riscaldamento', programma: 'Inizio programma',
  defaticamento: 'Inizio defaticamento', fine: 'Programma completato' };

function guidaProgramma(subito) {
  const piano = pianoProgramma(sessione.programma, sessione.secondi);
  const max = Math.min(imp.max, motore.livelloMax);
  if (piano.fase === 'fine' && sessione.fase !== 'fine') sessione.correzione = 0;
  const prima = sessione.livello;
  sessione.livello = limita(piano.livello + sessione.correzione, motore.livelloMin, max);
  const cambiato = sessione.livello !== prima;
  if (piano.fase !== sessione.fase) {
    sessione.fase = piano.fase;
    if (piano.fase === 'fine') { terminaSessione('Programma completato.', false); return; }
    parla(FRASI_FASE[piano.fase] + (cambiato ? '. Livello ' + sessione.livello : ''));
  } else if (!subito && cambiato) {
    parla('Livello ' + sessione.livello);           // nei programmi: voce a ogni cambio di livello automatico
  }
  inviaLivello(subito);
}

// Grafico del programma (riscaldamento e defaticamento compresi) con la posizione attuale
function disegnaPiano() {
  const c = $('profilo'), p = sessione.programma;
  const w = c.clientWidth || 300, h = Math.max(20, c.clientHeight || 70);
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  const punti = [];
  for (let x = 0; x < w; x++) punti.push(pianoProgramma(p, x / w * p.totale).livello);
  const min = Math.min(...punti), span = Math.max(1, Math.max(...punti) - min);
  g.fillStyle = '#173F3A'; g.strokeStyle = '#5FA89C'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, h);
  punti.forEach((l, x) => g.lineTo(x, h - 4 - (l - min) / span * (h - 10)));
  g.lineTo(w, h); g.closePath(); g.fill();
  g.beginPath(); punti.forEach((l, x) => { const y = h - 4 - (l - min) / span * (h - 10); x ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.stroke();
  const pos = limita(sessione.secondi / p.totale, 0, 1) * w;
  g.fillStyle = '#CFE3DF'; g.fillRect(pos - 1.5, 0, 3, h);
}

// ---------- Pista: giri da 400 m e ripetute ----------
// Pista di atletica vera (rettilinei 84,39 m, curva interna 36,5 m, 6 corsie) disegnata in orizzontale;
// il puntino gira in senso antiorario sulla corsia 1 (400 m), l'arrivo è in basso a destra.
// Nei giri: arancio il giro già fatto. Nelle ripetute: davanti al puntino si colora la fase in corso
// (arancio ripetuta, petrolio recupero) e quelle dopo, mai più di un giro; la lineetta bianca segna
// la fine della fase in corso quando cade entro il giro, ed è l'unica barra (l'arrivo c'è solo nei giri); al centro i metri che mancano davvero.
const GIRO = 400;
const RETT = 84.39, CURVA = 36.5, CORSIA = 2.2, CORSIE = 6;   // corsie disegnate più larghe del vero, per vederle
const COLORE_RIP = '#FF6A13', COLORE_REC = '#5FA79E';
function puntoPista(f, rr) {                          // f = frazione del giro sulla linea di raggio rr
  const Lc = Math.PI * rr, L = 2 * RETT + 2 * Lc; let d = ((f % 1) + 1) % 1 * L;
  if (d < Lc) { const a = Math.PI / 2 - d / rr; return [RETT / 2 + rr * Math.cos(a), rr * Math.sin(a)]; }
  d -= Lc; if (d < RETT) return [RETT / 2 - d, -rr];
  d -= RETT; if (d < Lc) { const a = -Math.PI / 2 - d / rr; return [-RETT / 2 + rr * Math.cos(a), rr * Math.sin(a)]; }
  d -= Lc; return [-RETT / 2 + d, rr];
}
function disegnaPista(centro, sotto) {
  const cv = $('profilo'), s = sessione, p = s.pista;
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 300, H = cv.clientHeight || 120;
  if (cv.width !== Math.round(W * dpr)) cv.width = Math.round(W * dpr);
  if (cv.height !== Math.round(H * dpr)) cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const RE = CURVA + CORSIE * CORSIA, sc = Math.min((W - 6) / (RETT + 2 * RE), (H - 6) / (2 * RE));
  const P = (x, y) => [W / 2 + x * sc, H / 2 + y * sc];
  const tratto = (f1, f2, rr) => {
    g.beginPath(); const n = Math.max(2, Math.ceil(Math.abs(f2 - f1) * 200));
    for (let i = 0; i <= n; i++) { const [x, y] = P(...puntoPista(f1 + (f2 - f1) * i / n, rr)); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  };
  const traverso = (f, colore, spessore) => {         // barra perpendicolare alle corsie, anche in curva
    const r0 = CURVA + CORSIA / 2, [x, y] = puntoPista(f, r0);          // punto esatto sulla corsia 1
    const cx = limita(x, -RETT / 2, RETT / 2), ux = (x - cx) / r0, uy = y / r0;   // direzione verso l'esterno
    const [x1, y1] = P(cx + ux * CURVA, uy * CURVA), [x2, y2] = P(cx + ux * RE, uy * RE);
    g.strokeStyle = colore; g.lineWidth = spessore; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  };
  tratto(0, 1, CURVA); g.fillStyle = '#123327'; g.fill();                        // prato
  tratto(0, 1, CURVA + CORSIE * CORSIA / 2); g.strokeStyle = '#4E261D';
  g.lineWidth = CORSIE * CORSIA * sc; g.stroke();                                // pista
  g.strokeStyle = 'rgba(214,234,230,0.30)'; g.lineWidth = 1;
  for (let k = 0; k <= CORSIE; k++) { tratto(0, 1, CURVA + k * CORSIA); g.stroke(); }   // corsie
  if (!p.segmenti) traverso(0, '#D6EAE6', 2);                                   // arrivo (solo nei giri: nelle ripetute una barra sola)
  const fr = s.distanza % GIRO / GIRO, rc = CURVA + CORSIA / 2, sp = Math.max(3, CORSIA * sc * 0.75);
  g.lineCap = 'round';
  if (p.segmenti) {
    let pos = fr, resto = 1, fine = null;
    for (let i = s.segIdx; i < p.segmenti.length && resto > 0; i++) {
      const seg = p.segmenti[i], metri = i === s.segIdx ? seg.a - s.distanza : seg.a - seg.da;
      const q = Math.min(metri / GIRO, resto);
      if (q > 0) { tratto(pos, pos + q, rc); g.strokeStyle = seg.tipo === 'ripetuta' ? COLORE_RIP : COLORE_REC;
        g.lineWidth = sp; g.lineCap = 'butt'; g.stroke(); }
      if (i === s.segIdx && metri / GIRO <= 1) fine = pos + q;   // fine della fase in corso
      pos += q; resto -= q;
    }
    if (fine !== null) traverso(fine, '#FFFFFF', 2);                           // sopra i colori
  } else if (fr > 0) { tratto(0, fr, rc); g.strokeStyle = COLORE_RIP; g.lineWidth = sp; g.stroke(); }
  const [x, y] = P(...puntoPista(fr, rc));                                       // puntino
  g.beginPath(); g.arc(x, y, Math.max(6, sp * 1.5), 0, 2 * Math.PI); g.fillStyle = '#FF6A13'; g.fill();
  g.lineWidth = 2.5; g.strokeStyle = '#0B1514'; g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#FF6A13';                               // scritta al centro
  g.font = '700 ' + Math.round(CURVA * sc * 0.62) + 'px system-ui, sans-serif'; g.textBaseline = 'alphabetic';
  g.fillText(centro, W / 2, H / 2 + CURVA * sc * 0.12);
  g.fillStyle = '#9FB9B4'; g.font = Math.round(CURVA * sc * 0.32) + 'px system-ui, sans-serif'; g.textBaseline = 'top';
  g.fillText(sotto, W / 2, H / 2 + CURVA * sc * 0.24);
}
// Scritte sopra la pista ("Giro 3 di 10", "Ripetuta 2 di 6", "Recupero 2 di 5") e disegno
function mostraPista() {
  const s = sessione, p = s.pista;
  if (!p.segmenti) {
    $('etiMancano').textContent = 'Giro'; $('vMancano').textContent = Math.min(s.giriFatti + 1, p.giri);
    $('unitaMancano').textContent = 'di ' + p.giri;
    disegnaPista(durata(s.secondi - s.giroInizio), 'tempo giro');
    return;
  }
  const seg = p.segmenti[Math.min(s.segIdx, p.segmenti.length - 1)], rip = seg.tipo === 'ripetuta';
  $('etiMancano').textContent = rip ? 'Ripetuta' : 'Recupero'; $('vMancano').textContent = seg.n;
  $('unitaMancano').textContent = 'di ' + (rip ? p.num : p.num - 1);
  disegnaPista(Math.max(0, Math.ceil(seg.a - s.distanza)) + ' m', rip ? 'alla fine' : 'recupero');
}
// Fasi delle ripetute in metri: ripetuta, recupero, ripetuta… (dopo l'ultima ripetuta niente recupero)
function segmentiRipetute(r) {
  const seg = []; let m = 0;
  for (let i = 1; i <= r.num; i++) {
    seg.push({ tipo: 'ripetuta', n: i, da: m, a: m + r.metriRip, livello: r.livR }); m += r.metriRip;
    if (i < r.num && r.metriRec > 0) { seg.push({ tipo: 'recupero', n: i, da: m, a: m + r.metriRec, livello: r.livRec }); m += r.metriRec; }
  }
  return seg;
}
// Durante l'allenamento: giri contati con la voce, fasi delle ripetute, fine automatica
function guidaPista(subito) {
  const s = sessione, p = s.pista;
  if (s.pistaFinita) return;
  while (s.giriFatti < Math.floor(s.distanza / GIRO)) {             // giro completato
    s.giriFatti++;
    const t = s.secondi - s.giroInizio; s.giroInizio = s.secondi;
    if (imp.voce && !p.segmenti && s.giriFatti < p.giri) parlaKm('Giro ' + s.giriFatti + ', ' + tempoParlato(t) + '.');
  }
  if (!p.segmenti) {
    if (s.distanza >= p.metri) { s.pistaFinita = true; terminaSessione('Pista completata.'); }
    return;
  }
  const max = Math.min(imp.max, motore.livelloMax);
  let i = p.segmenti.findIndex(g => s.distanza < g.a);
  if (i < 0) i = p.segmenti.length;                                // tutte le fasi fatte
  if (i !== s.segIdx) {                                            // cambio di fase: la correzione di + e − si azzera
    const fatta = p.segmenti[s.segIdx];
    let frase = fatta && fatta.tipo === 'ripetuta' ? 'Ripetuta ' + fatta.n + ' in ' + tempoParlato(s.secondi - s.segInizio) + '. ' : '';
    s.segIdx = i; s.segInizio = s.secondi; s.correzione = 0;
    if (i >= p.segmenti.length) { s.pistaFinita = true; terminaSessione(frase + 'Ripetute completate.'); return; }
    const ora = p.segmenti[i];
    s.livello = limita(ora.livello, motore.livelloMin, max);
    frase += (ora.tipo === 'ripetuta' ? 'Ripetuta ' + ora.n + ' di ' + p.num + '. Via!' : 'Recupero.');   // senza il livello: si vede sullo schermo
    parlaKm(frase);                                                // frase importante: non si interrompe
    inviaLivello(true);
    return;
  }
  s.livello = limita(p.segmenti[i].livello + s.correzione, motore.livelloMin, max);
  inviaLivello(subito);
}

function sceltePistaAttuali() {
  return Object.assign({ giri: 10, num: 6, metriRip: 400, metriRec: 200, livR: Math.min(imp.max, imp.pianura + 6), livRec: imp.pianura },
    sceltePista || {});
}
function mostraPaginaPista() {
  const r = sceltePistaAttuali();
  $('rGiri').value = r.giri; $('rNum').value = r.num; $('rMetri').value = r.metriRip; $('rRec').value = r.metriRec;
  $('rLivR').value = r.livR; $('rLivRec').value = r.livRec;
}
$('btnAvviaGiri').addEventListener('click', () => {
  const giri = limita(parseInt($('rGiri').value) || 10, 1, 100);
  sceltePista = Object.assign(sceltePistaAttuali(), { giri }); Archivio.scrivi('pista', sceltePista);
  iniziaSessione(null, null, true, { giri, metri: giri * GIRO, nome: 'Pista: ' + (giri === 1 ? '1 giro' : giri + ' giri') });
});
$('btnAvviaRip').addEventListener('click', () => {
  const r = {
    giri: sceltePistaAttuali().giri,
    num: limita(parseInt($('rNum').value) || 6, 1, 30),
    metriRip: limita(parseInt($('rMetri').value) || 400, 100, 5000),
    metriRec: limita(parseInt($('rRec').value) || 0, 0, 2000),
    livR: limita(parseInt($('rLivR').value) || imp.pianura, 1, 32),
    livRec: limita(parseInt($('rLivRec').value) || imp.pianura, 1, 32)
  };
  sceltePista = r; Archivio.scrivi('pista', r);
  const segmenti = segmentiRipetute(r);
  iniziaSessione(null, null, true, Object.assign({}, r, {
    segmenti, metri: segmenti[segmenti.length - 1].a, nome: 'Ripetute: ' + r.num + ' × ' + r.metriRip + ' m'
  }));
});

// ---------- Scheda del percorso ----------
// Si apre toccando il nome del percorso: grafico dell'altitudine con i km, dati e livello più alto previsto.
let percorsoAperto = null;
function apriScheda(p) {
  percorsoAperto = p;
  $('nomeScheda').textContent = p.nome;
  vai('schedaPercorso');
  const q = p.quote, tot = (q.length - 1) * p.passo;
  let sal = 0, dis = 0;
  for (let i = 1; i < q.length; i++) { const d = q[i] - q[i - 1]; if (d > 0) sal += d; else dis -= d; }
  let pMax = 0, pMin = 0, livMax = 1;
  const max = Math.min(imp.max, 32);
  for (let m = 0; m <= tot; m += p.passo) {
    const pe = pendenzaA(p, m); pMax = Math.max(pMax, pe); pMin = Math.min(pMin, pe);
    livMax = Math.max(livMax, limita(Math.round(imp.pianura + pe * imp.perPct), 1, max));
  }
  $('datiScheda').innerHTML = riga('Lunghezza', virgola(p.metri / 1000, 1) + ' km') +
    riga('Salita totale', Math.round(sal) + ' m') + riga('Discesa totale', Math.round(dis) + ' m') +
    riga('Pendenza max salita', virgola(pMax, 1) + '%') + riga('Pendenza max discesa', virgola(-pMin, 1) + '%') +
    riga('Livello più alto', livMax + (livMax === max ? ' (limite)' : ''));
  // tutto il percorso a barre, con i livelli 1, pianura e massimo a sinistra
  const c = $('profiloScheda'), w = c.clientWidth || 300, h = c.clientHeight || 110;
  c.width = w; c.height = h;
  const g = c.getContext('2d'), sx = 22;
  const Y = disegnaBarre(g, p, sx, w - sx, h, 0, p.metri, null);
  g.font = '12px system-ui'; g.fillStyle = '#7E9A95'; g.textAlign = 'right'; g.textBaseline = 'middle';
  [...new Set([1, imp.pianura, max])].forEach(l => g.fillText(String(l), sx - 4, Y(l)));
  g.strokeStyle = '#7E9A95'; g.lineWidth = 1; g.setLineDash([4, 4]);
  g.beginPath(); g.moveTo(sx, Y(imp.pianura)); g.lineTo(w, Y(imp.pianura)); g.stroke(); g.setLineDash([]);
  // km sotto il grafico, ultimo compreso
  const km = p.metri / 1000, fine = Math.round(km), passo = km <= 6 ? 1 : km <= 15 ? 2 : km <= 40 ? 5 : 10;
  const segni = [];
  for (let k = 0; k <= fine; k += passo) segni.push(k);
  if (segni[segni.length - 1] !== fine && fine - segni[segni.length - 1] >= passo / 2) segni.push(fine);
  $('kmScheda').innerHTML = segni.map((k, i) => '<span' + (i === segni.length - 1 ? ' class="ultimo"' : '') +
    ' style="left:' + Math.min(100, k / km * 100) + '%">' + k + '</span>').join('');
}
$('btnAvviaScheda').addEventListener('click', () => { if (percorsoAperto) iniziaSessione(percorsoAperto, null, true); });

// ---------- Schermo allenamento ----------
function aggiornaSchermo() {
  if (!sessione) return;
  const s = sessione;
  const fermo = s.conto > 0;          // attesa di Avvia e conto alla rovescia: tutto a zero, tranne livello e battito
  $('vVel').textContent = fermo ? '0,0' : virgola(s.velocita, 1);
  $('vDist').textContent = virgola(s.distanza / 1000, 2);
  const t = durata(s.secondi);
  $('vTempo').textContent = t;
  // distanza e tempo sempre della stessa grandezza
  $('vTempo').classList.toggle('lungo', t.length > 5);
  $('vDist').classList.toggle('lungo', t.length > 5 && !zonaSeduta());
  $('vBatt').classList.toggle('lungo', t.length > 5 && !!zonaSeduta());   // battito sorvegliato: è lui accanto al tempo
  $('vLiv').textContent = s.livello;
  document.querySelectorAll('.preimpostati .tasto').forEach(b =>
    b.classList.toggle('scelto', parseInt(b.dataset.livello) === s.livello));
  $('vBatt').textContent = s.battito ? s.battito : MANCA;
  segnaCardio(); coloraBattito();
  $('vPasso').textContent = !fermo && s.velocita > 0.5 ? durata(3600 / s.velocita) : MANCA;
  $('vKcal').textContent = fermo ? '0' : s.kcal !== null ? Math.round(s.kcal) : MANCA;
  $('vCad').textContent = fermo ? '0' : s.cadenza !== null ? Math.round(s.cadenza) : MANCA;
  $('vWatt').textContent = fermo ? '0' : s.potenza !== null ? s.potenza : MANCA;
  if (s.percorso) {
    $('vMancano').textContent = virgola(Math.max(0, s.percorso.metri - s.distanza) / 1000, 2);
    disegnaProfilo();
  }
  if (s.programma) {
    $('vMancano').textContent = durata(Math.max(0, s.programma.totale - s.secondi));
    disegnaProfilo();
  }
  if (s.pista && !$('pannelloPercorso').hidden) mostraPista();
}

// ---------- Storico ----------
const NOMI_MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio',
  'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const chiaveMese = d => d.getFullYear() * 12 + d.getMonth();
const nomeMese = k => NOMI_MESI[k % 12] + ' ' + Math.floor(k / 12);
const riga = (t, v) => '<div class="riga"><span>' + t + '</span><b>' + v + '</b></div>';

// Pagina Storico: totali di sempre e un tasto per ogni mese (solo i km), dal più recente
// ---------- Copia di sicurezza ----------
// Un file di testo con tutto: impostazioni, percorsi, storico, programmi, pista.
// Salva: si apre la condivisione di Android (Drive, WhatsApp, File…); se non c'è, si scarica.
// Carica: aggiunge allenamenti e percorsi che mancano (non cancella niente) e riprende livelli e voce del file.
function oggiPerNome() {
  const d = new Date(), z = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
}
// Formato 2 (v0.17.0): tutti gli utenti, ognuno con i suoi dati; i percorsi in comune.
function datiDi(id) {
  const g = k => Archivio.leggiGrezzo('u.' + id + '.' + k, null);
  return { impostazioni: g('impostazioni'), storico: g('storico') || [], programmi: g('programmi'), pista: g('pista'), piano: g('piano'), pesate: g('pesate') || [] };
}
$('btnSalvaCopia').addEventListener('click', async () => {
  const dati = { app: 'Zitto e pedala', versione: VERSIONE, formato: 2, data: new Date().toISOString(),
    dispositivo: Archivio.leggiGrezzo('dispositivo', {}), percorsi,
    utenti: utenti.map(u => Object.assign({}, u, { dati: datiDi(u.id) })) };
  const nome = 'zitto-e-pedala-copia-' + oggiPerNome() + '.txt';
  const file = new File([JSON.stringify(dati)], nome, { type: 'text/plain' });
  Registro.scrivi('Copia: ' + utenti.length + ' utenti, ' + percorsi.length + ' percorsi');
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Copia di Zitto e pedala' }); return; }
    catch (e) { if (e.name === 'AbortError') return; Registro.scrivi('Copia: condivisione non riuscita, la scarico'); }
  }
  const url = URL.createObjectURL(file), link = document.createElement('a');
  link.href = url; link.download = nome; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  parla('Copia salvata nei download');
});
// Unisce i dati di un utente letti dal file a quelli già presenti (aggiunge, non cancella)
function unisciDati(id, d) {
  const g = k => Archivio.leggiGrezzo('u.' + id + '.' + k, null), w = (k, v) => Archivio.scriviGrezzo('u.' + id + '.' + k, v);
  const st = g('storico') || [], date = new Set(st.map(x => x.data));
  let nuovi = 0;
  for (const x of d.storico || []) if (!date.has(x.data)) { st.push(x); nuovi++; }
  st.sort((x, y) => y.data.localeCompare(x.data)); w('storico', st);
  if (d.pesate && d.pesate.length) {             // pesate della bilancia: si aggiungono quelle mancanti
    const pe = g('pesate') || [], dp = new Set(pe.map(x => x.data));
    for (const x of d.pesate) if (!dp.has(x.data)) pe.push(x);
    pe.sort((x, y) => x.data.localeCompare(y.data)); w('pesate', pe);
  }
  if (d.impostazioni) w('impostazioni', Object.assign(g('impostazioni') || {}, d.impostazioni));
  if (d.programmi) w('programmi', d.programmi);
  if (d.pista) w('pista', d.pista);
  const pi = g('piano');
  if (d.piano && (!pi || (pi.id === d.piano.id && d.piano.indice > pi.indice) || pi.id !== d.piano.id)) w('piano', d.piano);
  return nuovi;
}
$('fileCopia').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d.app !== 'Zitto e pedala') throw new Error('non è una copia di Zitto e pedala');
    let nuoviAll = 0, nuoviPerc = 0, nuoviUt = 0;
    for (const p of d.percorsi || []) if (!percorsi.some(x => x.nome === p.nome && x.metri === p.metri)) { percorsi.push(p); nuoviPerc++; }
    Archivio.scrivi('percorsi', percorsi);
    if (d.utenti) {                                  // copia con più utenti: si riconoscono per id, poi per nome
      for (const u of d.utenti) {
        let qui = utenti.find(x => x.id === u.id) || utenti.find(x => x.nome.toLowerCase() === (u.nome || '').toLowerCase());
        if (!qui) {
          qui = Object.assign(nuovoUtente(utenti.some(x => x.id === u.id) ? 'u' + Date.now() + nuoviUt : u.id, u.nome), u);
          delete qui.dati; utenti.push(qui); nuoviUt++;
        } else {
          for (const k of ['foto', 'sesso', 'nascita', 'altezza', 'peso', 'pesoObiettivo', 'fcRiposo', 'fcMax', 'zone', 'piano'])
            if ((qui[k] === null || qui[k] === '' || qui[k] === undefined) && u[k] !== null && u[k] !== undefined) qui[k] = u[k];
        }
        nuoviAll += unisciDati(qui.id, u.dati || {});
      }
      salvaUtenti();
    } else {                                         // copia vecchia (un solo utente): va all'utente attivo
      const imp1 = {};
      if (d.impostazioni) for (const k of ['voce', 'max', 'pianura', 'perPct']) if (d.impostazioni[k] !== undefined) imp1[k] = d.impostazioni[k];
      nuoviAll += unisciDati(utenteId, { storico: d.storico, impostazioni: imp1, programmi: d.programmi, pista: d.pista, piano: d.piano });
    }
    caricaUtente(utenteId);
    Registro.scrivi('Copia caricata: ' + nuoviAll + ' allenamenti, ' + nuoviPerc + ' percorsi, ' + nuoviUt + ' utenti aggiunti');
    const conta = (n, uno, tanti) => n === 1 ? '1 ' + uno : n + ' ' + tanti;
    parla('Copia caricata. Aggiunti ' + conta(nuoviAll, 'allenamento', 'allenamenti') + ' e ' + conta(nuoviPerc, 'percorso', 'percorsi') +
      (nuoviUt ? ' e ' + conta(nuoviUt, 'utente', 'utenti') : '') + '.');
    mostraStorico();
  } catch (err) { Registro.scrivi('Copia: ' + err.message); alert('Impossibile caricare la copia: ' + err.message); }
});

function mostraStorico() {
  const tot = storico.reduce((a, x) => (a.m += x.metri, a.s += x.secondi, a), { m: 0, s: 0 });
  $('totali').innerHTML = riga('Allenamenti', storico.length) +
    riga('Km totali', virgola(tot.m / 1000, 1)) + riga('Tempo totale', durata(tot.s));
  const km = new Map([[chiaveMese(new Date()), 0]]);   // il mese in corso c'è sempre
  for (const x of storico) { const k = chiaveMese(new Date(x.data)); km.set(k, (km.get(k) || 0) + x.metri); }
  const el = $('elencoMesi'); el.innerHTML = '';
  [...km.keys()].sort((a, b) => b - a).forEach(k => {
    const b = document.createElement('button'); b.className = 'tasto';
    b.textContent = nomeMese(k) + ' · ' + virgola(km.get(k) / 1000, 1) + ' km';
    b.addEventListener('click', () => { meseAperto = k; vai('mese'); });
    el.appendChild(b);
  });
}

// Pagina del mese: totali del mese ed elenco dei suoi allenamenti
let meseAperto = null;
function mostraMese() {
  const k = meseAperto;
  const lista = storico.filter(x => chiaveMese(new Date(x.data)) === k);
  const m = lista.reduce((a, x) => a + x.metri, 0), s = lista.reduce((a, x) => a + x.secondi, 0);
  const conKcal = lista.filter(x => x.kcal !== null && x.kcal !== undefined);
  $('titoloMese').textContent = nomeMese(k);
  $('totaliMese').innerHTML = riga('Allenamenti', lista.length) + riga('Km', virgola(m / 1000, 1)) +
    riga('Tempo', durata(s)) + riga('Media km/h', s ? virgola(m / s * 3.6, 1) : '–') +
    riga('Calorie', conKcal.length ? Math.round(conKcal.reduce((a, x) => a + x.kcal, 0)) : '–');
  const el = $('elencoStorico'); el.innerHTML = '';
  lista.forEach(x => {
    const d = new Date(x.data);
    const media = x.secondi ? x.metri / x.secondi * 3.6 : 0;
    const box = document.createElement('div'); box.className = 'voce';
    box.innerHTML = '<div class="titolo">' + d.toLocaleDateString('it-IT') + ' ' +
      d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) + '</div>' +
      '<div class="info">' + virgola(x.metri / 1000, 2) + ' km · ' + durata(x.secondi) + ' · ' +
      virgola(media, 1) + ' km/h' + (x.kcal !== null && x.kcal !== undefined ? ' · ' + Math.round(x.kcal) + ' kcal' : '') +
      '</div><div class="info percorso"></div><div class="comandi"><button class="tasto">Elimina</button></div>';
    if (x.percorso) box.querySelector('.percorso').textContent = 'Percorso: ' + x.percorso;
    if (x.programma) box.querySelector('.percorso').textContent = 'Programma: ' + x.programma;
    if (x.pista) box.querySelector('.percorso').textContent = x.pista;
    if (x.piano) box.querySelector('.percorso').textContent = 'Sett. ' + x.piano.sett + ' ' + x.piano.seduta + ' · ' + box.querySelector('.percorso').textContent;
    doppioTocco(box.querySelector('button'), 'Conferma', () => {
      const idx = storico.indexOf(x);
      if (idx >= 0) { storico.splice(idx, 1); Archivio.scrivi('storico', storico); }
      mostraMese();
    });
    el.appendChild(box);
  });
}

// ---------- Impostazioni ----------
function mostraImpostazioni() {
  mostraMotore(); $('iVeloce').checked = imp.veloce; $('iVoce').checked = imp.voce;
  $('iMax').value = imp.max; $('iPianura').value = imp.pianura; $('iPerPct').value = imp.perPct;
}
function salvaImpostazioni(motoreNuovo) {
  const motorePrima = imp.motore, velocePrima = imp.veloce;
  if (typeof motoreNuovo === 'string') imp.motore = motoreNuovo;
  imp.veloce = $('iVeloce').checked; imp.voce = $('iVoce').checked;
  imp.max = limita(parseInt($('iMax').value) || 20, 1, 32);
  imp.pianura = limita(parseInt($('iPianura').value) || 8, 1, 32);
  imp.perPct = limita(parseFloat(String($('iPerPct').value).replace(',', '.')) || 0, 0, 5);
  Archivio.scrivi('impostazioni', imp);
  if (imp.motore !== motorePrima || (imp.motore === 'sim' && imp.veloce !== velocePrima)) creaMotore();
}
['iVeloce', 'iVoce', 'iMax', 'iPianura', 'iPerPct'].forEach(id => $(id).addEventListener('change', salvaImpostazioni));
// tendina del motore: in alto quello scelto, sotto gli altri
const ORDINE_MOTORI = ['sim', 'iconsole', 'ftms'];
function mostraMotore() {
  const casella = $('tendinaMotore').querySelector('.casella');
  const tasti = [...casella.children];
  ORDINE_MOTORI.slice().sort((x, y) => (y === imp.motore) - (x === imp.motore))
    .forEach(v => casella.appendChild(tasti.find(t => t.dataset.valore === v)));
  tasti.forEach(t => t.classList.toggle('attiva', t.dataset.valore === imp.motore));
}
$('tendinaMotore').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const tendina = $('tendinaMotore');
  if (!tendina.classList.contains('aperta')) { tendina.classList.add('aperta'); return; }
  tendina.classList.remove('aperta');
  if (t.dataset.valore !== imp.motore) salvaImpostazioni(t.dataset.valore);
  mostraMotore();
});
document.addEventListener('click', e => {
  if (!e.target.closest('#tendinaMotore')) $('tendinaMotore').classList.remove('aperta');
});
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
preparaSergente();
creaMotore();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
