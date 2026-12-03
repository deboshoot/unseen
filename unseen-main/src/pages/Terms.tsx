import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import '@/terms.css';
import { documentLines } from '@/content/terms-document';



function renderInline(text: string) {
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\[([^\]]+)\]\(([^)]+)\))/g;
  return text.split(pattern).filter(Boolean).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      return <a key={index} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
    }
    return part;
  });
}

export default function Terms() {
  const { t } = useI18n();
  let sectionId = 'condizioni';

  return (
    <main className="terms-page">
      <div className="terms-container">
        <Link to="/submit" className="terms-back"><ArrowLeft size={16} />{t('submit.title')}</Link>
        <header className="terms-header">
          <span className="terms-eyebrow"><ShieldCheck size={14} />UNSEEN / DOCUMENTI</span>
          <h1>Termini di servizio <span>e</span> privacy</h1>
        </header>
        <nav className="terms-index" aria-label="Indice dei documenti">
          <a href="#condizioni">Termini di servizio</a>
          <a href="#privacy">Informativa privacy</a>
        </nav>
        <article className="terms-document" lang="it">
          {documentLines.map((line, index) => {
            if (line.startsWith('# ')) return null;
            if (line.startsWith('## Parte I')) {
              sectionId = 'condizioni';
              return <section key={index} id={sectionId}><h2>{line.slice(3)}</h2></section>;
            }
            if (line.startsWith('## Parte II')) {
              sectionId = 'privacy';
              return <section key={index} id={sectionId}><h2>{line.slice(3)}</h2></section>;
            }
            if (line.startsWith('### ')) return <h3 key={index} className="terms-section-heading">{renderInline(line.slice(4))}</h3>;
            if (line.startsWith('- ')) return <p key={index} className="terms-list-item">{renderInline(line.slice(2))}</p>;
            if (/^\d+\.\s/.test(line)) return <p key={index} className="terms-list-item">{renderInline(line)}</p>;
            if (line === '') return null;
            return <p key={index}>{renderInline(line)}</p>;
          })}
        </article>
      </div>
    </main>
  );
}
