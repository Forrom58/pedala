// Zitto e pedala – utenti: "Chi fatica oggi?", profilo, intestazione con foto e nome, zone del battito, calorie
'use strict';

// ---------- Calcoli dal profilo ----------
function etaDi(u) {
  if (!u.nascita) return null;
  const n = new Date(u.nascita), o = new Date();
  if (isNaN(n)) return null;
  let a = o.getFullYear() - n.getFullYear();
  if (o.getMonth() < n.getMonth() || (o.getMonth() === n.getMonth() && o.getDate() < n.getDate())) a--;
  return a;
}
const fcMaxCalcolato = u => { const e = etaDi(u); return e === null ? null : Math.round(208 - 0.7 * e); };   // formula di Tanaka
const fcMaxDi = u => u.fcMax || fcMaxCalcolato(u);
const PCT_ZONE = [0.5, 0.6, 0.7, 0.8, 0.9];      // inizio di Z1…Z5
const NOMI_ZONE = ['Z1 recupero', 'Z2 facile', 'Z3 medio', 'Z4 impegnativo', 'Z5 massimo'];
// Inizio di ogni zona: con il battito a riposo metodo di Karvonen, altrimenti percentuale del massimo.
// u.zone = inizi di Z2…Z5 scritti a mano (prevalgono sul calcolo).
function zoneCalcolate(u) {
  const max = fcMaxDi(u); if (!max) return null;
  const r = u.fcRiposo;
  return PCT_ZONE.map(p => Math.round(r ? r + p * (max - r) : p * max));
}
function zoneDi(u) {
  const c = zoneCalcolate(u); if (!c) return null;
  return u.zone ? [c[0]].concat(u.zone) : c;
}

// Calorie al minuto dal battito (formula di Keytel); 0 se nel profilo mancano sesso, peso o data di nascita
function stimaKcalMinuto(battito) {
  const u = utenteAttivo(), e = etaDi(u);
  if (!u.peso || e === null || !u.sesso) return 0;
  const k = u.sesso === 'M' ? -55.0969 + 0.6309 * battito + 0.1988 * u.peso + 0.2017 * e
                            : -20.4022 + 0.4472 * battito - 0.1263 * u.peso + 0.074 * e;
  return k / 4.184;
}

// ---------- Foto o iniziale ----------
function figura(u, classe) {
  if (u.foto) { const i = document.createElement('img'); i.src = u.foto; i.alt = ''; i.className = classe; return i; }
  const s = document.createElement('span'); s.className = classe + ' iniziale';
  s.textContent = (u.nome || '?').charAt(0).toUpperCase(); return s;
}

// "zitto e pedala!" per gli uomini, "zitta e pedala!" per le donne
const fraseUtente = u => u.sesso === 'F' ? 'zitta e pedala!' : 'zitto e pedala!';

// ---------- Intestazione ----------
// Pagina "Chi fatica oggi?": icona dell'app e "Zitto e pedala". Altrove: foto dell'utente, sopra "Romeo…", sotto "zitto e pedala!".
function mostraIntestazione(pagina) {
  const box = $('logoBox'); box.innerHTML = '';
  if (pagina === 'utenti') {
    const i = document.createElement('img'); i.src = 'icon-192-v4.png'; i.alt = ''; i.className = 'logo'; box.appendChild(i);
    $('titolo').innerHTML = 'Zitto e pedala';
    document.querySelector('header').classList.remove('conUtente');
    return;
  }
  const u = utenteAttivo();
  box.appendChild(figura(u, 'logo tondo'));
  // "Romeo…" sopra, "zitto e pedala!" sotto; la versione va in fondo alla seconda riga, allineata alla sua base
  $('titolo').innerHTML = '<span class="riga1"></span><span class="riga2"><span class="frase"></span><span class="ver"></span></span>';
  $('titolo').querySelector('.frase').textContent = fraseUtente(u);
  $('titolo').querySelector('.riga1').textContent = u.nome + '…';
  $('titolo').querySelector('.ver').textContent = VERSIONE;
  $('btnProfilo').textContent = 'Profilo di ' + u.nome;
  document.querySelector('header').classList.add('conUtente');
}
// Toccando foto o nome si torna a "Chi fatica oggi?" (non durante l'allenamento)
['logoBox', 'titolo'].forEach(id => $(id).addEventListener('click', () => {
  if (sessione || !document.querySelector('header').classList.contains('conUtente')) return;
  vai('utenti');
}));

// ---------- Chi fatica oggi? ----------
function mostraUtenti() {
  const el = $('elencoUtenti'); el.innerHTML = '';
  for (const u of utenti) {
    const b = document.createElement('button'); b.className = 'utente';
    b.appendChild(figura(u, 'foto'));
    const n = document.createElement('span'); n.className = 'nome'; n.textContent = u.nome; b.appendChild(n);
    b.addEventListener('click', () => {
      caricaUtente(u.id);
      const telefono = () => parlaConPausa(u.nome, fraseUtente(u).replace('!', ''), 500);   // "Romeo" … 0,5 s … "zitto e pedala"
      if (!salutaSergente(u, telefono)) telefono();                                         // prima scelta: il sergente registrato
      vai('home');
    });
    el.appendChild(b);
  }
  // "Nuovo utente": tasto piccolo tratteggiato sotto i riquadri (si userà di rado)
  const nuovo = $('nuovoUtente'); nuovo.innerHTML = '';
  const b = document.createElement('button'); b.className = 'nuovoPiccolo';
  b.innerHTML = '<span class="piu">+</span> Nuovo utente';
  b.addEventListener('click', () => {
    const u = nuovoUtente('u' + Date.now(), 'Nuovo utente');
    utenti.push(u); salvaUtenti();
    apriProfilo(u.id, 'utenti');
  });
  nuovo.appendChild(b);
}

// ---------- Profilo ----------
let profiloId = null, profiloDa = 'utenti';
const utenteProfilo = () => utenti.find(u => u.id === profiloId);
function apriProfilo(id, da) { profiloId = id; profiloDa = da; vai('profiloUtente'); }
$('btnProfilo').addEventListener('click', () => apriProfilo(utenteId, 'impostazioni'));
$('btnIndietroProfilo').addEventListener('click', () => vai(profiloDa));

function mostraProfilo() {
  const u = utenteProfilo(); if (!u) { vai('utenti'); return; }
  $('prTitolo').textContent = 'Profilo di ' + u.nome;
  $('prNome').value = u.nome;
  $('prNascita').value = u.nascita || '';
  $('prAltezza').value = u.altezza || ''; $('prPeso').value = u.peso || '';
  $('prObiettivo').value = u.pesoObiettivo || '';
  $('prRiposo').value = u.fcRiposo || ''; $('prMax').value = u.fcMax || '';
  mostraFotoProfilo(); mostraSesso(); mostraCalcoli();
}
function mostraFotoProfilo() {
  const u = utenteProfilo(), box = $('prFoto'); box.innerHTML = '';
  box.appendChild(figura(u, 'foto'));
  $('btnTogliFoto').hidden = !u.foto;
}
function mostraSesso() {
  const u = utenteProfilo();
  document.querySelectorAll('#prSesso .tasto').forEach(b => b.classList.toggle('scelto', b.dataset.sesso === u.sesso));
}
function mostraCalcoli() {
  const u = utenteProfilo(), e = etaDi(u), calc = fcMaxCalcolato(u);
  $('prEta').textContent = e === null ? '– –' : e + ' anni';
  $('prMax').placeholder = calc ? String(calc) : '';
  $('prMaxInfo').textContent = calc ? 'Calcolato dall\'età: ' + calc + (u.fcMax ? ' (in uso quello scritto: ' + u.fcMax + ')' : '') : 'Serve la data di nascita o il valore scritto';
  const z = zoneDi(u), ids = ['prZ2', 'prZ3', 'prZ4', 'prZ5'];
  ids.forEach((id, i) => { $(id).value = z ? z[i + 1] : ''; });
  // massimo di ogni zona: il minimo della zona dopo meno 1; per Z5 il battito massimo
  for (let i = 0; i < 5; i++) $('prZ' + (i + 1) + 'fino').textContent = z ? (i < 4 ? z[i + 1] - 1 : fcMaxDi(u)) : '– –';
  $('prZoneInfo').textContent = !z ? 'Serve il battito massimo (o la data di nascita)' :
    u.zone ? 'Minimi scritti a mano' : u.fcRiposo ? 'Calcolate con il battito a riposo' : 'Calcolate dal battito massimo';
  $('btnRicalcolaZone').hidden = !u.zone;
}
const numero = (v, min, max) => { const n = parseFloat(String(v).replace(',', '.')); return n >= min && n <= max ? n : null; };
function salvaProfilo() {
  const u = utenteProfilo(); if (!u) return;
  u.nome = $('prNome').value.trim() || u.nome;
  u.nascita = $('prNascita').value || '';
  u.altezza = numero($('prAltezza').value, 80, 250);
  u.peso = numero($('prPeso').value, 20, 300);
  u.pesoObiettivo = numero($('prObiettivo').value, 20, 300);
  u.fcRiposo = numero($('prRiposo').value, 30, 120);
  u.fcMax = numero($('prMax').value, 100, 230);
  $('prTitolo').textContent = 'Profilo di ' + u.nome;
  salvaUtenti(); mostraCalcoli();
}
['prNome', 'prNascita', 'prAltezza', 'prPeso', 'prObiettivo', 'prRiposo', 'prMax'].forEach(id => $(id).addEventListener('change', salvaProfilo));
// Zone scritte a mano: inizi di Z2…Z5, devono crescere
['prZ2', 'prZ3', 'prZ4', 'prZ5'].forEach(id => $(id).addEventListener('change', () => {
  const u = utenteProfilo();
  const z = ['prZ2', 'prZ3', 'prZ4', 'prZ5'].map(i => numero($(i).value, 40, 230));
  if (z.every((v, i) => v !== null && (i === 0 || v > z[i - 1]))) { u.zone = z; salvaUtenti(); }
  else parla('Zone non valide: ogni zona deve iniziare più in alto della precedente');
  mostraCalcoli();
}));
$('btnRicalcolaZone').addEventListener('click', () => { utenteProfilo().zone = null; salvaUtenti(); mostraCalcoli(); parla('Zone ricalcolate'); });
document.querySelectorAll('#prSesso .tasto').forEach(b => b.addEventListener('click', () => {
  utenteProfilo().sesso = b.dataset.sesso; salvaUtenti(); mostraSesso(); parla(b.textContent);
  mostraIntestazione('profiloUtente');            // se è l'utente attivo, "zitto" / "zitta" cambia subito
}));

// Foto: quadrata, ritagliata al centro, 192 × 192 in JPEG (pochi kB)
$('fileFoto').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const img = await createImageBitmap(f);
    const lato = Math.min(img.width, img.height), c = document.createElement('canvas');
    c.width = c.height = 192;
    c.getContext('2d').drawImage(img, (img.width - lato) / 2, (img.height - lato) / 2, lato, lato, 0, 0, 192, 192);
    utenteProfilo().foto = c.toDataURL('image/jpeg', 0.82);
    salvaUtenti(); mostraFotoProfilo(); parla('Foto caricata');
  } catch (err) { Registro.scrivi('Foto: ' + err.message); parla('Foto non caricata'); }
});
$('btnTogliFoto').addEventListener('click', () => { utenteProfilo().foto = null; salvaUtenti(); mostraFotoProfilo(); });

// Elimina utente (doppio tocco): via anche storico, piano e impostazioni; deve restarne almeno uno
doppioTocco($('btnEliminaUtente'), 'Premi ancora per eliminare', () => {
  if (utenti.length <= 1) { parla('Deve restare almeno un utente'); return; }
  const u = utenteProfilo(); if (!u) return;
  utenti = utenti.filter(x => x.id !== u.id); salvaUtenti();
  for (const k of CHIAVI_UTENTE.concat('impostazioni')) localStorage.removeItem('pedala.u.' + u.id + '.' + k);
  Registro.scrivi('Utente eliminato: ' + u.nome);
  parla(u.nome + ' eliminato');
  if (u.id === utenteId) caricaUtente(utenti[0].id);
  vai('utenti');
}, () => parla('Premi ancora per eliminare l\'utente e tutti i suoi allenamenti'));

// ---------- Avvio: si parte sempre da "Chi fatica oggi?" ----------
vai('utenti');
