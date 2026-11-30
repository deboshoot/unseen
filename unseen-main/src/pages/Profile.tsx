import { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, LogOut, ShieldAlert, Trash2, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/supabaseClient';
import { useI18n } from '@/i18n/I18nProvider';
import { profileCopy } from '@/i18n/profile-copy';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import '@/profile.css';

export default function Profile() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { locale } = useI18n();
  const copy = profileCopy[locale];
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const busyRef = useRef(false);
  const deletedRef = useRef(false);

  useEffect(() => {
    let alive = true;
    let revision = 0;
    setLoading(true); setLoadError(false);
    const check = async () => {
      const current = ++revision;
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!alive || current !== revision) return;
        if (!data.user && (!error || error.status === 401 || error.status === 403 || error.name === 'AuthSessionMissingError')) {
          navigate('/auth?redirect=%2Fprofilo', { replace: true }); return;
        }
        if (error) throw error;
        setUser(data.user); setLoadError(false);
      } catch { if (alive && current === revision) setLoadError(true); }
      finally { if (alive && current === revision) setLoading(false); }
    };
    void check();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive || deletedRef.current) return;
      if (event === 'SIGNED_OUT' || !session) {
        // INITIAL_SESSION may arrive before getUser; leave the initial check in control.
        if (event === 'INITIAL_SESSION') return;
        revision++; setUser(null); setConfirmOpen(false);
        navigate('/auth?redirect=%2Fprofilo', { replace: true });
      } else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        setConfirmOpen(false); setUser(null); setLoading(true);
        void check();
      }
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [navigate, retry]);

  const deleteAccount = async () => {
    if (!user || !confirmOpen || busyRef.current) return;
    busyRef.current = true; setBusy(true); setDeleteError(false);
    try {
      const { data, error } = await supabase.functions.invoke('delete-account', { body: { confirmation: 'DELETE_MY_ACCOUNT' } });
      if (error || data?.deleted !== true) throw new Error('Deletion failed');
      deletedRef.current = true;
      queryClient.clear();
      try {
        for (const kind of ['photo', 'music']) sessionStorage.removeItem(`unseen-championship-draft:${user.id}:${kind}`);
      } catch { /* Optional browser storage may be unavailable. */ }
      // A deleted account can return 401/404; the SDK still removes its local session.
      try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* The server already confirmed deletion. */ }
      toast.success(copy.deleted);
      navigate('/', { replace: true });
    } catch { setDeleteError(true); }
    finally { busyRef.current = false; setBusy(false); }
  };
  const displayName = [user?.user_metadata?.full_name, user?.user_metadata?.name].find(value => typeof value === 'string' && value.trim()) || copy.member;

  return <main className="profile-page"><div className="profile-container">
    <header className="profile-heading"><span>{copy.eyebrow}</span><h1>{copy.title}<b>.</b></h1><p>{copy.intro}</p></header>
    {loading ? <p className="profile-message" role="status">{copy.loading}</p> : loadError ? <div className="profile-message" role="alert"><p>{copy.loadError}</p><Button variant="outline" onClick={() => setRetry(value => value + 1)}>{copy.retry}</Button></div> : user && <>
      <section className="profile-card" aria-label={copy.title}>
        <div className="profile-identity"><span className="profile-avatar"><UserRound size={28} /></span><div><h2>{displayName}</h2><p>{user.email}</p></div></div>
        <dl className="profile-details"><div><dt>{copy.email}</dt><dd>{user.email}</dd></div>{user.created_at && <div><dt>{copy.joined}</dt><dd>{new Date(user.created_at).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' })}</dd></div>}</dl>
        <Button variant="outline" disabled={busy} onClick={() => void supabase.auth.signOut()}><LogOut size={15} />{copy.signOut}</Button>
      </section>
      <section className="profile-card profile-danger">
        <div className="profile-danger-heading"><ShieldAlert size={21} /><h2>{copy.dangerTitle}</h2></div>
        <p>{copy.dangerText}</p><p>{copy.retention}</p>
        <Button variant="destructive" disabled={busy} onClick={() => { setDeleteError(false); setConfirmOpen(true); }}><Trash2 size={15} />{copy.delete}</Button>
      </section>
      <AlertDialog open={confirmOpen} onOpenChange={open => { if (!busyRef.current) setConfirmOpen(open); }}>
        <AlertDialogContent className="profile-confirm" onEscapeKeyDown={event => { if (busyRef.current) event.preventDefault(); }}>
          <AlertDialogHeader><span className="profile-confirm-icon"><Trash2 size={23} /></span><AlertDialogTitle>{copy.confirmTitle}</AlertDialogTitle><AlertDialogDescription>{copy.confirmText}<br /><br />{copy.retention}</AlertDialogDescription></AlertDialogHeader>
          <p className="profile-confirm-email">{user.email}</p>
          {deleteError && <p className="profile-delete-error" role="alert">{copy.deleteError}</p>}
          {busy && <p className="sr-only" role="status">{copy.deleting}</p>}
          <AlertDialogFooter><AlertDialogCancel disabled={busy}>{copy.cancel}</AlertDialogCancel><Button variant="destructive" disabled={busy} onClick={() => void deleteAccount()}>{busy ? <LoaderCircle size={15} className="animate-spin" /> : <Trash2 size={15} />}{busy ? copy.deleting : copy.confirm}</Button></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>}
  </div></main>;
}
