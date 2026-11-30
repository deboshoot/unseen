const it = {
  title: 'Il mio profilo', eyebrow: 'UNSEEN / ACCOUNT', intro: 'Il tuo spazio nella community.',
  member: 'Membro UNSEEN', email: 'Email', joined: 'Su UNSEEN dal', signOut: 'Esci dall’account',
  loading: 'Caricamento del profilo…', loadError: 'Non riesco a caricare il profilo. Riprova.', retry: 'Riprova',
  dangerTitle: 'Elimina il profilo', dangerText: 'Puoi eliminare definitivamente il tuo account UNSEEN. Una volta confermata, questa operazione non può essere annullata.',
  retention: 'Il profilo e le candidature non approvate verranno eliminati. Le opere già approvate e i risultati resteranno nell’archivio, senza il collegamento al tuo account. I voti saranno conservati senza il collegamento al profilo.',
  delete: 'Elimina il mio profilo', confirmTitle: 'Vuoi eliminare definitivamente il tuo profilo?',
  confirmText: 'Perderai l’accesso a questo account UNSEEN e non potrai recuperarlo. Il tuo account Google non verrà eliminato.',
  cancel: 'Annulla', confirm: 'Sì, elimina definitivamente', deleting: 'Eliminazione in corso…',
  deleteError: 'Il profilo non è stato eliminato. Riprova tra poco.', deleted: 'Il tuo profilo è stato eliminato definitivamente.',
};
type Copy = typeof it;
const en: Copy = {
  title: 'My profile', eyebrow: 'UNSEEN / ACCOUNT', intro: 'Your space in the community.', member: 'UNSEEN member', email: 'Email', joined: 'Member since', signOut: 'Sign out',
  loading: 'Loading your profile…', loadError: 'Unable to load your profile. Please try again.', retry: 'Try again',
  dangerTitle: 'Delete profile', dangerText: 'You can permanently delete your UNSEEN account. Once confirmed, this action cannot be undone.',
  retention: 'Your profile and unapproved submissions will be deleted. Approved works and competition results will remain in the archive, without a link to your account. Votes will be kept without a link to your profile.',
  delete: 'Delete my profile', confirmTitle: 'Permanently delete your profile?', confirmText: 'You will lose access to this UNSEEN account and will not be able to recover it. Your Google account will not be deleted.',
  cancel: 'Cancel', confirm: 'Yes, permanently delete', deleting: 'Deleting…', deleteError: 'Your profile was not deleted. Please try again shortly.', deleted: 'Your profile has been permanently deleted.',
};
const es: Copy = {
  title: 'Mi perfil', eyebrow: 'UNSEEN / CUENTA', intro: 'Tu espacio en la comunidad.', member: 'Miembro de UNSEEN', email: 'Correo electrónico', joined: 'Miembro desde', signOut: 'Cerrar sesión',
  loading: 'Cargando tu perfil…', loadError: 'No se pudo cargar tu perfil. Inténtalo de nuevo.', retry: 'Reintentar',
  dangerTitle: 'Eliminar el perfil', dangerText: 'Puedes eliminar definitivamente tu cuenta de UNSEEN. Una vez confirmada, esta acción no se puede deshacer.',
  retention: 'Se eliminarán tu perfil y las candidaturas no aprobadas. Las obras aprobadas y los resultados permanecerán en el archivo, sin vínculo con tu cuenta. Los votos se conservarán sin vínculo con tu perfil.',
  delete: 'Eliminar mi perfil', confirmTitle: '¿Quieres eliminar definitivamente tu perfil?', confirmText: 'Perderás el acceso a esta cuenta de UNSEEN y no podrás recuperarla. Tu cuenta de Google no se eliminará.',
  cancel: 'Cancelar', confirm: 'Sí, eliminar definitivamente', deleting: 'Eliminando…', deleteError: 'Tu perfil no se ha eliminado. Inténtalo de nuevo más tarde.', deleted: 'Tu perfil se ha eliminado definitivamente.',
};
const fr: Copy = {
  title: 'Mon profil', eyebrow: 'UNSEEN / COMPTE', intro: 'Votre espace dans la communauté.', member: 'Membre UNSEEN', email: 'Adresse e-mail', joined: 'Membre depuis le', signOut: 'Se déconnecter',
  loading: 'Chargement du profil…', loadError: 'Impossible de charger votre profil. Réessayez.', retry: 'Réessayer',
  dangerTitle: 'Supprimer le profil', dangerText: 'Vous pouvez supprimer définitivement votre compte UNSEEN. Cette action est irréversible.',
  retention: 'Votre profil et les candidatures non approuvées seront supprimés. Les œuvres approuvées et les résultats resteront dans les archives, sans lien avec votre compte. Les votes seront conservés sans lien avec votre profil.',
  delete: 'Supprimer mon profil', confirmTitle: 'Supprimer définitivement votre profil ?', confirmText: 'Vous perdrez l’accès à ce compte UNSEEN et ne pourrez pas le récupérer. Votre compte Google ne sera pas supprimé.',
  cancel: 'Annuler', confirm: 'Oui, supprimer définitivement', deleting: 'Suppression en cours…', deleteError: 'Votre profil n’a pas été supprimé. Réessayez dans un instant.', deleted: 'Votre profil a été définitivement supprimé.',
};
const de: Copy = {
  title: 'Mein Profil', eyebrow: 'UNSEEN / KONTO', intro: 'Dein Platz in der Community.', member: 'UNSEEN-Mitglied', email: 'E-Mail', joined: 'Mitglied seit', signOut: 'Abmelden',
  loading: 'Profil wird geladen…', loadError: 'Dein Profil konnte nicht geladen werden. Bitte versuche es erneut.', retry: 'Erneut versuchen',
  dangerTitle: 'Profil löschen', dangerText: 'Du kannst dein UNSEEN-Konto dauerhaft löschen. Nach der Bestätigung kann dies nicht rückgängig gemacht werden.',
  retention: 'Dein Profil und nicht genehmigte Einreichungen werden gelöscht. Genehmigte Werke und Wettbewerbsergebnisse bleiben ohne Verknüpfung mit deinem Konto im Archiv. Stimmen bleiben ohne Verknüpfung mit deinem Profil erhalten.',
  delete: 'Mein Profil löschen', confirmTitle: 'Dein Profil dauerhaft löschen?', confirmText: 'Du verlierst den Zugang zu diesem UNSEEN-Konto und kannst es nicht wiederherstellen. Dein Google-Konto wird nicht gelöscht.',
  cancel: 'Abbrechen', confirm: 'Ja, dauerhaft löschen', deleting: 'Wird gelöscht…', deleteError: 'Dein Profil wurde nicht gelöscht. Bitte versuche es gleich erneut.', deleted: 'Dein Profil wurde dauerhaft gelöscht.',
};
export const profileCopy = { it, en, es, fr, de };
