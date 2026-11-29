import type { ReactNode } from 'react';
import '@/gallery-heading.css';

export default function GalleryExhibitionHeading({ title, collection, intro, children }: {
  title: readonly string[];
  collection: string;
  intro: string;
  children?: ReactNode;
}) {
  return <header className="gallery-exhibition-heading">
    <p className="gallery-demo-kicker">{collection}</p>
    <h1>{title[0]} <span className="gallery-exhibition-heading-accent">{title[1]}<span aria-hidden="true">.</span></span></h1>
    <p className="gallery-exhibition-intro">{intro}</p>
    {children}
  </header>;
}
