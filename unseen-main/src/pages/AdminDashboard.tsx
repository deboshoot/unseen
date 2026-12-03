import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Camera, ChevronRight, CircleCheck, FileCheck2, Headphones, Image, LayoutGrid, LockKeyhole, Music2, Trophy, Users } from 'lucide-react';
import { supabase } from '@/supabaseClient';
import type { ChampionshipKind } from '@/lib/championship';
import ChampionshipAdminManager from '@/components/ChampionshipAdminManager';
import AdminSubmissions from '@/components/admin/AdminSubmissions';
import AdminGallery from '@/components/admin/AdminGallery';
import AdminCommunity from '@/components/admin/AdminCommunity';
import AdminSubmissionConsents from '@/components/admin/AdminSubmissionConsents';
import '@/admin-studio.css';
import { useI18n } from '@/i18n/I18nProvider';
import { adminGalleryDemoPath } from '@/lib/auth-redirect';

type Tab = 'championships' | 'submissions' | 'gallery' | 'community' | 'consents';
type Overview = { pending_photos: number; pending_music: number; approved_photos: number; approved_music: number; open_championships: number; championship_votes: number; users: number; gallery_champions: number };
const tabs = [{ id: 'championships' as const, text: 'Campionati', hint: 'Tabellone, calendario e voti', Icon: Trophy }, { id: 'submissions' as const, text: 'Contenuti', hint: 'Fotografie e brani', Icon: LayoutGrid }, { id: 'gallery' as const, text: 'Galleria', hint: 'I vincitori di ogni mese', Icon: Image }, { id: 'community' as const, text: 'Community', hint: 'Utenti e partecipazione', Icon: Users }, { id: 'consents' as const, text: 'Accettazioni', hint: 'Versioni, ricevute e documenti', Icon: FileCheck2 }];

export default function AdminDashboard() {
  const navigate = useNavigate(); const queryClient = useQueryClient();
  const { t } = useI18n();
  const [authorized, setAuthorized] = useState(false); const [retry, setRetry] = useState(0);
  const [userId, setUserId] = useState(''); const [email, setEmail] = useState('');
  const activeAccount = useRef<string | null>(null);
  const authRevision = useRef(0);
  const [tab, setTab] = useState<Tab>('championships'); const [submissionKind, setSubmissionKind] = useState<ChampionshipKind>('photo');
  useEffect(() => {
    let alive = true;
    let timeout: number | undefined;
    const clearAccountData = () => {
      setAuthorized(false); setUserId(''); setEmail('');
      queryClient.removeQueries({ queryKey: ['admin'] });
      queryClient.removeQueries({ queryKey: ['championship'] });
    };
    const check = async () => {
      const revision = authRevision.current;
      timeout = window.setTimeout(() => {
        if (!alive || revision !== authRevision.current) return;
        authRevision.current++; clearAccountData(); navigate('/', { replace: true });
      }, 10000);
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (!alive || revision !== authRevision.current) return;
        if (error) throw error;
        if (!user) { activeAccount.current = null; clearAccountData(); navigate('/auth?redirect=%2Fadmin', { replace: true }); return; }
        activeAccount.current = user.id;
        const { data: admin, error: roleError } = await supabase.rpc('is_unseen_admin');
        if (!alive || revision !== authRevision.current) return;
        if (roleError) throw roleError;
        if (admin !== true) { clearAccountData(); navigate('/', { replace: true }); return; }
        setAuthorized(true); setUserId(user.id); setEmail(user.email ?? '');
      } catch { if (alive && revision === authRevision.current) { clearAccountData(); navigate('/', { replace: true }); } }
      finally { window.clearTimeout(timeout); }
    };
    void check();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive) return;
      const nextAccount = session?.user.id ?? null;
      if (event === 'SIGNED_OUT' || !nextAccount) {
        authRevision.current++; activeAccount.current = null; clearAccountData();
        navigate('/auth?redirect=%2Fadmin', { replace: true }); return;
      }
      // Supabase also emits SIGNED_IN when a tab becomes visible again.
      // Preserve the workspace for the same account; recheck actual account changes.
      if (nextAccount !== activeAccount.current) {
        authRevision.current++; activeAccount.current = nextAccount; clearAccountData();
        setRetry(value => value + 1);
      } else setEmail(session.user.email ?? '');
    });
    return () => { alive = false; window.clearTimeout(timeout); data.subscription.unsubscribe(); };
  }, [navigate, queryClient, retry]);
  const overview = useQuery({ queryKey: ['admin', 'overview', userId], enabled: authorized && Boolean(userId), queryFn: async ({ signal }) => {
    const { data, error } = await supabase.rpc('get_admin_overview').abortSignal(signal); if (error) throw error; return data as Overview;
  }, staleTime: 30000, refetchInterval: 60000 });
  const review = (kind: ChampionshipKind) => { setSubmissionKind(kind); setTab('submissions'); };
  if (!authorized) return <main className="min-h-screen flex items-center justify-center"><p role="status">{t('auth.loading')}</p></main>;
  return <main className="admin-studio"><div className="admin-studio-container">
    <div className="admin-demo-links">
      <Link className="admin-demo-entry" to="/arena/musicale/demo"><Headphones size={20} /><span><strong>Demo musicale</strong><small>Apri l’anteprima riservata dello studio</small></span><ArrowUpRight size={20} /></Link>
      <Link className="admin-demo-entry" to={adminGalleryDemoPath}><Image size={20} /><span><strong>Demo galleria</strong><small>Esplora vinili e fotografie</small></span><ArrowUpRight size={20} /></Link>
    </div>
    <header className="admin-studio-header"><div><span className="admin-eyebrow">UNSEEN / CONTROL ROOM</span><h1>Il tuo studio<span>.</span></h1><p>Due campionati. Un flusso semplice, dalla candidatura alla galleria.</p></div><div className="admin-account"><span><LockKeyhole size={13} />Amministratore</span><small>{email}</small><Link to="/arena/musicale/demo">Demo musicale<ArrowUpRight size={13} /></Link><Link to="/campionato">Apri il sito<ArrowUpRight size={13} /></Link></div></header>
    <div className="admin-overview"><button onClick={() => review('photo')}><span><Camera size={16} />Fotografie da revisionare</span><strong>{overview.data?.pending_photos ?? '—'}</strong><small>{overview.data?.approved_photos ?? '—'} approvate<ChevronRight size={14} /></small></button><button onClick={() => review('music')}><span><Music2 size={16} />Brani da revisionare</span><strong>{overview.data?.pending_music ?? '—'}</strong><small>{overview.data?.approved_music ?? '—'} approvati<ChevronRight size={14} /></small></button><button onClick={() => setTab('championships')}><span><Trophy size={16} />Campionati attivi</span><strong>{overview.data?.open_championships ?? '—'}<em>/2</em></strong><small>{overview.data?.championship_votes.toLocaleString('it-IT') ?? '—'} voti nei campionati<ChevronRight size={14} /></small></button><button onClick={() => setTab('community')}><span><Users size={16} />La community</span><strong>{overview.data?.users.toLocaleString('it-IT') ?? '—'}</strong><small>Utenti registrati<ChevronRight size={14} /></small></button></div>
    {overview.error && <p className="admin-error" role="alert">Riepilogo non disponibile. <button onClick={() => void overview.refetch()}>Riprova</button></p>}
    <div className="admin-workspace"><aside className="admin-sidebar"><nav aria-label="Sezioni dashboard">{tabs.map(item => <button key={item.id} aria-current={tab === item.id ? 'page' : undefined} className={tab === item.id ? 'is-selected' : ''} onClick={() => setTab(item.id)}><item.Icon size={19} /><span><strong>{item.text}</strong><small>{item.hint}</small></span></button>)}</nav><div className="admin-sidebar-note"><CircleCheck size={19} /><strong>Il campionato fa da sé.</strong><p>Vincitori, turni successivi e pubblicazione in galleria sono automatici.</p></div></aside><div className="admin-main-content">{tab === 'championships' && <ChampionshipAdminManager key={userId} accountId={userId} />}{tab === 'submissions' && <AdminSubmissions key={submissionKind} initialKind={submissionKind} />}{tab === 'gallery' && <AdminGallery />}{tab === 'community' && <AdminCommunity />}{tab === 'consents' && <AdminSubmissionConsents />}</div></div>
  </div></main>;
}
