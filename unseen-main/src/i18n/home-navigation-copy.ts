import type { Locale } from './index';

type HomeNavigationCopy = { label: string; arena: string; arenaHint: string; championship: string; championshipHint: string; gallery: string; galleryHint: string; artists: string; submit: string };

export const homeNavigationCopy: Record<Locale, HomeNavigationCopy> = {
  it: { label: 'Esplora Unseen', arena: 'Arena', arenaHint: 'Scegli e vota', championship: 'Campionato', championshipHint: 'Segui i turni', gallery: 'Galleria', galleryHint: 'Scopri le opere', artists: 'Per gli artisti', submit: 'Invia un’opera' },
  en: { label: 'Explore Unseen', arena: 'Arena', arenaHint: 'Choose and vote', championship: 'Championship', championshipHint: 'Follow the rounds', gallery: 'Gallery', galleryHint: 'Explore the works', artists: 'For artists', submit: 'Submit your work' },
  es: { label: 'Explora Unseen', arena: 'Arena', arenaHint: 'Elige y vota', championship: 'Campeonato', championshipHint: 'Sigue las rondas', gallery: 'Galería', galleryHint: 'Descubre las obras', artists: 'Para artistas', submit: 'Envía tu obra' },
  fr: { label: 'Explorer Unseen', arena: 'Arène', arenaHint: 'Choisir et voter', championship: 'Championnat', championshipHint: 'Suivre les tours', gallery: 'Galerie', galleryHint: 'Voir les œuvres', artists: 'Pour les artistes', submit: 'Proposer une œuvre' },
  de: { label: 'Unseen entdecken', arena: 'Arena', arenaHint: 'Abstimmen', championship: 'Turnier', championshipHint: 'Runden verfolgen', gallery: 'Galerie', galleryHint: 'Werke entdecken', artists: 'Für Künstler', submit: 'Werk einreichen' },
};
