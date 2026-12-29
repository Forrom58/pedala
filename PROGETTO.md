# Zitto e pedala (Pedala) – riassunto del progetto

PWA per comandare l'ellittica **Toorx ERX-3500** con Web Bluetooth (Chrome su Android). Versione **v0.23.1** (29/12/2026).

## Dove sta
- Cartella sul PC: `C:\Appoggio-Claude\PEDALA`
- GitHub (da creare): repository `pedala` di Forrom58 → `https://forrom58.github.io/pedala/`
- Funziona solo in HTTPS (GitHub Pages va bene) e in Chrome su Android. Su iPhone Web Bluetooth non c'è.

## File
| File | Cosa contiene |
|---|---|
| app.js | schermate, allenamento, voce, percorsi, storico, impostazioni |
| icon-192-v4.png, icon-512-v4.png, icon-maskable-512-v6.png | icona (maskable all'**80%**: il Realme taglia i bordi, al 90% scritte ed ellittica toccavano il taglio; 78% sembrava piccola) |
| index.html | pagina con tutte le schermate |
| manifest.json | dati della PWA; descrizione: "Finte salite e fatica vera: l'app che comanda la mia ellittica." (la stessa da usare su GitHub) |
| progressi.js | Progressi: grafici di miglioramento (3 per pagina), riassunto a voce, misura del recupero del battito |
| utenti.js | utenti: Chi fatica oggi?, profilo, intestazione con foto e nome, zone del battito, calorie dal battito |
| piano.js | piano di allenamento (sedute), pagina Piano, fine seduta, Esporta per Excel |
| motori.js | collegamenti: FTMS, iConsole (diagnostica), Simulatore, Cardio |
| pedala_disegno.svg | disegno dell'ellittica usato nell'icona (sorgente) |
| PROGETTO.md | questo riassunto |
| style.css | colori e impaginazione (tutto scuro) |
| voci/ | voce del sergente: saluti (daniel, noemi, romeo, rosita), frasi di metà allenamento (meta-*) e di fine (fine-*), tutti .mp3 |
| sw.js | prima la rete, copia salvata senza rete; **cambiare `CACHE` a ogni versione** |

## Aspetto
- Impostazioni compatte (entrano senza scorrere): riquadro con Motore, Simulatore veloce, Voce km e giri, Prova voce; titolo **Livelli** con Livello massimo (di sicurezza), Livello pianura, Livelli per 1% di pendenza; poi Registro (diagnostica) e Indietro, grandi uno sotto l'altro.
- Grafico dei percorsi: scala verticale da 0 a livello massimo (lo 0 non è scritto), così la barra del livello 1 è visibile; scritte 1, pianura, massimo.
- Scelta del motore senza finestra del sistema: la casella stessa (Simulatore / iConsole / FTMS) si allunga a tre righe al tocco, la scelta resta in alto evidenziata; caselle dei numeri strette (2 cifre).
- Niente rosso: tutto ciò che indica "non collegato" o "attenzione" (tasti di collegamento, seconda pressione di Fine/Elimina, avviso di ellittica scollegata durante l'allenamento) è arancio scuro #B4490C.
- Numero di versione piccolo in alto a destra, allineato in basso (sulla linea di base) al titolo "Pedala".
- Tutto scuro; numeri in **arancio vivo #FF6A13**, tasti verde petrolio **#2B6A63** (come lo sfondo dell'icona).
- I numeri si rimpiccioliscono sugli schermi stretti; distanza e tempo hanno sempre la stessa grandezza (più piccoli quando il tempo supera l'ora).
- La schermata allenamento occupa esattamente lo schermo e **non scorre**: riquadri dei dati compatti in alto, tasti (livelli, + e −, Pausa e Fine) in fondo, lo spazio libero resta in mezzo. Provato e scartato: riquadri allungati (vengono enormi e vuoti).

## Aggiornamenti
- sw.js come le altre app (Auto, Memo): **prima la rete** con `no-cache`, copia salvata solo senza rete. Così l'aggiornamento arriva alla prima apertura.
- Errore delle versioni 0.3.0–0.5.0 e 0.6.0–0.6.1: sw.js caricato **vuoto** (mio errore di script); l'app funzionava solo con la rete. Corretto nella 0.7.0: controllare sempre che sw.js non sia vuoto.
- Errore delle versioni fino a 0.5.0: sw.js usava prima la copia salvata e GitHub fa tenere i file 10 minuti al telefono → aggiornamenti in ritardo di 10–15 minuti.

## Motori
- **FTMS** (standard Bluetooth 0x1826): legge Cross Trainer Data (0x2ACE) o Indoor Bike Data (0x2AD2); cambia livello col punto di controllo (0x2AD9, comando 0x04). Legge l'intervallo livelli (0x2AD6): se il massimo è ≥100, la macchina usa i decimi. Prova il parametro a 2 byte, se rifiutato passa a 1 byte. Riprova 5 volte se il collegamento cade.
- **iConsole**: per ora **solo diagnostica**. Si collega, elenca servizi e caratteristiche e scrive nel Registro tutti i dati ricevuti. I comandi si aggiungono dopo la prova sulla macchina (serve il log Bluetooth di iConsole+).
- **Simulatore**: velocità circa 13 km/h, cala salendo di livello. Opzione "veloce ×10" per sentire subito la voce dei km.
- **Cardio**: qualsiasi fascia o braccialetto con servizio Heart Rate standard (provato: braccialetto iFit). **Se collegato conta solo il suo battito** (quello della macchina o del simulatore è ignorato). **Trattino "–"** (v0.14.6) quando il braccialetto manda 0, segnala "nessun contatto con la pelle" (flag Heart Rate bit 2 = contatto noto, bit 1 = contatto) o non manda niente per 5 s; il numero torna da solo. I momenti col trattino non contano in media e massimo. Nel Registro: "Cardio: battito valido / non valido: motivo, flag 0x.." a ogni cambio, e "nessun dato da 5 secondi". **Ricollegamento automatico** (v0.14.7): se il braccialetto si scollega da solo (l'iFit si scollega quando lo si toglie dal braccio), l'app riprova ogni 3 s con lo stesso braccialetto, senza finestra di scelta; intanto battito "–" e tasto grigio "Collegamento…"; quando torna, voce "Cardio collegato" e tasto verde. Durante l'allenamento il **riquadro Battito diventa arancio scuro** (#B4490C, scritte chiare) finché il braccialetto non torna (v0.14.8): non serve premere niente. Premere il tasto grigio nella pagina iniziale ferma i tentativi (tasto arancio). Registro: "scollegato (ultimo dato N s prima)", "provo a ricollegarlo", "non ancora raggiungibile (…)", "ricollegato dopo N tentativi". Scollegato dall'utente: battito della macchina, se c'è.

## Pagina iniziale
- Tasti: Allenamento libero, Percorsi, Programmi, Pista; poi, staccati di 28 px, Storico e Impostazioni (pagina compattata in v0.14.0 per entrare senza scorrere: margini dei tasti 6 px).
- Riquadro con **Motore** e due tasti di collegamento (niente righe di stato):
  **verde** "Ellittica collegata" / "Cardio collegato" (premuto: scollega), **arancio scuro** (#B4490C, scritta chiara) "Collega ellittica" / "Collega cardio" (premuto: prova a collegare; prima era rosso), **grigio** "Collegamento…" mentre si collega.

## Riepilogo a fine allenamento
- Compare quando l'allenamento finisce: Fine premuto due volte, percorso completato o programma finito (anche il programma ora si chiude da solo).
- Tipo (percorso / programma / allenamento libero) con data e ora; in grande distanza e tempo; poi media e max km/h, calorie, battito medio e max, min/km, livello medio e max, RPM e watt medi ("–" se mancano). Tasto "Pagina iniziale".
- Medie calcolate un campione al secondo, solo fuori pausa; RPM e watt solo mentre si pedala. Gli stessi dati vengono salvati nello storico (allenamenti oltre 50 m).

## Scheda del percorso
- Toccando il **nome** di un percorso (senza sottolineatura) si apre la sua scheda: grafico dell'altitudine con i km sotto (ultimo compreso), lunghezza, salita totale, discesa totale, pendenza max salita, pendenza max discesa, **livello più alto** previsto con le impostazioni attuali ("(limite)" se tocca il livello massimo di sicurezza); tasti Avvia e Indietro. Grafico alto 110 px e righe dei dati più strette, perché su un telefono con caratteri grandi la scheda non scorra.
- **Grafici a barre** dei percorsi (v0.12.0): barre da **100 m** alte quanto il livello di quel tratto, in verticale da 1 al livello massimo di sicurezza; sopra, la **linea bianca** della forma del percorso (altitudine, scala minima 150 m).
  - **Allenamento**: finestra di 3 km che scorre, **500 m dietro e 2,5 km davanti**; nei primi 500 m e negli ultimi 2,5 km la finestra si ferma e si sposta la linea della posizione (fino in fondo a destra); barre percorse arancio, barra in corso arancio chiaro, barre da fare verdi; linea verticale = posizione. Ti anticipa salite e discese.
  - **Scheda del percorso**: tutto il percorso, numeri 1 / pianura / massimo a sinistra, tratteggio sul livello di pianura.
  - Scartati: solo altitudine (non dice la fatica), solo livelli a scalini (non si riconosce il percorso).
- Grafici dei percorsi (scheda e allenamento) in **scala realistica**: l'altezza vale sempre almeno 150 m di dislivello (`DISLIVELLO_MIN_GRAFICO`), così una pianura resta piatta; prima ogni grafico si allargava a tutta altezza e 16 m sembravano montagne.
- Quote minima e massima tolte apposta: non servono per l'allenamento.

## Pista (v0.14.0)
- Tasto **Pista** nella pagina iniziale, sotto Programmi. Pagina con **Giri di pista** (giri da 400 m: casella "Numero giri" e tasto Avvia) e **Ripetute** (Numero ripetute, metri ripetuta, metri recupero, livello ripetuta, livello recupero, tasto Avvia; ultime scelte, giri compresi, salvate in `pedala.pista`; dopo l'ultima ripetuta niente recupero).
- Pagina Pista (v0.14.5): gruppi compatti (righe 2 px, tasti 4 px, riquadro 6 px sotto), titoli 26 px sopra e 4 sotto, Indietro staccato 16 px da Avvia; numeri nelle caselle allineati a destra (anche nelle Impostazioni), senza frecce su/giù.
- La pista **compare solo dopo il conto alla rovescia**, al posto del "Via!" (prima è nascosta), ed è disegnata subito alla misura giusta.
- Durante l'allenamento: pista di atletica vera (rettilinei 84,39 m, curva interna 36,5 m, 6 corsie disegnate larghe 2,2 m), orizzontale, che occupa lo spazio libero; puntino arancio in senso antiorario sulla corsia 1, arrivo in basso a destra. Niente tasti 5/10/15/20.
- Giri: sopra "Giro N di T", al centro il tempo del giro; arancio il giro già fatto. Livello libero con + e −. Voce a ogni giro "Giro N, [tempo]." (non all'ultimo), niente voce dei km; fine automatica "Pista completata. X chilometri in …".
- Ripetute: sopra "Ripetuta N di T" / "Recupero N di T−1", al centro i metri che mancano alla fine della fase. **Colore**: davanti al puntino la fase in corso e le seguenti (arancio ripetuta #FF6A13, petrolio recupero #5FA79E), mai più di un giro; lineetta bianca alla fine della fase in corso quando cade entro il giro (ripetute da 500/800 m: corsia tutta colorata finché ne mancano più di 400). È **l'unica barra bianca**: nelle ripetute la linea d'arrivo fissa non si disegna (v0.14.2), c'è solo nei giri. Le barre sono **perpendicolari alle corsie anche in curva** e spesse 2 px (v0.14.3). Livello automatico per fase; + e − correggono fino al cambio di fase. Voce: "Ripetute iniziate, N da M metri", "Ripetuta N in [tempo]. Recupero.", "Ripetuta N di T. Via!", alla fine "Ripetuta T in [tempo]. Ripetute completate. X chilometri in …".
- Storico e riepilogo: "Pista: N giri" o "Ripetute: N × M m".

## Programmi
- Tasto **Programmi** nella pagina iniziale, tra Percorsi e Storico. 9 programmi, ognuno con il disegno:
  Progressivo, Piramide, Scala a gradini, Intervalli, Colline, Altopiano, Valle, Brucia grassi, Casuale (diverso ogni volta).
- Ogni programma è una funzione (punto del programma da 0 a 1 → livello) tra **livello minimo** e **livello massimo** scelti; **durata** in minuti (5–180). Salite e discese sono **a gradini tutti uguali** di un livello (Piramide e Valle: 2·(max−min)+1 gradini, la punta dura come gli altri); anche riscaldamento e defaticamento. Scala a gradini: 4 gradini ripetuti 3 volte; Intervalli: 12 tratti; Colline e Brucia grassi: onde; Casuale: 12 tratti casuali. (Fino alla v0.8.2 i gradini erano disuguali per arrotondamenti: corretto.)
- **Riscaldamento 5 min** (sale dal minimo al primo livello) e **Defaticamento 5 min** (scende dall'ultimo livello al minimo): caselle separate, durata fissa, si aggiungono alla durata del programma. Solo nei programmi.
- L'app ricorda le ultime scelte di ogni programma. Il livello massimo di sicurezza vale sempre.
- In allenamento: "Mancano" mostra il tempo che resta (fasi comprese) e il grafico del programma con la posizione; niente livelli preimpostati; + e − fanno una correzione che resta fino al defaticamento. A fine programma l'allenamento si chiude da solo e compare il riepilogo.
- Voce nei programmi: "Programma X iniziato, N minuti", "Inizio riscaldamento / programma / defaticamento" (con ". Livello N" se il livello cambia insieme), **"Livello N" a ogni cambio di livello automatico** (riscaldamento e defaticamento compresi), "Programma completato. X chilometri." (senza tempo). **Niente voce dei km** nei programmi.
- Nello storico: "Programma: X".
- Scartato il Manuale (doppione dell'allenamento libero, con in più solo il limite di tempo).
- Scartato: cambio livello a voce (bisognava comunque toccare lo schermo per attivare il microfono).

## Voce dei tasti
| Quando | Dice |
|---|---|
| + / − | "Livello N"; al limite "Livello massimo N" / "Livello minimo N" |
| 5 / 10 / 15 / 20 | "Livello N" (oltre il massimo: "Livello massimo N") |
| Pausa / Riprendi | "In pausa" / "Allenamento ripreso" |
| Fine (1ª / 2ª pressione) | "Premi ancora per finire" / "Allenamento finito. 10 virgola 2 chilometri in 45 minuti e 32 secondi." |
| Fine percorso / programma | "Percorso completato. … chilometri in … minuti e … secondi." / "Programma completato. … chilometri." (nei programmi il tempo non si dice) |
| Allenamento libero / Avvia percorso | "Allenamento iniziato" / "Percorso iniziato, N chilometri" |
| Tasti di collegamento | "Ellittica collegata / non collegata / scollegata", "Cardio collegato / non collegato / scollegato", "Bluetooth non disponibile" |
| Collegamento perso da solo | "Ellittica scollegata" (e "Ellittica collegata" se si ricollega) |

Tolta (v0.8.2): la voce dei cambi di livello automatici su percorsi e programmi, e il suo interruttore.

Protezione della voce (v0.10.1): prima di ogni frase `speechSynthesis.resume()`; se la sintesi risulta occupata da più di 15 s viene sbloccata con `cancel()`; se una frase dà errore viene ripetuta con la voce standard del telefono; gli errori della voce vanno nel Registro.

Regole: le frasi dei tasti interrompono la precedente e partono dopo 0,25 s (premendo + tre volte dice solo l'ultimo livello). L'annuncio del km non viene mai interrotto: la frase arrivata nel frattempo viene detta dopo. Voce dei tasti sempre attiva; "Voce km e giri" vale solo per i km (libero e percorsi) e per i giri di pista.

## Funzioni
- Disposizione: in grande **distanza e tempo**; in medio **livello, km/h, battito**; in piccolo **min/km, calorie, RPM, watt** ("–" se la macchina non li manda).
- Distanza: quella della macchina se la manda, altrimenti calcolata dalla velocità.
- Voce (it-IT, velocità 1,15) a ogni km: "Chilometro N. Velocità X chilometri orari. Tempo M minuti e S secondi" (velocità e tempo del km appena finito).
- Livello con + e − e con 4 **livelli preimpostati 5, 10, 15, 20** (il livello in uso ha il bordo arancio; **non compaiono sui percorsi**), mai oltre il livello massimo di sicurezza (vale anche nell'allenamento libero). Schermo sempre acceso durante l'allenamento (Wake Lock).
- Percorsi .gpx in elenco preferiti (salvati nel telefono, ricampionati ogni 25 m e smussati su 125 m). Pendenza calcolata su ±50 m, limitata a ±15%.
  Sullo schermo del percorso: solo **km mancanti** (grandi, arancio) e il **profilo** (basso). Niente nome né pendenza: il livello basta (con 1 livello per 1%, ogni livello sopra la pianura ≈ 1% di salita).
  **Correzione con + e −** sui percorsi: dura finché il percorso non cambia livello da solo, poi torna a zero. **A fine percorso** l'allenamento si chiude da solo (voce "Percorso completato. X chilometri in M minuti e S secondi") e compare il riepilogo.
  Livello = pianura + pendenza × livelli per 1% + correzione (+/−), poi limitato al **livello massimo di sicurezza**. A fine percorso dice "Percorso completato" e il livello resta fermo.
- Storico (allenamenti oltre 50 m, con i tempi di ogni km): in alto i totali di sempre (allenamenti, km, tempo); sotto un tasto per ogni mese ("Dicembre 2026 · 85,3 km", solo km), dal più recente, solo i mesi con allenamenti più il mese in corso. Il tasto apre la pagina del mese: totali (allenamenti, km, tempo, media km/h, calorie) ed elenco degli allenamenti con Elimina. Divisione per anni: da fare più avanti.
- Impostazioni (valori iniziali): motore Simulatore, voce sì, massimo 20, pianura 8, 1 livello per 1%.
- **Allenamento libero, percorsi e programmi**: conto alla rovescia di 5 secondi prima di partire (numero grande in arancio); parte solo quando la pagina dell'allenamento è già sullo schermo; la voce dice "Si parte tra" (col 5 fermo), alla fine della frase partono 5, 4, 3, 2, 1 e Via, un secondo esatto l'uno dall'altro (timer proprio), con un **anello arancio** intorno al numero che si riempie in 1 secondo; il tempo parte dopo il Via, Pausa non funziona durante il conto. Al Via la scritta **"Via!"** parte piccola, diventa subito grande e sparisce (0,9 s). Nei percorsi e programmi la voce dice "Via. Percorso/Programma … iniziato …"; il programma e la distanza partono dal Via.
- Caselle delle impostazioni: fondo sempre scuro, segno di spunta chiaro quando sono attive.
- Avvio (libero o percorso) con l'ellittica non collegata: la collega da solo; se non riesce torna alla pagina iniziale.
- "Fine" ed "Elimina" vanno premuti due volte (entro 3 secondi); alla prima pressione il tasto diventa **arancio scuro** (#B4490C, prima era rosso).
- Registro (Impostazioni → Registro) con tasto Copia, per la diagnostica.

## Nome e icona
- Nome completo e titolo nell'app: **Zitto e pedala**; nome sotto l'icona (short_name): **Zitto e…** (la battuta la completa il disegno; nell'elenco app va sotto la Z); repository GitHub: **pedala** (indirizzo invariato).
- Icona **diversa dallo standard delle altre app** (scelta voluta): niente fascia. Fondo **#123A35**; sotto, su due righe, **ZITTO E** / **PEDALA** in arancio **#FF6A13**, Barlow Black **120 px** tutte e due (PEDALA largo 449 px su 512), linea di base di PEDALA a y 472, righe distanti 10 px.
- Ellittica **bianca** (pedala_disegno.svg, manubrio a destra) **solo sopra la parola ZITTO**: la base va dall'inizio della Z alla fine della O (x 52–367), staccata di **2 px** dalla cima delle lettere.
- File v4 (maskable v6 all'80%). Storia: v3 al 76% con disegno piccolo sembrava minuscola; v4 al 90% con disegno grande toccava i bordi tagliati dal Realme; 78% troppo piccola; scelto 80%.

## Da fare all'arrivo della macchina (10–15 gennaio)
1. Scansione con nRF Connect: se c'è "Fitness Machine" (0x1826) → motore FTMS.
2. Se no: motore iConsole, copiare il Registro e il log Bluetooth di iConsole+ ("HCI snoop log") per decifrare i comandi.
3. Tarare pianura e livelli per 1% sulla macchina vera.

- **Dati mancanti** (v0.14.8): sempre "– –" (due trattini) per battito, min/km, calorie, RPM, watt nella schermata dell'allenamento e nel riepilogo.
- **Simulatore senza battito** (v0.14.9): il battito non si inventa; senza braccialetto "– –" (resta quello dell'ellittica vera, se lo manda).
- **Prova iFit** (v0.14.9, controllo poi tolto in v0.15.0): tolto e appoggiato manda dopo pochi secondi "0, flag 0x4" (nessun contatto) → "– –"; tenuto in mano misura davvero (giusto così); spento e riacceso si ricollega da solo.
- **Batteria del braccialetto** (v0.15.0): servizio standard Battery 0x180F (optionalServices in requestDevice), letta al collegamento e aggiornata se notificata. Percentuale sul tasto verde "Cardio collegato 85%" (arancio sotto il 30%). Nessun avviso all'accensione. **A fine allenamento**, se sotto il 30% (BATTERIA_AVVISO): voce dopo la frase finale "Batteria del braccialetto al N per cento, ricaricalo prima del prossimo allenamento" e riquadro arancio nel riepilogo. Durante l'allenamento un solo avviso a voce al 10% (BATTERIA_CRITICA). Registro: "batteria N%" a ogni cambio, "batteria a fine allenamento N% (all'inizio M%)" per misurare il consumo; "batteria non disponibile" se il braccialetto non la fornisce.

## Copia di sicurezza (v0.15.1)
- Nello **Storico**, sezione "Copia di sicurezza": **Salva copia** crea `zitto-e-pedala-copia-AAAA-MM-GG.txt` (JSON: impostazioni, percorsi, storico, programmi, pista) e apre la condivisione di Android (Drive, WhatsApp, File…); se la condivisione non c'è, lo scarica. Estensione .txt perché Chrome non condivide i .json.
- **Carica copia** (accetta .txt e .json): aggiunge gli allenamenti che mancano (confronto per data) e i percorsi che mancano (nome + metri), non cancella niente; prende dal file livello massimo, pianura, livelli per 1% e voce; motore e simulatore restano quelli dell'apparecchio. Voce: "Copia caricata. Aggiunti N allenamenti e M percorsi."

## Percorsi pronti (v0.15.1)
- Cartella `percorsi/` nel sito: 10 file .gpx inventati (anello vicino a 42,10 N 12,45 E, quote morbide) + `elenco.json`. Generati con uno script: tratti (metri, pendenza %) raccordati su 120 m.
- Tasto **Aggiungi percorsi pronti** nella pagina Percorsi: scarica l'elenco e aggiunge quelli non presenti (per nome); serve la connessione.
- Elenco (km · salita · pendenza max · livello max con pianura 4): Lago tranquillo 4,0 · 8 m · 1% · 5; Colline dolci 6,0 · 57 m · 4% · 8; Salita del castello 5,0 · 107 m · 6% · 10; Su e giù 5,8 · 103 m · 7,7% · 12; Il passo 10,0 · 224 m · 7% · 11; Giro della valle 8,0 · 90 m · 4% · 8; Muro finale 4,7 · 77 m · 11% · 15; Discesa e risalita 6,0 · 110 m · 5% · 9; La scalinata 9,0 · 221 m · 9% · 13; Lungo tranquillo 10,0 · 72 m · 3% · 7.

## Scaletta per il giorno dell'arrivo della ERX-3500
1. Accendere l'ellittica, Bluetooth del telefono attivo; con **nRF Connect** fare la scansione e annotare nome e servizi annunciati (0x1826 = FTMS; servizi strani = probabile iConsole). Mandare a Claude gli screenshot.
2. Nell'app, Impostazioni → Motore **FTMS** → Collega ellittica. Se si collega: allenamento libero di 2-3 minuti, provare + e − e i tasti 5/10/15/20, poi mandare il Registro (diagnostica).
3. Se FTMS non va: Motore **iConsole (diagnostica)**, collegare, pedalare un minuto cambiando livello dalla console, mandare il Registro: da lì si scrivono i comandi.
4. Verificare il **livello massimo vero** della macchina (dal Registro: intervallo di resistenza 0x2AD6) e controllare che i livelli dell'app corrispondano a quelli della console.
5. **Taratura**: su "Lago tranquillo" scegliere il livello di pianura giusto (Impostazioni → Livello pianura); su "Salita del castello" valutare se 1 livello per 1% di pendenza è troppo o poco.
6. Controllare velocità, distanza, RPM, watt e calorie rispetto alla console; battito dalle maniglie, se la macchina lo manda.
7. Fare una **Salva copia** dello storico appena tutto funziona.

## Piano di allenamento (v0.16.0)
- File **piano.js**, caricato dopo app.js. `PIANO` = periodo "Ripresa 2027" (id `ripresa-2027`), 33 sedute in 12 settimane, dal documento "Piano ellittica – ripresa". Ogni seduta: settimana `s`, lettera `k`, tipo `t` (libero, programma, giri, ripetute, percorso), livelli, durata, zona del battito `fc` [min, max] (min null = "sotto max"), `nota`, `alt` (alternativa: le ripetute delle settimane 9 e 11, se il medico non dà il via → Colline 4-6, 35 min).
- Tasto del piano in cima alla pagina iniziale (v0.16.1): scrive la prossima seduta, "2ª seduta della 3ª settimana" (A/B/C → 1ª/2ª/3ª), alla fine "Piano completato"; aggiornato tornando alla pagina iniziale. A voce: "seconda seduta della terza settimana" (pagina Piano, fine seduta, Ripeti settimana). Pagina Piano: periodo, "Settimana N, seduta X", descrizione, battito, nota (tutto anche a voce all'apertura); caselle facoltative **Pressione massima / minima** (salvate con la seduta, valori fuori 60–260 / 30–160 ignorati); tasti **Avvia**, **Alternativa** (solo se c'è), **Ripeti settimana** (doppio tocco: si riparte dalla seduta A della settimana dell'ultima seduta fatta), Indietro.
- Avvio: *libero* = programma a livello costante con riscaldamento/defaticamento da 5 min che parte dal livello 2 (durata del piano = totale); *programma* = uno dei 9 programmi con risc./defat.; *giri* = Pista con livello di partenza (`pista.livello`, nuovo); *ripetute* = come la pagina Pista; *percorso* = percorso per nome (se manca: voce "aggiungilo con Aggiungi percorsi pronti").
- Stato in `pedala.piano` {id, indice}: la seduta conta come fatta quando l'allenamento viene salvato (oltre 50 m), anche se finito prima. Compreso nella Copia di sicurezza (al caricamento l'indice va solo avanti).
- Durante la seduta: secondi con il battito nella zona (`stat.inZona` su `stat.nFc`). Nello storico il record ha `piano` {periodo, sett, seduta, desc, fc, pressione, alternativa} e `zona` {inZona, conBattito}.
- Fine seduta: dopo la frase finale la voce dice "Battito medio N, in zona per M minuti. Prossima seduta: settimana N, seduta X." (o "Piano completato."). Riepilogo: riga con periodo, settimana e seduta, minuti in zona, pressione. Nel mese dello storico: "Sett. N X · …".
- Differenze dal documento (percorsi pronti disponibili): sett. 7 C = Pista 13 giri; 9 C = Colline dolci; 10 C = Discesa e risalita; 11 C = Pista 18 giri.
- Allenamenti fuori dal piano (pagina iniziale) si registrano come sempre, senza dati del piano.

## Esporta per Excel (v0.16.0)
- Storico → **Esporta per Excel**: file `zitto-e-pedala-registro-AAAA-MM-GG.csv` (punto e virgola, virgola dei decimali, BOM UTF-8), una riga per allenamento dal più vecchio: Data, Ora, Periodo, Settimana, Seduta, Tipo, Km, Tempo, Media km/h, Battito medio e max, Minuti in zona, Livello medio e max, Pressione max e min, Calorie, RPM, Watt. Condivisione di Android come la copia; se non c'è, download.

## Utenti (v0.17.0)
- Si apre sempre su **«Chi fatica oggi?»** (v0.17.6: titolo centrato, 28 px, arancio #FF6A13, staccato 34 px dall'intestazione, variante B): riquadri su due colonne con foto tonda (o iniziale su cerchio petrolio) e nome; sotto, centrato e piccolo, il tasto tratteggiato **+ Nuovo utente** (crea "Nuovo utente" e apre il profilo; prima era un riquadro grande come gli altri). Toccando un utente: voce con la frase intera, "Romeo" … "zitto e pedala" / "Rosita" … "zitta e pedala": due frasi separate con **0,5 s di pausa** (`parlaConPausa`, v0.17.6 a 0,6 s, v0.17.7 a 0,5 s; virgola e punto davano una pausa troppo corta). `turnoVoce` impedisce che la seconda parte parta dopo una frase più nuova, e pagina iniziale.
- Utenti iniziali: Romeo (piano Ripresa 2027), Rosita, Daniel, Noemi. Si aggiungono ed eliminano.
- **Intestazione** (v0.17.1): su «Chi fatica oggi?» icona dell'app e "Zitto e pedala" (versione come prima); altrove foto dell'utente (52 px, tonda) e su due righe **"Romeo…"** (20 px, grassetto) e **"zitto e pedala!"** (22 px, semigrassetto), tutte e due in bianco tenue #D6EAE6 (scelta C tra tre varianti); nome lungo tagliato con i puntini; numero di versione a destra sulla seconda riga, allineato alla sua base. Misure (v0.17.3, proposta 1): nome 22 px, frase 20 px, interlinea 1,05 (righe più vicine). Al femminile (v0.17.2): per le donne (sesso F nel profilo) **"zitta e pedala!"**; cambia subito se si cambia il sesso nel profilo dell'utente attivo. Toccando foto o nome si torna a «Chi fatica oggi?» (non durante l'allenamento).
- **Archivio**: per utente `pedala.u.<id>.storico / programmi / pista / piano / impostazioni` (voce, livello massimo, pianura, livelli per 1%); in comune `pedala.percorsi`, `pedala.utenti`, `pedala.utenteAttivo`, `pedala.dispositivo` (motore, simulatore veloce). `Archivio.leggi/scrivi` scelgono da soli la chiave dell'utente attivo; `caricaUtente(id)` ricarica imp, storico, scelte e piano senza toccare i collegamenti Bluetooth.
- **Migrazione** alla prima apertura della v0.17.0: i dati di prima vanno a Romeo; le vecchie chiavi `pedala.storico` ecc. restano come riserva (non più lette).
- **Profilo** (Impostazioni → "Profilo di …", o + Nuovo): foto (Scegli foto: ritaglio quadrato al centro, 192 px JPEG; Togli foto), nome, Uomo/Donna (tasto scelto con bordo arancio), data di nascita (età calcolata), altezza, peso, battito a riposo, battito massimo (vuoto = calcolato con Tanaka 208 − 0,7 × età). Salvataggio a ogni modifica.
- **Zone del battito** (v0.18.0: righe "Z2 facile [minimo] – massimo": minimo nella casella, massimo calcolato = minimo della zona dopo − 1, per Z5 il battito massimo; Z1 senza minimo): inizi di Z1…Z5 al 50/60/70/80/90%; con battito a riposo metodo di **Karvonen** (riposo + % × (max − riposo)), senza solo % del massimo. Inizi di Z2–Z5 correggibili a mano (devono crescere; `utente.zone`), tasto **Ricalcola zone** per tornare al calcolo. Le zone del piano di Romeo restano quelle scritte in piano.js.
- **Elimina utente** (doppio tocco): cancella anche storico, piano e impostazioni; deve restare almeno un utente.
- **Calorie dal battito** (formula di Keytel, con sesso, peso ed età del profilo) solo se l'ellittica non manda le calorie.
- **Tasto del piano** visibile solo per chi ha `utente.piano = 'ripresa-2027'` (Romeo).
- **Copia di sicurezza formato 2**: tutti gli utenti con foto, profilo e dati, più percorsi e apparecchio. Caricando: utenti riconosciuti per id e poi per nome; aggiunge allenamenti mancanti, utenti nuovi, dati del profilo mancanti; il piano va solo avanti. Una copia vecchia (un utente) va all'utente attivo.
- **Esporta per Excel**: dell'utente attivo, file `zitto-e-pedala-registro-<nome>-AAAA-MM-GG.csv`.
- Braccialetto cardio: si collega con "Collega cardio" (Chrome non permette di ricordare un braccialetto diverso per ogni utente); cambiando utente il collegamento resta.
- Corretto: `.tasto[hidden]` non si nascondeva (il `display: block` di .tasto vinceva sull'attributo hidden).

## Attesa prima di partire (v0.18.0)
- In **tutti** gli allenamenti (libero, piano, percorsi, programmi, pista e ripetute) l'allenamento non parte più da solo: si apre la schermata dell'allenamento **in attesa**, con i dati già visibili (livello, battito, ellittica e cardio) e al posto del conto alla rovescia l'anello arancio pieno con la scritta **Avvia** (sopra "Pronto"). Voce dopo 0,7 s: "Pronto, tocca il tasto Avvia." (v0.18.5: senza battito; prima "tocca Avvia" suonava "tocca via").
- Toccando l'anello (`#anelloConto`) parte il conto alla rovescia di sempre ("Si parte tra", 5…1, Via). Il tempo non scorre durante l'attesa (`sessione.conto > 0`, `sessione.inPausa`).
- Durante l'attesa Pausa e Fine sono nascosti (`#comandiCorsa`); c'è **Indietro** (`#btnIndietroAll`): ferma il motore, annulla senza salvare, voce "Allenamento annullato", torna alla pagina da cui si era partiti (`sessione.da`). + e − e i livelli preimpostati funzionano già in attesa.
- Corretto: `.comandi[hidden]` non si nascondeva (display: flex).
- **Avanti** (v0.18.1): nelle pagine che vengono prima dell'allenamento (piano, elenco e scheda dei percorsi, programma, giri di pista, ripetute) il tasto si chiama **Avanti** e porta alla schermata in attesa; l'unico **Avvia** è l'anello al centro (prima c'erano due "Avvia" di seguito). Allenamento libero: dalla pagina iniziale direttamente all'attesa.
- **Centrato in altezza** (v0.18.2): su «Chi fatica oggi?» il blocco titolo + riquadri + Nuovo utente sta al centro dello spazio sotto l'intestazione (`min-height: calc(100dvh - 80px)`, flex centrato), così si adatta anche al tablet; scelto al posto di "20 px più in basso".
- **Dati a zero prima di partire** (v0.18.3): durante l'attesa di Avvia e il conto alla rovescia (`sessione.conto > 0`) lo schermo mostra distanza 0,00, tempo 0:00, km/h 0,0, min/km – –, calorie 0, RPM 0, Watt 0; veri solo livello e battito. Al Via le calorie ripartono da zero (`kcalInizio` azzerato; la stima dal battito parte già dal Via). La distanza già partiva dal Via. Nota: 136,5 km/h nell'attesa veniva dal "simulatore veloce" (×10).
- «Chi fatica oggi?» (v0.18.3): solo la scritta 20 px più in alto (`position: relative; top: -20px`), il resto fermo.
- **Pressione tolta** (v0.18.4, richiesta dell'utente: non la scriverebbe mai, usa il battito a riposo del Garmin): niente caselle Pressione massima/minima nella pagina del piano, niente pressione nel record, nel riepilogo e nelle colonne di Esporta per Excel. Le righe del registro vecchie che l'avessero restano come sono.
- **Tasti in fondo** (v0.18.5): pagine `conFondo` (piano, scheda percorso, programma, pista): i tasti finali stanno in `.inFondo` con `margin-top: auto`, il corpo è alto quanto lo schermo (`body:has(.pagina.conFondo.attiva)`, `min-height: 100dvh`, box-sizing border-box), così vanno in basso senza far scorrere; se la pagina è già piena restano subito sotto il contenuto. Nella pista va in fondo solo Indietro (i due Avanti restano sotto i loro riquadri).
- **Pagina del programma compatta** (v0.18.6): righe del modulo più strette (padding 3 px), caselle da 70 px, riquadri e titolo con meno spazio, come la pista; sul telefono scorreva di poco.
- **Scheda del percorso compatta** (v0.18.7): titolo e riquadri con meno spazio, righe dei dati più strette (2 px); scorreva di pochi pixel.
- **Riquadro del percorso nascosto prima del Via** (v0.18.8): per percorsi, programmi e pista il riquadro "Mancano" + grafico resta nascosto durante l'attesa e il conto alla rovescia e compare al Via al posto dell'anello (prima, schiacciato dall'anello, il grafico finiva come una riga tra − e +).

## Progressi (v0.19.0)
- Storico → tasto **Progressi** (pagina `progressi`, file progressi.js caricato per ultimo). Grafici dell'utente attivo, **3 per pagina**, che si dividono lo spazio libero senza scorrere; in basso ◀ Indietro ▶ e "1 di 2"; cambiando pagina la voce dice i nomi dei grafici. Tablet orizzontale (≥ 900 px): i 3 grafici in fila.
- Pagina 1: **Efficienza** = metri per battito (metri ÷ (battito medio × minuti)), sedute ≥ 10 min con battito; **Prova di controllo** = tempo (minuti) delle prove: sedute del piano con `prova: true` (settimane 4 C e 12 B, pista 8 giri a livello 4) o qualsiasi "Pista: 8 giri" con livello medio 4; nel valore anche il battito medio; **Recupero in 1 minuto** = battiti scesi nel minuto dopo la fine. Pagina 2: **Km per settimana** (ultime 8 settimane da lunedì, barre; questa settimana in arancio; valore: km e sedute).
- Grafici in SVG disegnati con le misure vere del riquadro: linea arancio, ultimo punto evidenziato, valori minimo/massimo a sinistra, prima e ultima data sotto.
- **Recupero**: alla fine di ogni allenamento salvato, se il cardio è collegato, `misuraRecupero` prende il battito di quel momento e dopo 60 s quello nuovo (se il cardio ha mandato dati negli ultimi 5 s) e scrive `recupero: {fine, dopo, calo}` nel record dello storico di quell'utente (anche se nel frattempo si è cambiato utente).
- **Ascolta**: riassunto a voce. Efficienza: media delle ultime 3 sedute contro le ultime 3 di almeno 21 giorni prima ("rispetto a N settimane fa, a parità di battito vai il X per cento più veloce/lento"); prova: ultima contro la precedente (tempo e battito medio); recupero: ultimo contro la media dei 3 precedenti; km e sedute di questa settimana e km della settimana scorsa.
- Da aggiungere con l'ellittica vera: **deriva del battito** e **VO2max** (dai Watt, se affidabili), sulla pagina 2; vedi anche il confronto delle calorie.
- **Voce in attesa** (v0.19.1): "Pronto, tocca il tasto Avvia." aspetta che la voce finisca la frase in corso (es. "Ellittica collegata" quando la macchina si collega aprendo l'allenamento), controllando ogni 200 ms `speechSynthesis.speaking/pending`, `kmInCorso` e `ultimaParla` (frasi chieste da meno di 400 ms), al massimo 5 s; prima la interrompeva.
- **Efficienza senza prove** (v0.19.2): le prove di controllo (`eProva`) sono escluse dal grafico e dal confronto dell'efficienza; nella simulazione novembre–dicembre facevano due crolli finti nella linea.

## Peso dalla bilancia Garmin (v0.20.0)
- La Garmin Index S2 manda i dati solo a Garmin Connect (cloud): niente lettura diretta. Si esporta da **connect.garmin.com → Statistiche salute → Peso**, vista **1 anno**, tasto **Esporta** (file .csv; la vista "1 giorno" esporta solo il giorno).
- Formato del .csv: intestazione `Tempo,Peso,Variazione,BMI,Grasso corporeo,Massa muscolare scheletrica,Massa ossea,Acqua corporea`; poi per ogni giorno una riga con la data tra virgolette (`"Dic 23, 2026"`, mesi abbreviati in italiano) e sotto una riga per pesata (`9:39 AM,80.0 kg,'+1.6 kg,27,31.6 %,29.5 kg,3.3 kg,49.9 %`). `leggiCsvPeso` toglie unità e apostrofi, converte AM/PM, accetta anche i mesi in inglese.
- Storico → **Carica peso Garmin** (`#filePeso`): aggiunge all'utente attivo le pesate mancanti (chiave per utente `pesate`, in `CHIAVI_UTENTE`: va anche nella copia di sicurezza e si cancella con l'utente). Il **peso del profilo** diventa l'ultima pesata (serve alla stima delle calorie). Voce: "Pesate caricate: N nuove. Ultimo peso X chili."
- Profilo: nuova casella **Peso obiettivo (kg)** (`utente.pesoObiettivo`).
- Progressi pagina 2: **Km per settimana**, **Peso** (con linea tratteggiata all'obiettivo, compresa nella scala) e **Grasso corporeo %**.
- Ascolta: aggiunge "Peso 80 chili, 1 virgola 6 in più dell'8 novembre. All'obiettivo mancano 8 chili." (o "Obiettivo raggiunto").
- **Date dei grafici con l'anno** (v0.20.1): sotto i grafici le date sono scritte gg/mm/aa (es. 29/12/25 e 23/12/26), perché con un anno di pesate le due date sembravano dello stesso mese; la voce non cambia.

## Battito sorvegliato (v0.21.0)
- Solo nelle sedute del piano con una zona del battito (`fc` in piano.js, alternativa compresa). Fuori dal piano lo schermo resta com'era.
- **Schermo**: `disponiBattito` (app.js) sposta i riquadri a ogni partenza: **Battito grande** in alto a sinistra, accanto al Tempo; la **Distanza** scende tra i medi come **"Km"**. Sotto il numero, piccolo (`#vLimiti`): "max 110", oppure "100–115" se c'è anche il minimo.
- **Colori** (`coloraBattito`): negli ultimi 5 battiti fino al massimo compreso (es. 106–110) bordo arancio #FF6A13 da 3 px e scritta dei limiti in arancio (classe `vicino`); sopra il massimo riquadro arancio scuro #B4490C con scritte #F4E3D6 (classe `alto`).
- **Voce** (`sorvegliaBattito`, una volta al secondo): "Battito alto, 114, abbassa il livello", ripetuta ogni 30 s finché si resta sopra; "Battito a posto" dopo **5 secondi di fila** non sopra il massimo (senza, col battito che balla tra 110 e 111 parlerebbe di continuo). Aspetta la fine della frase in corso (al massimo 8 s) e, come i km, non viene interrotta dai tasti. Muta durante attesa, conto alla rovescia e pausa.
- Il livello **non cambia mai da solo**: lo abbassa chi pedala.
- **Riepilogo**: sotto la riga del piano, "Tempo sopra 110: m:ss" (`#rpSopra`); nello storico `zona.sopra` in secondi.

## Indietro ferma la voce (v0.21.1)
- Premendo un tasto **Indietro** (classe `.tasto.indietro`) la voce si ferma subito (`zitta` in app.js), comprese le frasi in attesa: prima la pagina del piano e "Ascolta" continuavano a parlare dopo l'uscita.
- Restano: "Allenamento annullato" (Indietro prima di partire, `#btnIndietroAll`), la frase di fine allenamento anche premendo "Pagina iniziale" dal riepilogo, le voci durante l'allenamento e, nel profilo, "Zone non valide…" detta uscendo.
- "Ripeti settimana": se si esce entro 2,5 s la seduta non viene più letta.

## Distanza simulata: camminata e corsa (deciso il 26/12/2026, DA FARE con l'ellittica in casa)
- **Non è ancora nel codice.** Idea approvata; i numeri sono di partenza e si affinano sulla macchina vera.
- Base: passo della ERX-3500 510 mm (scheda tecnica) → 1 giro completo = 2 passi = **1,02 m**; 1 km = circa 980 giri.
- La distanza la calcola l'app dai giri (RPM), ignorando i km della macchina, se la macchina manda i giri.
- Nella corsa il passo si allunga (fase in aria): i metri per giro dipendono dai **giri al minuto** (non dalla velocità, che si calcola dai giri) e crescono gradualmente, senza salti:
  - fino a 60 giri/min: 1,02 m (camminata);
  - da 60 a 80: crescita lineare, 1,02 + (giri − 60) × 0,051 (70 giri = 1,53 m, passaggio tra camminata e corsa);
  - da 80 in su: 2,04 m (corsa). Il doppio a 80 giri è una scelta plausibile, non una misura.
- Velocità = giri/min × metri per giro × 0,06: 50 → 3,1 km/h; 60 → 3,7; 65 → 5,0; 70 → 6,4; 75 → 8,0; 80 → 9,8.
- **Efficienza** (metri per battito, Progressi): usare i metri veri, a 1,02 fisso; altrimenti andare più svelto sembrerebbe un miglioramento solo per la formula.
- Prove da fare all'arrivo:
  1. contare 100 giri completi (sempre la gamba sinistra) = 102 m, e confrontare con i metri della console;
  2. controllare che gli RPM siano giri completi e non passi singoli (se no la distanza raddoppia);
  3. pedalare a passo di camminata e poi di corsa, leggere i giri veri e fissare le soglie su quelli.
- Da rivedere dopo la taratura: le sedute **a distanza** del piano (pista, ripetute, percorsi), che a velocità più basse durano molto di più (8 giri di pista a 60 giri/min = circa 52 minuti). Le sedute a tempo non cambiano.

## Andatura sullo schermo (deciso il 26/12/2026, DA FARE con l'ellittica in casa)
- **Non è ancora nel codice.** Va fatta insieme alla distanza simulata.
- Scelta la **variante B**: nel riquadro **km/h**, sotto il numero, un omino e la parola dell'andatura:
  - **cammino**: omino che cammina, sotto i 60 giri/min;
  - **svelto**: omino che cammina, da 60 a 70;
  - **corro**: omino che corre, sopra i 70, e il **riquadro diventa verde petrolio** (#24584F, bordo #3A7E76, scritte #D6EAE6; il numero resta arancio).
- Niente arancio pieno: resta solo per l'avviso del battito. Scartata la variante A (solo la parola).
- Soglie di partenza, da regolare sui giri veri. La scritta cambia solo dopo qualche secondo nella nuova andatura, per non ballare sul confine.
- **Niente voce** al cambio di andatura (scelta dell'utente).

## Voci riviste (v0.21.2, 28/12/2026)
- Ripetute: la voce non dice più il livello (partenza, recupero, ripetuta); il livello cambia da solo e si vede. Con + e − si sente ancora "Livello N".
- Impostazioni: l'interruttore "Voce a ogni km" ora si chiama **"Voce km e giri"** (valeva già anche per i giri di pista).
- Proposte e **scartate** per non fare confusione: avviso di salita e "Ultimo chilometro" nei percorsi, "Metà allenamento" nei programmi, "Ultimo giro", "Ultima ripetuta", "Tra 50 metri si riparte".

## Il sergente (v0.22.0, 29/12/2026)
- Toccando un nome in «Chi fatica oggi?» parla un **sergente di ferro** registrato ("ROMEO! Zitto… e pedala!") al posto della voce del telefono, che letta piatta non faceva ridere. Solo questa frase: tutte le altre voci restano quelle del telefono, chiare.
- File `voci/<id utente>.mp3` (romeo, rosita, daniel, noemi), mono 96 kbps, silenzi ai bordi tolti, volume portato a circa −14 LUFS. Caricati all'avvio (`preparaSergente`) e nella copia senza rete di sw.js.
- Codice in app.js: `SERGENTE` (id → nome e sesso della registrazione), `salutaSergente`, `fermaSergente`. Se nome o sesso nel profilo cambiano, per i nuovi utenti, o se il file manca o non parte: voce del telefono con `parlaConPausa`, come prima.
- Il saluto si ferma con Indietro (`zitta`) e quando parte un'altra frase; "Pronto, tocca il tasto Avvia" lo aspetta (`voceOccupata`).
- **Come sono stati fatti**: ElevenLabs (account dell'utente, piano gratuito), voce "George - War-torn Seargant", modello Eleven v4, testo `[shouting] ROSITA! Zitta... e PEDÀLA!`. Per rifarne uno: lingua **Italiano** (non automatica), accento su **PEDÀLA** (non PÈDALA) e, se la "e" suona "i", scriverla "é".
- Il piano gratuito è per uso personale e chiede la citazione: in fondo alle Impostazioni "Voce del sergente: ElevenLabs".

## Frasi del sergente (v0.23.0, 29/12/2026)
- **Una a metà allenamento** (`controllaMotto`): "Il divano può aspettare! Pedàla!", "Chi ti ha detto di smettere? Io no!", "Respira! È gratis!", "Niente lamenti! Ti sento anche da qui!". Parte in un punto a caso tra il 45 e il 55% (tempo nei programmi, distanza in pista e percorsi) e al più tardi entro il 70%; nel libero tra il 10° e il 15° minuto. Se non trova il momento, per quella volta tace.
- **Una alla fine** (`mottoFinale`), dopo la frase con chilometri, tempo e prossima seduta, solo se l'allenamento è salvato (oltre 50 m): "Ti aspetto alla prossima! Niente scuse!", "Missione compiuta! E adesso bevi!", "Non male… per oggi!", "Riposo, soldato! Te lo sei guadagnato!". Tace se intanto parte un'altra voce, si preme Indietro o si ricomincia.
- **Regole ferme**: tace in pausa e quando il battito è negli ultimi 5 prima del massimo o sopra (piano), o dalla zona 4 del profilo in su (fuori dal piano). L'avviso "Battito alto" interrompe subito il sergente. Nessuna frase invita a spingere di più.
- Scelta a caso, mai la stessa due volte di seguito: ultime dette in `pedala.u.<id>.motti`. File in `voci/` (`MOTTI` in app.js, `VOCI` in sw.js). Fatte come i saluti (ElevenLabs, voce George, Eleven v4, italiano, `[shouting]`).
- **Saluto di Romeo rifatto** (v0.23.1): prima diceva "Ròmeo" all'inglese. Testo giusto: `[shouting] ROMÈO! Zitto e PEDÀLA!`, con la lingua su Italiano, **senza puntini** (facevano una pausa troppo lunga tra "zitto" e "pedala") e con la "e" semplice, senza accento.
