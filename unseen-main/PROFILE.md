# Profilo e cancellazione account

La pagina `/profilo` è disponibile dal menu dell'icona utente su desktop e dal menu di navigazione su telefono. Mostra nome, email e data di iscrizione dell'account verificato con Auth. Chi non ha effettuato l'accesso torna a `/profilo` dopo il login Google.

**Elimina il mio profilo** apre un popup con **Annulla** e **Sì, elimina definitivamente**. Il popup descrive l'irreversibilità, i dati rimossi e quelli conservati. Non elimina l'account Google. Durante la richiesta i pulsanti sono disabilitati e il popup resta aperto; in caso di errore consente di riprovare senza dichiarare riuscita l'operazione.

## Cancellazione effettiva

La funzione Edge `delete-account` accetta esclusivamente POST con conferma `DELETE_MY_ACCOUNT`. Verifica il bearer token tramite `auth.getUser` e ricava da questo l'unico account eliminabile. Rifiuta parametri aggiuntivi, compresi identificativi di altri utenti. La chiave service role resta sul server; la cancellazione definitiva passa da `auth.admin.deleteUser(id, false)`.

Il trigger privato `unseen_cleanup_deleted_account` opera nella transazione di cancellazione Auth:

- elimina fotografie e brani non approvati; i trigger esistenti aggiungono i media alla coda R2, elaborata dal job di pulizia con retry;
- mantiene le opere approvate e i file esposti, senza il collegamento all'account eliminato;
- mantiene i voti e i conteggi dei campionati e delle modalità precedenti, impostando a NULL il collegamento al votante;
- elimina il profilo tramite la FK esistente e lascia ad Auth la gestione di identità e sessioni;
- svuota i metadati personali delle prenotazioni R2 e mantiene temporaneamente le informazioni tecniche dei file, senza account, per consentire la pulizia degli upload incompleti dopo la scadenza dei relativi link.

La pubblicazione e l'attribuzione delle opere approvate seguono l'archivio esistente: il pulsante non rappresenta una cancellazione di ogni contenuto pubblicato. Le informazioni su conservazione e richieste privacy sono nei Termini; il popup esplicita il comportamento senza modificare il documento legale.

Dopo la conferma del server, il frontend svuota la cache privata, rimuove le bozze locali dei campionati del solo account eliminato, chiude la sessione locale e torna alla home. Non è sufficiente eliminare una riga da `profiles`: viene cancellato anche l'utente Auth. Gli access token già emessi sono JWT; le funzioni privilegiate verificano l'esistenza dell'utente con Auth e le FK impediscono nuove scritture per l'account eliminato.

## Installazione e verifica

```powershell
node scripts/setup-account-deletion.mjs --rehearse
node scripts/setup-account-deletion.mjs --apply
node scripts/setup-account-deletion.mjs --verify
node scripts/verify-account-deletion.mjs
npm.cmd run test -- src/pages/Profile.test.tsx src/lib/account-deletion.test.ts src/lib/auth-redirect.test.ts
```

La migrazione richiede lo schema R2, i campionati e la funzione `create_championship` esistenti. Il fallback di identità per i brani di account eliminati usa l'artista normalizzato, come quello delle fotografie senza proprietario. La funzione Edge riutilizza `MEDIA_ALLOWED_ORIGINS`; in caso di cambio dominio, aggiornare questa variabile con gli strumenti di configurazione già presenti.

Le prove SQL vengono annullate integralmente. La verifica HTTP crea esclusivamente account temporanei `unseen-account-test-…@example.invalid`, esercita il flusso con i loro token e li elimina; non invia email e non usa sessioni o account personali.
