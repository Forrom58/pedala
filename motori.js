// Pedala – motori di collegamento: FTMS, iConsole (diagnostica), Simulatore, Cardio
'use strict';

// ---------- Registro (diagnostica) ----------
const Registro = {
  righe: [],
  scrivi(msg) {
    const t = new Date().toLocaleTimeString('it-IT');
    this.righe.push(t + '  ' + msg);
    if (this.righe.length > 800) this.righe.shift();
    if (this.allaModifica) this.allaModifica();
  }
};

function esadecimale(dv) {
  const b = [];
  for (let i = 0; i < dv.byteLength; i++) b.push(dv.getUint8(i).toString(16).padStart(2, '0'));
  return b.join(' ');
}

async function scriviCaratteristica(car, dati) {
  if (car.writeValueWithResponse) return car.writeValueWithResponse(dati);
  return car.writeValue(dati);
}

// ---------- Base comune ----------
class MotoreBase {
  constructor() {
    this.suDati = null;     // funzione(dati)
    this.suStato = null;    // funzione(testo, collegato)
    this.livelloMin = 1;
    this.livelloMax = 32;
    this.collegato = false;
  }
  emetti(d) { if (this.suDati) this.suDati(d); }
  stato(testo, collegato) {
    this.collegato = collegato;
    Registro.scrivi(this.nome + ': ' + testo);
    if (this.suStato) this.suStato(testo, collegato);
  }
  async impostaLivello(n) {}
  async avvia() {}
  async ferma() {}
  disconnetti() {}
}

// ---------- FTMS (Fitness Machine Service, standard Bluetooth) ----------
const FTMS = {
  SERVIZIO: 0x1826,
  ELLITTICA: 0x2ACE,      // Cross Trainer Data
  BICI: 0x2AD2,           // Indoor Bike Data
  CONTROLLO: 0x2AD9,      // Fitness Machine Control Point
  INTERVALLO: 0x2AD6      // Supported Resistance Level Range
};

class MotoreFTMS extends MotoreBase {
  constructor() {
    super();
    this.nome = 'FTMS';
    this.device = null;
    this.ctrl = null;
    this.scala = 1;           // 10 se la macchina usa i decimi di livello
    this.formato = 'int16';   // poi eventualmente 'uint8'
    this.attesa = null;       // risposta del punto di controllo
    this.tentativi = 0;
    this.chiusuraVoluta = false;
  }

  async connetti() {
    this.device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [FTMS.SERVIZIO] }],
      optionalServices: [0x180A]
    });
    this.device.addEventListener('gattserverdisconnected', () => this.persa());
    this.chiusuraVoluta = false;
    await this.apri();
  }

  async apri() {
    this.stato('collegamento a ' + (this.device.name || 'macchina') + '…', false);
    const server = await this.device.gatt.connect();
    const serv = await server.getPrimaryService(FTMS.SERVIZIO);
    const cars = await serv.getCharacteristics();
    Registro.scrivi('FTMS: caratteristiche ' + cars.map(c => c.uuid.slice(4, 8)).join(', '));

    let dati = false;
    for (const uuid of [FTMS.ELLITTICA, FTMS.BICI]) {
      try {
        const c = await serv.getCharacteristic(uuid);
        c.addEventListener('characteristicvaluechanged', e => this.leggi(uuid, e.target.value));
        await c.startNotifications();
        Registro.scrivi('FTMS: ricevo dati da ' + uuid.toString(16));
        dati = true;
      } catch (e) { /* non presente */ }
    }
    if (!dati) Registro.scrivi('FTMS: nessuna caratteristica dati trovata');

    try {
      const r = await serv.getCharacteristic(FTMS.INTERVALLO);
      const v = await r.readValue();
      const min = v.getInt16(0, true), max = v.getInt16(2, true), inc = v.getUint16(4, true);
      Registro.scrivi('FTMS: livelli grezzi min ' + min + ' max ' + max + ' passo ' + inc);
      this.scala = max >= 100 ? 10 : 1;
      this.livelloMin = Math.max(1, Math.round(min / this.scala));
      this.livelloMax = Math.round(max / this.scala);
    } catch (e) { Registro.scrivi('FTMS: intervallo livelli non letto, uso 1–32'); }

    try {
      this.ctrl = await serv.getCharacteristic(FTMS.CONTROLLO);
      this.ctrl.addEventListener('characteristicvaluechanged', e => this.risposta(e.target.value));
      await this.ctrl.startNotifications();
      const ok = await this.comando([0x00]);   // richiesta di controllo
      Registro.scrivi('FTMS: richiesta controllo ' + (ok ? 'accettata' : 'rifiutata'));
    } catch (e) {
      this.ctrl = null;
      Registro.scrivi('FTMS: punto di controllo non disponibile (' + e.message + ')');
    }
    this.tentativi = 0;
    this.stato('collegata', true);
  }

  // Invia un comando e aspetta la risposta (0x80, codice, esito). Esito 1 = riuscito.
  comando(byte) {
    if (!this.ctrl) return Promise.resolve(false);
    return new Promise(async (fatto) => {
      const timer = setTimeout(() => { this.attesa = null; fatto(false); }, 2000);
      this.attesa = { codice: byte[0], fatto: (ok) => { clearTimeout(timer); fatto(ok); } };
      try { await scriviCaratteristica(this.ctrl, new Uint8Array(byte)); }
      catch (e) { clearTimeout(timer); this.attesa = null; Registro.scrivi('FTMS: errore scrittura ' + e.message); fatto(false); }
    });
  }

  risposta(v) {
    Registro.scrivi('FTMS controllo ← ' + esadecimale(v));
    if (v.byteLength >= 3 && v.getUint8(0) === 0x80 && this.attesa && v.getUint8(1) === this.attesa.codice) {
      const a = this.attesa; this.attesa = null; a.fatto(v.getUint8(2) === 0x01);
    }
  }

  async avvia() { if (this.ctrl) await this.comando([0x07]); }
  async ferma() { if (this.ctrl) await this.comando([0x08, 0x01]); }

  async impostaLivello(n) {
    if (!this.ctrl) return;
    const val = Math.round(n * this.scala);
    let ok = false;
    if (this.formato === 'int16') {
      ok = await this.comando([0x04, val & 0xff, (val >> 8) & 0xff]);
      if (!ok && val <= 255) {
        ok = await this.comando([0x04, val]);
        if (ok) { this.formato = 'uint8'; Registro.scrivi('FTMS: uso il formato a 1 byte'); }
      }
    } else {
      ok = await this.comando([0x04, Math.min(255, val)]);
    }
    Registro.scrivi('FTMS: livello ' + n + (ok ? ' impostato' : ' NON confermato'));
  }

  leggi(uuid, v) {
    try {
      const d = uuid === FTMS.ELLITTICA ? this.leggiEllittica(v) : this.leggiBici(v);
      this.emetti(d);
    } catch (e) {
      Registro.scrivi('FTMS: dato non leggibile ' + esadecimale(v));
    }
  }

  // Cross Trainer Data: 3 byte di flag
  leggiEllittica(v) {
    const f = v.getUint8(0) | (v.getUint8(1) << 8) | (v.getUint8(2) << 16);
    let i = 3; const d = {};
    const u16 = () => { const x = v.getUint16(i, true); i += 2; return x; };
    const s16 = () => { const x = v.getInt16(i, true); i += 2; return x; };
    if (!(f & 1)) d.velocita = u16() / 100;
    if (f & (1 << 1)) i += 2;
    if (f & (1 << 2)) { d.distanza = v.getUint8(i) | (v.getUint8(i + 1) << 8) | (v.getUint8(i + 2) << 16); i += 3; }
    if (f & (1 << 3)) { d.cadenza = u16(); i += 2; }      // passi al minuto
    if (f & (1 << 4)) i += 2;
    if (f & (1 << 5)) i += 4;
    if (f & (1 << 6)) i += 4;
    if (f & (1 << 7)) d.livelloMacchina = s16() / this.scala;
    if (f & (1 << 8)) d.potenza = s16();
    if (f & (1 << 9)) i += 2;
    if (f & (1 << 10)) { const k = u16(); i += 3; if (k !== 0xffff) d.kcal = k; }
    if (f & (1 << 11)) { const h = v.getUint8(i); i += 1; if (h) d.battito = h; }
    return d;
  }

  // Indoor Bike Data: 2 byte di flag
  leggiBici(v) {
    const f = v.getUint16(0, true);
    let i = 2; const d = {};
    const u16 = () => { const x = v.getUint16(i, true); i += 2; return x; };
    const s16 = () => { const x = v.getInt16(i, true); i += 2; return x; };
    if (!(f & 1)) d.velocita = u16() / 100;
    if (f & (1 << 1)) i += 2;
    if (f & (1 << 2)) d.cadenza = u16() / 2;
    if (f & (1 << 3)) i += 2;
    if (f & (1 << 4)) { d.distanza = v.getUint8(i) | (v.getUint8(i + 1) << 8) | (v.getUint8(i + 2) << 16); i += 3; }
    if (f & (1 << 5)) d.livelloMacchina = s16() / this.scala;
    if (f & (1 << 6)) d.potenza = s16();
    if (f & (1 << 7)) i += 2;
    if (f & (1 << 8)) { const k = u16(); i += 3; if (k !== 0xffff) d.kcal = k; }
    if (f & (1 << 9)) { const h = v.getUint8(i); i += 1; if (h) d.battito = h; }
    return d;
  }

  async persa() {
    if (this.chiusuraVoluta) return;
    this.stato('collegamento perso', false);
    while (this.tentativi < 5 && !this.chiusuraVoluta) {
      this.tentativi++;
      await new Promise(r => setTimeout(r, 2000));
      try { await this.apri(); return; }
      catch (e) { Registro.scrivi('FTMS: tentativo ' + this.tentativi + ' fallito'); }
    }
    this.stato('scollegata', false);
  }

  disconnetti() {
    this.chiusuraVoluta = true;
    if (this.device && this.device.gatt.connected) this.device.gatt.disconnect();
    this.stato('scollegata', false);
  }
}

// ---------- iConsole: per ora solo diagnostica ----------
// Il protocollo iConsole non è documentato: questo motore si collega,
// elenca servizi e caratteristiche e registra tutti i dati ricevuti.
// I comandi verranno aggiunti dopo la prova sulla macchina vera.
class MotoreIConsole extends MotoreBase {
  constructor() { super(); this.nome = 'iConsole'; this.device = null; }

  async connetti() {
    this.device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [
        0x1826, 0x180D, 0x180A, 0x1816, 0x1818, 0xFFF0, 0xFFE0, 0xFFF1,
        '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
        '49535343-fe7d-4ae5-8fa9-9fafd205e455'
      ]
    });
    this.device.addEventListener('gattserverdisconnected', () => this.stato('scollegata', false));
    this.stato('collegamento a ' + (this.device.name || 'dispositivo') + '…', false);
    const server = await this.device.gatt.connect();
    const servizi = await server.getPrimaryServices();
    for (const s of servizi) {
      Registro.scrivi('servizio ' + s.uuid);
      let cars = [];
      try { cars = await s.getCharacteristics(); } catch (e) {}
      for (const c of cars) {
        const prop = ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'].filter(k => c.properties[k]);
        Registro.scrivi('  car. ' + c.uuid + ' [' + prop.join(',') + ']');
        if (c.properties.notify || c.properties.indicate) {
          c.addEventListener('characteristicvaluechanged', e =>
            Registro.scrivi('← ' + c.uuid.slice(4, 8) + ': ' + esadecimale(e.target.value)));
          try { await c.startNotifications(); } catch (e) {}
        }
      }
    }
    this.stato('collegata (solo diagnostica: guarda il Registro)', true);
  }

  async impostaLivello(n) { Registro.scrivi('iConsole: cambio livello non ancora disponibile (' + n + ')'); }

  disconnetti() {
    if (this.device && this.device.gatt.connected) this.device.gatt.disconnect();
    this.stato('scollegata', false);
  }
}

// ---------- Simulatore ----------
class MotoreSimulatore extends MotoreBase {
  constructor(veloce) {
    super();
    this.nome = 'Simulatore';
    this.veloce = veloce;   // velocità ×10 per provare in fretta
    this.livello = 8;
    this.dist = 0; this.kcal = 0;   // il battito non si inventa: viene solo dal braccialetto o dall'ellittica vera
    this.timer = null;
  }
  async connetti() {
    this.timer = setInterval(() => this.passo(), 1000);
    this.stato('collegato', true);
  }
  passo() {
    let v = 13 - 0.12 * (this.livello - 8) + (Math.random() - 0.5) * 0.6;
    v = Math.max(4, v);
    if (this.veloce) v *= 10;
    const vb = this.veloce ? v / 10 : v;
    const potenza = Math.round(40 + this.livello * 6 + vb * 3);
    this.dist += v / 3.6;
    this.kcal += potenza / 1000;
    this.emetti({
      velocita: v,
      distanza: Math.round(this.dist),
      cadenza: Math.round(vb * 4.5),
      potenza,
      kcal: Math.round(this.kcal)
    });
  }
  async impostaLivello(n) { this.livello = n; Registro.scrivi('Simulatore: livello ' + n); }
  disconnetti() { clearInterval(this.timer); this.timer = null; this.stato('scollegato', false); }
}

// ---------- Fascia/braccialetto cardio (Heart Rate standard) ----------
class Cardio {
  // voluto = l'utente vuole il cardio collegato: se la connessione cade da sola si riprova ogni 3 secondi
  // (stesso braccialetto, senza finestra di scelta) finché non torna o finché l'utente non preme il tasto.
  constructor() {
    this.suBattito = null; this.suStato = null; this.device = null;
    this.voluto = false; this.timerRiprova = null; this.provando = false; this.tentativi = 0; this.ultimoDato = 0;
    this.batteria = null; this.suBatteria = null;
    this.gestoreBatt = e => this.batteriaLetta(e.target.value.getUint8(0));
    this.gestore = e => this.dato(e);
  }
  async connetti() {
    this.device = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }],
      optionalServices: ['battery_service'] });   // la batteria, se il braccialetto la fornisce
    this.device.addEventListener('gattserverdisconnected', () => this.persa());
    this.voluto = true;
    try { await this.apri(); } catch (e) { this.voluto = false; throw e; }
  }
  async apri() {
    const server = await this.device.gatt.connect();
    const s = await server.getPrimaryService('heart_rate');
    const c = await s.getCharacteristic('heart_rate_measurement');
    this.statoValido = null;
    c.removeEventListener('characteristicvaluechanged', this.gestore);   // mai due volte lo stesso ascolto
    c.addEventListener('characteristicvaluechanged', this.gestore);
    await c.startNotifications();
    this.leggiBatteria(server);
    if (this.tentativi) Registro.scrivi('Cardio: ricollegato dopo ' + this.tentativi + (this.tentativi === 1 ? ' tentativo' : ' tentativi'));
    this.tentativi = 0;
    this.avvisa('collegato: ' + (this.device.name || 'cardio'), true);
  }
  // Batteria (servizio standard 0x180F): letta al collegamento e poi aggiornata se il braccialetto la notifica
  async leggiBatteria(server) {
    try {
      const s = await server.getPrimaryService('battery_service');
      const c = await s.getCharacteristic('battery_level');
      this.batteriaLetta((await c.readValue()).getUint8(0));
      try {
        c.removeEventListener('characteristicvaluechanged', this.gestoreBatt);
        c.addEventListener('characteristicvaluechanged', this.gestoreBatt);
        await c.startNotifications();
      } catch (e) { /* senza notifiche: basta la lettura al collegamento */ }
    } catch (e) {
      this.batteria = null;
      Registro.scrivi('Cardio: batteria non disponibile (' + e.message + ')');
      if (this.suBatteria) this.suBatteria(null);
    }
  }
  batteriaLetta(b) {
    if (b === this.batteria) return;
    this.batteria = b;
    Registro.scrivi('Cardio: batteria ' + b + '%');
    if (this.suBatteria) this.suBatteria(b);
  }
  // Battito valido solo se è più di 0 e, quando il braccialetto lo sa dire, se tocca la pelle;
  // altrimenti null (sullo schermo il trattino). Nel registro i cambi tra valido e non valido.
  dato(e) {
    const v = e.target.value, f = v.getUint8(0);
    const bpm = (f & 1) ? v.getUint16(1, true) : v.getUint8(1);
    const contattoNoto = !!(f & 4), contatto = !!(f & 2);
    const motivo = !bpm ? 'valore 0' : contattoNoto && !contatto ? 'nessun contatto con la pelle' : null;
    const valido = !motivo;
    this.ultimoDato = Date.now();
    if (valido !== this.statoValido) {
      Registro.scrivi('Cardio: ' + (valido ? 'battito valido (' + bpm + ')' : 'battito non valido: ' + motivo) +
        ', flag 0x' + f.toString(16));
      this.statoValido = valido;
    }
    if (this.suBattito) this.suBattito(valido ? bpm : null);
  }
  persa() {
    const da = this.ultimoDato ? Math.round((Date.now() - this.ultimoDato) / 1000) : null;
    this.avvisa('scollegato' + (da !== null ? ' (ultimo dato ' + da + ' s prima)' : ''), false);
    if (this.voluto) { Registro.scrivi('Cardio: provo a ricollegarlo ogni 3 secondi'); this.riprova(); }
  }
  riprova() {
    clearTimeout(this.timerRiprova);
    this.timerRiprova = setTimeout(async () => {
      if (!this.voluto || this.provando || (this.device && this.device.gatt.connected)) return;
      this.provando = true; this.tentativi++;
      try { await this.apri(); }
      catch (e) { if (this.tentativi === 1) Registro.scrivi('Cardio: non ancora raggiungibile (' + e.message + ')'); this.riprova(); }
      finally { this.provando = false; }
    }, 3000);
  }
  avvisa(t, ok) { Registro.scrivi('Cardio: ' + t); if (this.suStato) this.suStato(t, ok); }
  disconnetti() {                                   // scelta dell'utente: niente nuovi tentativi
    this.voluto = false; clearTimeout(this.timerRiprova); this.tentativi = 0;
    if (this.device && this.device.gatt.connected) this.device.gatt.disconnect();
    else this.avvisa('ricollegamento annullato', false);
  }
}

