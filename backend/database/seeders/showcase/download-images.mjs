// Downloads free-licence photos (CC0, Public Domain, CC BY, CC BY-SA) for ShowcaseSeeder.
// Run from the back folder:  node database/seeders/showcase/download-images.mjs
// Sources: Openverse (Flickr + Wikimedia Commons) for photos and sound, Wikimedia Commons for video.
// Output: database/seeders/showcase/raw/{profile}/{slot}.{ext} + raw/credits.json
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const RAW = join(HERE, 'raw');
const UA = 'QuasarioShowcase/1.0 (graduation project demo data)';
const LICENSES = 'cc0,pdm,by,by-sa';

// profile => [search words, slots filled in order]
const PLAN = {
  chef: [
    ['arabic food mezze', ['item-1', 'item-2', 'item-3', 'item-4', 'card']],
    ['middle eastern food', ['story-1', 'story-2', 'story-3']],
    ['restaurant interior', ['cover', 'header', 'gallery-1', 'gallery-2', 'thumb']],
    ['chef cooking kitchen', ['avatar', 'gallery-3', 'gallery-4']],
    ['food festival', ['event-card', 'event-1', 'event-2']],
  ],
  dentist: [
    ['dental clinic', ['cover', 'header', 'card', 'gallery-1', 'gallery-2', 'thumb']],
    ['dentist', ['avatar', 'item-1', 'item-2', 'gallery-3', 'gallery-4']],
    ['teeth smile', ['item-3', 'item-4']],
    ['toothbrush', ['story-1', 'story-2', 'story-3']],
    ['child dentist', ['event-card', 'event-1', 'event-2']],
  ],
  solar: [
    ['solar panels roof', ['cover', 'header', 'card', 'gallery-1', 'gallery-2', 'thumb', 'item-1']],
    ['electrician', ['avatar', 'gallery-3', 'gallery-4', 'item-2']],
    ['electrical panel', ['item-3', 'item-4']],
    ['solar panel installation', ['story-1', 'story-2', 'story-3']],
  ],
  lawyer: [
    ['law books library', ['cover', 'header', 'card', 'gallery-1', 'thumb']],
    ['scales of justice', ['avatar', 'gallery-2']],
    ['courthouse', ['gallery-3', 'gallery-4', 'item-1']],
    ['contract signing', ['item-2', 'item-3', 'item-4']],
    ['office desk documents', ['story-1', 'story-2', 'story-3']],
    ['conference seminar', ['event-card', 'event-1', 'event-2']],
  ],
  dev: [
    ['programming laptop code', ['cover', 'header', 'card', 'gallery-1', 'thumb']],
    ['web design', ['item-1', 'item-2', 'item-3', 'item-4']],
    ['software developer', ['avatar', 'gallery-2', 'gallery-3', 'gallery-4']],
    ['smartphone app', ['story-1', 'story-2', 'story-3']],
  ],
};

// 'profile/slot' => search words: one search for a single slot, run after PLAN (for slots PLAN filled badly).
const REPLACE = {
  'chef/item-1': 'hummus', 'chef/item-2': 'falafel', 'chef/item-3': 'shawarma', 'chef/item-4': 'kibbeh',
  'chef/card': 'fattoush salad', 'chef/avatar': 'chef plating food', 'chef/gallery-1': 'arabic restaurant',
  'dentist/item-2': 'dental filling', 'dentist/item-3': 'teeth whitening', 'dentist/gallery-4': 'dental chair',
  'dentist/event-card': 'children dental care', 'dentist/event-2': 'toothbrush child',
  'solar/gallery-1': 'rooftop solar panels house', 'solar/item-1': 'solar panel close up',
  'solar/thumb': 'solar panels sunset', 'solar/avatar': 'electrician tools',
  'solar/item-3': 'electrical distribution board', 'solar/item-4': 'circuit breaker panel',
  'lawyer/cover': 'law library', 'lawyer/story-1': 'legal documents', 'lawyer/story-2': 'gavel',
  'lawyer/story-3': 'signing contract pen', 'lawyer/event-1': 'seminar audience', 'lawyer/event-2': 'conference presentation',
  'dev/cover': 'laptop coding', 'dev/header': 'computer code screen', 'dev/card': 'programmer desk',
  'dev/gallery-1': 'developer workspace', 'dev/thumb': 'source code', 'dev/item-1': 'website mockup',
  'dev/item-2': 'computer screen website', 'dev/item-3': 'responsive web design', 'dev/gallery-2': 'coding laptop',
  'dev/gallery-4': 'team office computers',
};

// profile => [Commons search words] (one short video each)
const VIDEOS = { chef: 'cooking', solar: 'solar panels' };
// profile => [Openverse sound search words]
const SOUNDS = { chef: 'oud music instrumental' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (html) => String(html ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

async function getJson(url) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) { await sleep(5000 * attempt); continue; }
    throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`gave up ${url}`);
}

// A smaller copy of the same photo (about 1280 px) when the source offers one.
function smaller(url) {
  const commons = url.match(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(\w)\/(\w\w)\/([^/]+)$/);
  if (commons) {
    const [, a, ab, name] = commons;
    const thumb = /\.(jpe?g|png|webp)$/i.test(name) ? name : `${name}.jpg`;
    return `https://upload.wikimedia.org/wikipedia/commons/thumb/${a}/${ab}/${name}/1280px-${thumb}`;
  }
  const flickr = url.match(/^(https:\/\/live\.staticflickr\.com\/\d+\/\d+_[0-9a-f]+)(_[a-z])?\.jpg$/i);
  if (flickr) return `${flickr[1]}_b.jpg`;
  return url;
}

async function download(url, file, maxBytes) {
  let res;
  for (let attempt = 1; attempt <= 5; attempt++) {
    res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) break;
    if (res.status !== 429 && res.status < 500) throw new Error(`${res.status}`);
    if (attempt === 5) throw new Error(`gave up ${res.status}`);
    const retryAfter = Number(res.headers.get('retry-after'));
    await sleep(retryAfter > 0 ? retryAfter * 1000 : 10000 * attempt);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length < 15000) throw new Error('too small');
  if (maxBytes && buffer.length > maxBytes) throw new Error('too big');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, buffer);
  return buffer.length;
}

const creditsFile = join(RAW, 'credits.json');
const credits = existsSync(creditsFile) ? JSON.parse(await readFile(creditsFile, 'utf8')) : {};
// raw/rejected.json: source URLs of photos reviewed and found unsuitable; never picked again.
const rejectedFile = join(RAW, 'rejected.json');
const rejected = existsSync(rejectedFile) ? JSON.parse(await readFile(rejectedFile, 'utf8')) : [];
for (const [key, credit] of Object.entries(credits)) {
  if (rejected.includes(credit.source)) delete credits[key];
}
const used = new Set([...Object.values(credits).map((c) => c.source), ...rejected]);
const save = () => writeFile(creditsFile, JSON.stringify(credits, null, 2));
await mkdir(RAW, { recursive: true });

// Fills the given slots of one profile from one Openverse search, skipping photos already used or rejected.
async function fillSlots(profile, words, slots) {
  const left = slots.filter((slot) => !credits[`${profile}/${slot}`]);
  if (left.length === 0) return;
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(words)}&license=${LICENSES}`
    + '&source=flickr,wikimedia&mature=false&extension=jpg&size=large&page_size=20';
  let results = [];
  try { results = (await getJson(url)).results ?? []; } catch (e) { console.log(`! search "${words}": ${e.message}`); }
  await sleep(3500);
  for (const slot of left) {
    while (results.length) {
      const hit = results.shift();
      if (used.has(hit.url) || (hit.width && hit.width < 900)) continue;
      const file = join(RAW, profile, `${slot}.jpg`);
      try {
        await download(smaller(hit.url), file).catch(() => download(hit.url, file, 25e6));
      } catch { continue; }
      used.add(hit.url);
      credits[`${profile}/${slot}`] = {
        file: `${profile}/${slot}.jpg`, title: hit.title, creator: hit.creator ?? 'unknown',
        license: `${hit.license.toUpperCase()} ${hit.license_version ?? ''}`.trim(),
        license_url: hit.license_url, source: hit.url, page: hit.foreign_landing_url, via: hit.source,
      };
      await save();
      console.log(`ok ${profile}/${slot}  ${hit.title}`);
      await sleep(2000);
      break;
    }
    if (!credits[`${profile}/${slot}`]) console.log(`! no photo for ${profile}/${slot}`);
  }
}

for (const [profile, searches] of Object.entries(PLAN)) {
  for (const [words, slots] of searches) {
    await fillSlots(profile, words, slots.filter((slot) => !REPLACE[`${profile}/${slot}`]));
  }
}

for (const [key, words] of Object.entries(REPLACE)) {
  const [profile, slot] = key.split('/');
  await fillSlots(profile, words, [slot]);
}

for (const [profile, words] of Object.entries(VIDEOS)) {
  if (credits[`${profile}/video`]) continue;
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search'
    + `&gsrsearch=${encodeURIComponent(`filetype:video ${words}`)}&gsrnamespace=6&gsrlimit=20`
    + '&prop=imageinfo&iiprop=url|size|mime|extmetadata';
  try {
    const pages = Object.values((await getJson(url)).query?.pages ?? {});
    for (const page of pages) {
      const info = page.imageinfo?.[0];
      const meta = info?.extmetadata ?? {};
      const licence = strip(meta.LicenseShortName?.value);
      if (!info || info.mime !== 'video/webm' || info.size > 18e6 || info.size < 3e5) continue;
      if (!/^(CC0|Public domain|CC BY(-SA)? [\d.]+)/i.test(licence)) continue;
      try { await download(info.url, join(RAW, profile, 'video.webm'), 19e6); } catch { continue; }
      credits[`${profile}/video`] = {
        file: `${profile}/video.webm`, title: page.title, creator: strip(meta.Artist?.value) || 'unknown',
        license: licence, license_url: strip(meta.LicenseUrl?.value), source: info.url, page: info.descriptionurl, via: 'wikimedia',
      };
      await save();
      console.log(`ok ${profile}/video  ${page.title}`);
      break;
    }
  } catch (e) { console.log(`! video ${profile}: ${e.message}`); }
}

for (const [profile, words] of Object.entries(SOUNDS)) {
  if (credits[`${profile}/sound`]) continue;
  const url = `https://api.openverse.org/v1/audio/?q=${encodeURIComponent(words)}&license=${LICENSES}&page_size=20`;
  try {
    for (const hit of (await getJson(url)).results ?? []) {
      const ext = (hit.filetype || '').toLowerCase();
      if (!['mp3', 'ogg', 'wav'].includes(ext) || (hit.filesize && hit.filesize > 15e6)) continue;
      try { await download(hit.url, join(RAW, profile, `sound.${ext}`), 15e6); } catch { continue; }
      credits[`${profile}/sound`] = {
        file: `${profile}/sound.${ext}`, title: hit.title, creator: hit.creator ?? 'unknown',
        license: `${hit.license.toUpperCase()} ${hit.license_version ?? ''}`.trim(), license_url: hit.license_url,
        source: hit.url, page: hit.foreign_landing_url, via: hit.source,
      };
      await save();
      console.log(`ok ${profile}/sound  ${hit.title}`);
      break;
    }
  } catch (e) { console.log(`! sound ${profile}: ${e.message}`); }
}

console.log(`\nDone: ${Object.keys(credits).length} files. Credits: ${creditsFile}`);
