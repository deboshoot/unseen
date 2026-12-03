import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { app } from './cloudflare-env.mjs';

export async function legalManifest() {
  const result = await build({ stdin: { contents: `
    import { documentLines } from './src/content/terms-document.ts';
    import { SUBMISSION_TERMS_VERSION as terms, SUBMISSION_PRIVACY_VERSION as privacy, SUBMISSION_RULES_VERSION as rules, SUBMISSION_CONSENT_VERSION as consent } from './src/lib/submission-terms.ts';
    import { submissionConsentCopy as copy } from './src/i18n/submission-consent-copy.ts';
    import it from './src/locales/it.json'; import en from './src/locales/en.json'; import es from './src/locales/es.json'; import fr from './src/locales/fr.json'; import de from './src/locales/de.json';
    export default { documentLines, versions: { terms, privacy, rules, consent }, copy, dictionaries: { it, en, es, fr, de } };
  `, resolveDir: app, sourcefile: 'legal-manifest.ts', loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' });
  const { default: source } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
  if (!source.documentLines[1].includes(source.versions.terms) || !source.documentLines[1].includes(source.versions.privacy)) throw new Error('Published Terms/privacy version does not match the archive');
  const split = source.documentLines.findIndex(line => line.startsWith('## Parte II'));
  if (split < 0) throw new Error('Terms/privacy document boundary missing');
  const documents = [
    { document_kind: 'terms', version: source.versions.terms, locale: 'it', content: source.documentLines.slice(0, split).join('\n\n') },
    { document_kind: 'privacy', version: source.versions.privacy, locale: 'it', content: [...source.documentLines.slice(0, 3), ...source.documentLines.slice(split)].join('\n\n') },
    ...Object.entries(source.dictionaries).map(([locale, dictionary]) => ({ document_kind: 'rules', version: source.versions.rules, locale, content: JSON.stringify(dictionary.rules, null, 2) })),
  ].map(document => ({ ...document, sha256: createHash('sha256').update(document.content).digest('hex') }));
  const release = { version: source.versions.consent, terms_version: source.versions.terms, privacy_version: source.versions.privacy, rules_version: source.versions.rules,
    checkbox_texts: Object.fromEntries(Object.entries(source.copy).map(([locale, copy]) => [locale, { photo: copy.photo, music: copy.music, termsAcceptance: copy.termsAcceptance }])) };
  return { documents, release };
}

export const sqlText = value => `'${String(value).replaceAll("'", "''")}'`;
export function manifestLock({ documents, release }) {
  return {
    documents: Object.fromEntries(documents.map(d => [`${d.document_kind}:${d.version}:${d.locale}`, d.sha256])),
    releases: { [release.version]: createHash('sha256').update(JSON.stringify(release)).digest('hex') },
  };
}
export function archiveSql({ documents, release }) {
  return documents.map(d => `insert into public.legal_document_versions(document_kind,version,locale,content) values(${[d.document_kind,d.version,d.locale,d.content].map(sqlText).join(',')}) on conflict(document_kind,version,locale) do nothing;
    do $$ begin if not exists(select 1 from public.legal_document_versions where document_kind=${sqlText(d.document_kind)} and version=${sqlText(d.version)} and locale=${sqlText(d.locale)} and content_sha256=${sqlText(d.sha256)}) then raise exception 'Document changed: publish a new version'; end if; end; $$;`).join('\n') + `
    insert into public.submission_consent_releases(version,terms_version,privacy_version,rules_version,checkbox_texts) values(${[release.version,release.terms_version,release.privacy_version,release.rules_version].map(sqlText).join(',')},${sqlText(JSON.stringify(release.checkbox_texts))}::jsonb) on conflict(version) do nothing;
    do $$ begin if not exists(select 1 from public.submission_consent_releases where version=${sqlText(release.version)} and terms_version=${sqlText(release.terms_version)} and privacy_version=${sqlText(release.privacy_version)} and rules_version=${sqlText(release.rules_version)} and checkbox_texts=${sqlText(JSON.stringify(release.checkbox_texts))}::jsonb) then raise exception 'Acceptance release changed: publish a new version'; end if; end; $$;`;
}
