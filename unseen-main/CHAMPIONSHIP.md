# Campionati UNSEEN

La modalità principale è un campionato indipendente per fotografia e musica. Gli amministratori `deboshoot@gmail.com` e `irushadissanayake2@gmail.com` scelgono 16 opere approvate di partecipanti diversi, assegnano le posizioni da 1 a 16 e scelgono l'inizio. Il nome è facoltativo. Non viene avviato nessun campionato di prova in produzione.

## Calendario e regole

- Duelli 1–8: ottavi; 9–12: quarti; 13–14: semifinali; 15: finale.
- Ogni duello occupa esattamente 48 ore; si gioca una sfida alla volta per categoria.
- Fine del campionato = inizio + 720 ore. Le durate restano esatte anche al cambio dell'ora. La programmazione nella dashboard usa sempre Europa/Roma, anche da un dispositivo all'estero; gli orari inesistenti al cambio dell'ora vengono rifiutati.
- Un voto per account autenticato per duello. Nessuna votazione fuori finestra, nessuna scrittura diretta dei punteggi dal browser.
- Le pagine pubbliche mostrano le percentuali del singolo duello dopo il proprio voto e a tutti dopo la risoluzione; non mostrano i conteggi esatti. Gli admin vedono conteggi e registro nella dashboard. Anche un admin che apre la pagina pubblica segue le stesse condizioni di visibilità delle percentuali. L'API restituisce i conteggi soltanto agli admin o per duelli risolti; la lettura diretta e i filtri REST sui contatori sono vietati.
- Più voti = qualificazione; in parità, anche senza voti, passa il numero iniziale più basso. Il risultato registra `tie_break=seed` e il tabellone lo segnala.
- Il calendario viene generato integralmente all'avvio. Tutti i passaggi sono automatici; non occorre scegliere le opere dei turni successivi.
- Nella griglia pubblica e nelle miniature del tabellone, le anteprime restano sfocate con un piccolo lucchetto fino all'inizio del primo duello dell'opera. Si rivelano automaticamente al proprio turno e rimangono visibili nei turni successivi e nello storico. La dashboard admin conserva le anteprime complete.

## Database e automatismo

`championships` conserva categoria, calendario e stato. `championship_entries` conserva posizione, collegamento all'opera originale e una copia dei dati pubblici per il tabellone. `championship_matches` conserva le 15 sfide e i punteggi; `championship_votes` conserva il voto unico del singolo account. I file restano su R2 e sono richiamati dai rispettivi URL; nessuna copia nello Storage Supabase.

`create_championship` è riservata all'admin: verifica 16 opere approvate distinte e identità dei partecipanti. Si possono programmare più campionati futuri per categoria, anche durante la gara corrente. Due vincoli di esclusione sugli intervalli impediscono sovrapposizioni nella stessa categoria, anche per richieste concorrenti o aggiornamenti diretti. Un campionato può iniziare esattamente alla fine del precedente; fotografia e musica restano indipendenti. La durata resta di 720 ore: nei mesi più corti occorre scegliere l'inizio successivo in base alla fine effettiva, indicata in admin.

`get_championship` senza ID mostra la gara nella finestra corrente, poi la più vicina tra le future e infine la più recente dello storico. Un ID esplicito apre il tabellone selezionato. La stessa priorità è usata dalla copia pubblica di emergenza. Il riepilogo admin conta come attivi solo i campionati nella finestra corrente, separandoli da quelli programmati.

`cast_championship_vote` blocca prima il campionato e poi il duello e ricontrolla l'orologio del server dopo i blocchi. Inserimento voto e incremento contatore avvengono nella stessa transazione. Le identità dei votanti sono accessibili solo al proprietario e all'admin; il tabellone pubblico restituisce i conteggi soltanto dei duelli risolti e i propri voti.

Il job Supabase `advance-championships` controlla le scadenze ogni minuto; `get_championship` recupera inoltre eventuali passaggi scaduti quando viene caricata una pagina. Non dipende da Vercel, da un browser aperto o da un cron a pagamento. La chiusura dei voti è al timestamp esatto; l'elaborazione periodica del risultato può arrivare nel minuto successivo. I passaggi saltati vengono recuperati in ordine, senza spostare la fine del campionato.

Le pagine aggiornano i dati ogni 60 secondi in primo piano, al ritorno alla scheda e alla scadenza del duello. L'orologio visualizzato è sincronizzato con il server. Il tabellone è scorrevole sui telefoni, mostra le frecce tra turni e oscura con una X le opere eliminate.

`cancel_championship` ferma la gara mantenendo storico e voti e libera il suo intervallo per un'eventuale sostituzione. Le altre gare programmate mantengono le proprie date. Per rifiutare o eliminare un'opera in un campionato aperto occorre prima annullare quel campionato. Le modifiche ai metadati originali non cambiano le posizioni o il risultato già pubblicati.

`championship_gallery` pubblica automaticamente un solo vincitore per campionato, fotografico o musicale, alla risoluzione della finale. Un trigger verifica la finale e usa il mese di **inizio** in Europa/Roma, anche quando la finale termina nel mese successivo. Ripetere lo scheduler non duplica la pubblicazione. I vincitori esposti non possono essere eliminati o rifiutati, così la galleria mantiene disponibili i file su R2. Le raccolte precedenti in `gallery_months` sono conservate nella galleria pubblica.

## Dashboard

- **Campionati**: 16 blocchi cliccabili negli ottavi, selezione tra opere approvate con ricerca e pagine da 40, sostituzione/rimozione/spostamento delle posizioni. Le bozze di entrambe le categorie restano nella scheda del browser, separate per account admin. Dopo la programmazione: tabellone, registro voti (pagine da 100) e calendario completo. La fine e il mese della galleria sono mostrati prima dell'avvio.
- **Programma prossimo mese**: disponibile anche con un campionato in corso. Propone il primo mese futuro libero; il campo mese imposta il primo giorno alle 00:00 di Roma, modificabile. Le sovrapposizioni vengono segnalate prima del salvataggio e ricontrollate dal database. Il selettore **Campionati e programmazione** apre gare correnti, future e storiche. Dopo il salvataggio si apre il nuovo tabellone; per cambiare una programmazione già confermata, annullarla e ricrearla. Le bozze incomplete restano locali alla scheda, mentre i campionati confermati sono conservati sul server.
- **Contenuti**: fotografie/brani, da revisionare/approvati/rifiutati, ricerca e pagine da 20. Anteprime dei file R2 privati, approvazione/rifiuto e azioni di eliminazione secondarie.
- **Galleria**: vincitori pubblicati automaticamente, senza assegnazioni manuali dei premi. La galleria musicale pubblica riutilizza il giradischi e il player della demo, alimentati esclusivamente dai vincitori reali di `championship_gallery`: copertina, estratto audio, artista, link e mese effettivo del campionato. Il messaggio di attesa resta visibile finché non viene pubblicato il primo vincitore; i brani dimostrativi restano nella demo privata. L’elenco si aggiorna periodicamente mentre la pagina è aperta, rispettando cache e disponibilità del servizio. I link `/gallery?tipo=musica&vinile=ID` aprono il disco selezionato. La scelta Fotografia/Musica mantiene la stessa intestazione e lo stesso ordine in entrambe le sezioni.
- **Community**: utenti e votanti, con ricerca per email anche parziale, senza distinzione tra maiuscole e minuscole, e pagine da 100. La ricerca comprende tutto l'elenco e aggiorna il totale dei risultati; resta attiva passando da Utenti a Votanti e si azzera con Cancella ricerca. Il riepilogo usa conteggi dal server senza scaricare tutti gli utenti o tutte le opere.
- **Accettazioni**: registro riservato agli admin, con ricerca per email, opera, ID o versione e pagine da 50. Mostra l'accettazione con secondi e fuso Europa/Roma, il timestamp UTC originale, la lingua, le versioni di Termini, Privacy e Regolamento e la distinzione tra invio avviato e opera ricevuta. I dettagli includono le dichiarazioni confermate, i documenti archiviati, le impronte SHA-256 e una ricevuta JSON scaricabile. Non vengono ricostruite accettazioni storiche mancanti.

I controlli e i dati admin sono caricati solo dopo la verifica del ruolo sul server. L'uscita dall'account svuota la cache admin. I vecchi pannelli di arena e arena finale non fanno parte della nuova dashboard.

`get_admin_community` include i voti nuovi e quelli delle precedenti modalità, con pagine da 100 account/votanti. Il registro del singolo duello è disponibile nella scheda Campionati.

## Migrazione, verifica e pubblicazione

Il registro delle accettazioni usa soltanto nuove tabelle e nuove funzioni: `submission_consents` (se assente), `legal_document_versions`, `submission_consent_releases` e `submission_consent_events`. Nessun record preesistente viene aggiornato o copiato come nuova accettazione. I wrapper delle operazioni R2 registrano accettazione e completamento nella stessa transazione delle rispettive operazioni. I tentativi ripetuti non riscrivono le prime ricevute. Le righe di eventi, rilasci e documenti non sono aggiornabili o eliminabili dai ruoli dell'applicazione; la cancellazione account mantiene le ricevute e anonimizza il collegamento già previsto nella tabella delle accettazioni.

Le versioni sono definite in `src/lib/submission-terms.ts`. Il testo dei Termini/Privacy pubblicato proviene da `src/content/terms-document.ts`; il Regolamento archiviato proviene dalle cinque traduzioni correnti. Per cambiare un documento o una dichiarazione occorre pubblicare una nuova versione: lo script rifiuta contenuti diversi sotto la stessa versione. La presa visione della Privacy è distinta dall'accettazione di Termini e Regolamento. Il registro documenta le dichiarazioni ricevute e non costituisce da solo una garanzia di conformità legale.

`npm run build` controlla automaticamente `src/content/legal-versions.json` e blocca una pubblicazione se testo e versioni non corrispondono alle copie archiviate. Dopo un aggiornamento legittimo dei documenti, incrementare le versioni e usare `node scripts/setup-submission-consent-register.mjs --archive-documents` prima della build e della pubblicazione della funzione.

```powershell
node scripts/setup-submission-consent-register.mjs --rehearse
node scripts/setup-submission-consent-register.mjs --apply
node scripts/setup-submission-consent-register.mjs --deploy-function
node scripts/setup-submission-consent-register.mjs --verify
```

La prova SQL viene annullata integralmente. L'applicazione confronta conteggi e impronte di tutte le tabelle pubbliche preesistenti nella stessa transazione e annulla l'intervento se cambiano. Le copie dei documenti vengono inserite senza sovrascrivere versioni esistenti. I caricamenti avviati con il precedente modulo possono terminare senza ricevere accettazioni inventate; per un nuovo invio occorre confermare i documenti correnti.

```powershell
node scripts/setup-championship-planning.mjs --rehearse
node scripts/setup-championship-planning.mjs --apply
node scripts/setup-championship-planning.mjs --verify
```

La migrazione di programmazione richiede lo schema campionati, la control room e la versione corrente dei risultati di voto. I test sono eseguiti esclusivamente in una transazione annullata, includendo più gare in coda, adiacenza e sovrapposizioni, selezione pubblica, avvio, recupero dei turni, pubblicazione del vincitore e permessi. Non creano campionati reali.

Per l'installazione iniziale della control room:

```powershell
node scripts/setup-control-room.mjs --rehearse
node scripts/setup-control-room.mjs --apply
node scripts/setup-control-room.mjs --verify
npm.cmd run test
npx.cmd tsc --noEmit -p tsconfig.app.json
npm.cmd run build
```

Lo script applica soltanto SQL già verificato in una transazione annullata e registra la migrazione. I test coprono calendario, tabellone, parità, voti unici, finestre temporali, ruoli, recupero dei turni, annullamento e categorie indipendenti. I duelli quotidiani, le precedenti finali e i relativi voti non vengono eliminati; il vecchio scheduler e gli endpoint di voto precedenti sono disattivati. I vecchi link con `duelId` rimandano all'archivio, con voto disabilitato.

Pubblicazione: push su `main` → Vercel. URL pubblico: https://unseen-virid.vercel.app/campionato. Dashboard: https://unseen-virid.vercel.app/admin → Campionati.
