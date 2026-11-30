#!/usr/bin/env node
/**
 * Vérification gratuite des tarifs : relit chaque page officielle listée dans
 * src/data/fee-checks.json et contrôle que les textes attendus y figurent encore.
 * Écrit le résultat dans src/data/fee-verification.json, lu par l'app au build.
 *
 * Avec OPEN_ISSUE=1 et GITHUB_TOKEN, ouvre (ou complète) une issue GitHub quand
 * une page a changé : GitHub envoie alors un e-mail au propriétaire du dépôt.
 *
 * Ne fait jamais échouer la publication : en cas de problème, la page est
 * simplement marquée « non lue » et l'app invite à vérifier soi-même.
 */
import { readFile, writeFile } from 'node:fs/promises';

const CHECKS = new URL('../src/data/fee-checks.json', import.meta.url);
const OUTPUT = new URL('../src/data/fee-verification.json', import.meta.url);
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

/** Minuscules, sans espaces (y compris insécables), apostrophes unifiées. */
export function normalize(text) {
  return text
    .toLowerCase()
    .replace(/[’ʼ]/g, "'")
    .replace(/[\s   ]+/g, '');
}

const ENTITIES = { nbsp: ' ', euro: '€', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", rsquo: '’', laquo: '«', raquo: '»' };

export function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

async function pdfToText(buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false }).promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    text += content.items.map((it) => ('str' in it ? it.str : '')).join(' ') + '\n';
  }
  return text;
}

export function missingTexts(pageText, expected) {
  const haystack = normalize(pageText);
  return expected.filter((e) => !haystack.includes(normalize(e)));
}

async function checkOne(check) {
  try {
    const res = await fetch(check.url, {
      headers: { 'user-agent': USER_AGENT, 'accept-language': 'fr-FR,fr;q=0.9' },
      signal: AbortSignal.timeout(30_000),
      redirect: 'follow',
    });
    if (!res.ok) return { status: 'unreachable', error: `HTTP ${res.status}` };
    const text =
      check.kind === 'pdf' ? await pdfToText(Buffer.from(await res.arrayBuffer())) : htmlToText(await res.text());
    const missing = missingTexts(text, check.expect);
    return missing.length ? { status: 'changed', missing } : { status: 'ok' };
  } catch (e) {
    // fetch() cache la vraie cause (DNS, certificat…) dans e.cause.
    const cause = e?.cause?.code ?? e?.cause?.message;
    return { status: 'unreachable', error: `${e instanceof Error ? e.message : String(e)}${cause ? ` : ${cause}` : ''}` };
  }
}

async function openIssue(changed) {
  const repo = process.env.GITHUB_REPOSITORY;
  const token = process.env.GITHUB_TOKEN;
  if (!repo || !token) return;
  const api = (path, init = {}) =>
    fetch(`https://api.github.com/repos/${repo}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', ...(init.headers ?? {}) },
    });
  const title = 'Tarifs à revérifier';
  const body = [
    'La vérification automatique a trouvé des pages de tarifs modifiées :',
    '',
    ...changed.map(([id, check, r]) => `- **${id}** (${check.url}) : textes introuvables ${r.missing.map((m) => `« ${m} »`).join(', ')}`),
    '',
    'Mettre à jour `src/domain/platforms.ts` et `src/data/fee-checks.json` après relecture des grilles.',
  ].join('\n');
  const open = await (await api('/issues?state=open&per_page=100')).json();
  const existing = Array.isArray(open) ? open.find((i) => i.title === title && !i.pull_request) : undefined;
  if (existing) {
    await api(`/issues/${existing.number}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
  } else {
    await api('/issues', { method: 'POST', body: JSON.stringify({ title, body }) });
  }
}

async function main() {
  const { _comment, ...checks } = JSON.parse(await readFile(CHECKS, 'utf8'));
  const results = {};
  const changed = [];
  for (const [id, check] of Object.entries(checks)) {
    const r = await checkOne(check);
    results[id] = r;
    console.log(`${r.status.padEnd(11)} ${id}${r.missing ? ` (manque : ${r.missing.join(' | ')})` : ''}${r.error ? ` (${r.error})` : ''}`);
    if (r.status === 'changed') changed.push([id, check, r]);
  }
  await writeFile(OUTPUT, JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2) + '\n');
  if (changed.length && process.env.OPEN_ISSUE === '1') await openIssue(changed);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error('Vérification des tarifs impossible :', e);
  });
}
