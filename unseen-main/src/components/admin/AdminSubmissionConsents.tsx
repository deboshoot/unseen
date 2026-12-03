import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, RefreshCw, Search, X } from 'lucide-react';
import { supabase } from '@/supabaseClient';

type Receipt = {
  submission_id: string; user_id: string | null; email: string | null; submission_kind: 'photo' | 'music';
  accepted_at: string; completed_at: string | null; submission_title: string | null; artist: string | null;
  terms_version: string; privacy_version: string | null; rules_version: string | null; release_version: string | null; locale: string | null;
};
type Register = { total: number; rows: Receipt[]; stats: { recorded: number; completed: number; without_record: number; activated_at: string | null } };
type Document = { id: string; document_kind: 'terms' | 'privacy' | 'rules'; version: string; locale: string; content: string; content_sha256: string; archived_at: string };
type Evidence = {
  consent: { submission_id: string; submission_kind: 'photo' | 'music'; accepted_at: string; age_rights_confirmed: boolean; terms_accepted: boolean };
  events: { event_kind: string; recorded_at: string }[];
  checkbox_texts: { photo: string; music: string; termsAcceptance: string } | null;
  documents: Document[];
};
const documentNames = { terms: 'Termini di servizio', privacy: 'Informativa privacy', rules: 'Regolamento' };
const receiptDate = (value: string) => new Date(value).toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function AdminSubmissionConsents() {
  const [page, setPage] = useState(0);
  const [kind, setKind] = useState<'photo' | 'music' | null>(null);
  const [search, setSearch] = useState(''); const [term, setTerm] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (search.trim() === term) return;
    const timer = window.setTimeout(() => { setTerm(search.trim()); setPage(0); setSelected(null); }, 250);
    return () => window.clearTimeout(timer);
  }, [search, term]);
  const query = useQuery({ queryKey: ['admin', 'submission-consents', page, kind, term], queryFn: async ({ signal }) => {
    const { data, error } = await supabase.rpc('get_admin_submission_consents', { p_page: page, p_kind: kind, p_search: term }).abortSignal(signal);
    if (error) throw error; return data as Register;
  }, staleTime: 30000, refetchInterval: 60000 });
  const detail = useQuery({ queryKey: ['admin', 'submission-consent-detail', selected], enabled: Boolean(selected), queryFn: async ({ signal }) => {
    const { data, error } = await supabase.rpc('get_admin_submission_consent_detail', { p_id: selected }).abortSignal(signal);
    if (error || !data) throw error ?? new Error('Registrazione non disponibile'); return data as Evidence;
  }, staleTime: Infinity });
  const download = () => {
    if (!detail.data) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(detail.data, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = `unseen-accettazione-${detail.data.consent.submission_id}.json`;
    link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const rows = query.data?.rows ?? []; const total = query.data?.total ?? 0;
  return <section>
    <div className="admin-section-heading"><div><h2>Accettazioni e documenti</h2><p>Data e ora del server, versioni accettate e testi archiviati per ogni invio.</p></div><button className="admin-button" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={14} />Aggiorna</button></div>
    {query.data && <>
      <div className="admin-consent-stats"><div><span>Accettazioni registrate</span><strong>{query.data.stats.recorded.toLocaleString('it-IT')}</strong></div><div><span>Opere ricevute con registrazione</span><strong>{query.data.stats.completed.toLocaleString('it-IT')}</strong></div></div>
      <p className="admin-inline-note">{query.data.stats.activated_at ? `Registro attivo dal ${receiptDate(query.data.stats.activated_at)} (Europe/Rome). ` : ''}{query.data.stats.without_record.toLocaleString('it-IT')} opere presenti senza una registrazione di accettazione. Lo storico non viene ricostruito e i dati esistenti restano invariati.</p>
    </>}
    <div className="admin-subtabs">{([{ value: null, text: 'Tutte' }, { value: 'photo', text: 'Fotografie' }, { value: 'music', text: 'Musica' }] as const).map(item => <button key={item.text} aria-pressed={kind === item.value} className={kind === item.value ? 'is-selected' : ''} onClick={() => { setKind(item.value); setPage(0); setSelected(null); }}>{item.text}</button>)}</div>
    <div className="admin-search"><Search size={16} aria-hidden="true" /><input type="search" value={search} maxLength={320} onChange={event => setSearch(event.target.value)} placeholder="Cerca email, opera, ID o versione…" aria-label="Cerca accettazioni" />{search && <button className="admin-button" aria-label="Cancella ricerca accettazioni" onClick={() => { setSearch(''); setTerm(''); setPage(0); setSelected(null); }}><X size={14} /></button>}</div>
    {query.isLoading ? <p className="admin-empty" role="status">Caricamento accettazioni…</p> : query.error ? <p className="admin-empty" role="alert">Registro non disponibile. Riprova con Aggiorna.</p> : <div className="admin-panel">
      <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Utente e opera</th><th>Accettazione · Europe/Rome</th><th>Versioni dei documenti</th><th>Stato invio</th><th>Ricevuta</th></tr></thead><tbody>{rows.map(row => <tr key={row.submission_id}>
        <td><strong>{row.email ?? (row.user_id ? 'Email non disponibile' : 'Account eliminato')}</strong><p>{row.submission_title || row.submission_id}</p><small>{row.submission_kind === 'photo' ? 'Fotografia' : 'Musica'}{row.artist ? ` · ${row.artist}` : ''}</small></td>
        <td><time dateTime={row.accepted_at} title={row.accepted_at}>{receiptDate(row.accepted_at)}</time><small className="admin-consent-block">{row.locale ? `Lingua della conferma: ${row.locale.toUpperCase()}` : 'Lingua non registrata'}</small></td>
        <td><span className="admin-consent-block">Termini: {row.terms_version}</span><span className="admin-consent-block">Privacy: {row.privacy_version ?? 'Non registrata'}</span><span className="admin-consent-block">Regolamento: {row.rules_version ?? 'Non registrata'}</span></td>
        <td>{!row.release_version ? 'Registrazione precedente parziale' : row.completed_at ? <><span>Opera ricevuta</span><small className="admin-consent-block">{receiptDate(row.completed_at)}</small></> : 'Invio avviato'}</td>
        <td><button className="admin-button" aria-expanded={selected === row.submission_id} onClick={() => setSelected(value => value === row.submission_id ? null : row.submission_id)}>Dettagli</button></td>
      </tr>)}</tbody></table>{!rows.length && <p className="admin-empty">{term || kind ? 'Nessuna registrazione corrisponde ai filtri.' : 'Non ci sono ancora accettazioni registrate.'}</p>}</div>
      <div className="admin-pagination"><button disabled={!page || query.isFetching} onClick={() => { setPage(p => p - 1); setSelected(null); }}>Precedenti</button><span>{total.toLocaleString('it-IT')} {total === 1 ? 'registrazione' : 'registrazioni'} · pagina {page + 1}</span><button disabled={(page + 1) * 50 >= total || query.isFetching} onClick={() => { setPage(p => p + 1); setSelected(null); }}>Successivi</button></div>
    </div>}
    {selected && <div className="admin-panel admin-consent-detail" aria-label="Dettaglio accettazione">
      <div className="admin-panel-heading"><h3>Ricevuta di accettazione</h3><button className="admin-button" aria-label="Chiudi dettaglio accettazione" onClick={() => setSelected(null)}><X size={15} /></button></div>
      {detail.isLoading ? <p role="status">Caricamento ricevuta…</p> : detail.error ? <p role="alert">Ricevuta non disponibile. <button className="admin-button" onClick={() => void detail.refetch()}>Riprova</button></p> : detail.data && <>
        <p>ID invio: <code>{detail.data.consent.submission_id}</code></p><p>Accettato il {receiptDate(detail.data.consent.accepted_at)} (Europe/Rome)</p><p>Orario UTC originale: <code>{detail.data.consent.accepted_at}</code></p>
        {detail.data.checkbox_texts ? <div className="admin-consent-confirmations"><h4>Conferme espresse dall’utente</h4><p>{detail.data.checkbox_texts[detail.data.consent.submission_kind]}</p><p>{detail.data.checkbox_texts.termsAcceptance}</p></div> : <p>Registrazione precedente: non sono disponibili testi e versioni aggiuntive. Nessuna conferma viene dedotta retroattivamente.</p>}
        {detail.data.documents.map(doc => <details className="admin-consent-document" key={doc.id}><summary>{documentNames[doc.document_kind]} · {doc.version} · {doc.locale.toUpperCase()}</summary><p>Impronta SHA-256: <code>{doc.content_sha256}</code></p><pre>{doc.content}</pre></details>)}
        <button className="admin-button" onClick={download}><Download size={14} />Scarica ricevuta e documenti JSON</button>
      </>}
    </div>}
    <p className="admin-inline-note">Il registro distingue l’accettazione dei Termini e del Regolamento dalla presa visione della Privacy. L’invio è segnato come ricevuto solo quando il caricamento è stato completato.</p>
  </section>;
}
