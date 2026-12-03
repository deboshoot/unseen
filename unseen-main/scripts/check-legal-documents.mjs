import fs from 'node:fs/promises';
import path from 'node:path';
import { app } from './cloudflare-env.mjs';
import { legalManifest, manifestLock } from './legal-manifest.mjs';

const approved = JSON.parse(await fs.readFile(path.join(app,'src/content/legal-versions.json'),'utf8'));
const current = manifestLock(await legalManifest());
for (const group of ['documents','releases']) for (const [version,hash] of Object.entries(current[group])) {
  if (approved[group]?.[version] !== hash) throw new Error(`Documento o dichiarazione modificati senza una versione archiviata: ${version}. Aggiorna la versione e archivia il rilascio prima di pubblicare.`);
}
console.log('Versioni e impronte dei documenti legali corrispondono alle copie archiviate.');
