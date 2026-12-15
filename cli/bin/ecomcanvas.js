#!/usr/bin/env node
// The ecomcanvas CLI. Puts components into a Shopify theme, with everything
// they need, from the ecomcanvas site. Never overwrites a file you've edited.
//
//   ecomcanvas add cart-drawer               into the theme in this folder
//   ecomcanvas add cart-drawer quick-view --theme ../my-theme
//   ecomcanvas update                        bring installed components up to date
//   ecomcanvas login                         once, for licensed components
//   ecomcanvas list / needs <component> / whoami / logout
//
// It keeps .ecomcanvas.json in the theme folder: which components are in and
// a sha256 of each file as installed. A file that still matches is safe to
// update; one that doesn't has been edited, so it's left alone.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';

const VERSION = '0.2.0';
const MANIFEST = '.ecomcanvas.json';
const CONFIG = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'ecomcanvas', 'config.json');

const args = process.argv.slice(2);
const flag = (name) => {
  const at = args.indexOf(name);
  if (at < 0) return false;
  args.splice(at, 1);
  return true;
};
const option = (name) => {
  const at = args.indexOf(name);
  if (at < 0) return null;
  const [, value] = args.splice(at, 2);
  if (!value || value.startsWith('--')) fail(`${name} needs a value.`);
  return value;
};

function fail(message) {
  console.error(message);
  process.exit(1);
}

const site = (option('--site') || process.env.ECOMCANVAS_SITE || 'https://ecomcanvas.com').replace(/\/+$/, '');
// Options can come before or after the command, so the command is read last.
const command = args.shift();
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
/** "cart drawer", "ec-cart-drawer" and "Cart-Drawer" all mean cart-drawer. */
const tidy = (name) => name.toLowerCase().trim().replace(/\s+/g, '-').replace(/^ec-/, '');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* ------------------------------------------------------------- the key */

// Keys are kept per site, so a local test key never goes to the live site.
const readConfig = () => {
  try {
    return JSON.parse(readFileSync(CONFIG, 'utf8'));
  } catch {
    return { keys: {} };
  }
};
const saveConfig = (config) => {
  mkdirSync(dirname(CONFIG), { recursive: true, mode: 0o700 });
  writeFileSync(CONFIG, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
};
const savedKey = () => process.env.ECOMCANVAS_KEY || readConfig().keys?.[site] || '';

async function request(path, { key = savedKey(), method = 'GET', body, cookie } = {}) {
  let res;
  try {
    res = await fetch(`${site}${path}`, {
      method,
      headers: {
        'User-Agent': `ecomcanvas-cli/${VERSION}`,
        ...(key && { Authorization: `Bearer ${key}` }),
        ...(body && { 'Content-Type': 'application/json' }),
        ...(cookie && { Cookie: cookie }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    fail(`Couldn't reach ${site}. Check your connection and try again.`);
  }
  const json = await res.json().catch(() => ({}));
  return { res, json };
}

/** A cookie's value from a response, e.g. the licence key after sign-in. */
const cookieFrom = (res, name) => {
  for (const line of res.headers.getSetCookie?.() || []) {
    const [pair] = line.split(';');
    const at = pair.indexOf('=');
    if (pair.slice(0, at).trim() === name) return decodeURIComponent(pair.slice(at + 1));
  }
  return '';
};

async function login() {
  let key = option('--key');
  if (!key) {
    if (!process.stdin.isTTY) fail('Run "ecomcanvas login" in a terminal, or pass --key ec_… (from your account page).');
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const email = (await rl.question('The email you bought with: ')).trim();
    const start = await request('/api/login/start', { key: '', method: 'POST', body: { email } });
    if (!start.res.ok) rl.close(), fail(start.json.error || 'Sign-in didn’t start. Please try again.');
    const challenge = cookieFrom(start.res, 'ec_login');
    console.log(`A 6-digit code is on its way to ${start.json.email}. It works for ${start.json.minutes} minutes.`);
    if (start.json.devCode) console.log(`(Local test server: the code is ${start.json.devCode})`);
    for (;;) {
      const code = (await rl.question('Code: ')).trim();
      const verify = await request('/api/login/verify', { key: '', method: 'POST', body: { code }, cookie: `ec_login=${encodeURIComponent(challenge)}` });
      if (verify.res.ok) {
        key = cookieFrom(verify.res, 'ec_licence');
        break;
      }
      console.log(verify.json.error || 'That code isn’t right.');
      if (verify.json.expired) rl.close(), fail('Run "ecomcanvas login" again for a new code.');
    }
    rl.close();
  }
  const me = await request('/api/me', { key });
  if (!me.json.signedIn) fail('That key wasn’t accepted. Copy it again from your account page, in full.');
  const config = readConfig();
  saveConfig({ ...config, keys: { ...config.keys, [site]: key } });
  console.log(`Signed in: ${me.json.planName} licence for ${me.json.email}.`);
  console.log(`The key is saved in ${CONFIG}, only readable by you.`);
}

/* ------------------------------------------------------------ installing */

function themeFolder() {
  const theme = resolve(option('--theme') || '.');
  // A theme has a layout folder and a sections folder. Stop before filling
  // some other folder with files.
  if (!existsSync(join(theme, 'layout')) || !existsSync(join(theme, 'sections'))) {
    fail(`${theme} doesn't look like a Shopify theme (no layout and sections folders).\nRun this inside your theme folder, or pass --theme <folder>.`);
  }
  return theme;
}

const readManifest = (theme) => {
  try {
    return JSON.parse(readFileSync(join(theme, MANIFEST), 'utf8'));
  } catch {
    return { components: [], files: {} };
  }
};

async function catalogue() {
  const { res, json } = await request('/api/catalogue', { key: '' });
  if (!res.ok || !Array.isArray(json)) fail(`${site} didn't send the component list. Try again shortly.`);
  return json;
}

/** How many single-letter edits turn a into b. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

function suggest(name, list) {
  const close = list.map((c) => c.name).filter((n) => n.includes(name) || name.includes(n) || distance(n, name) <= 2);
  return close.length ? ` Did you mean ${close.slice(0, 3).join(', ')}?` : ' Run "ecomcanvas list" to see them all.';
}

async function install(asked, theme, { dryRun, force, grant, updating }) {
  const { res, json } = await request(`/api/files?name=${asked.join(',')}${grant ? `&grant=${encodeURIComponent(grant)}` : ''}`);
  if (res.status === 403) {
    const which = json.licensed?.length ? json.licensed.join(', ') : asked.join(', ');
    fail(savedKey() || grant
      ? `Your licence didn't open ${which}. It may have been refunded, or the link has run out. Run "ecomcanvas login" again, or check ${site}/account.`
      : `${which} ${json.licensed?.length === 1 ? 'comes' : 'come'} with a licence. Run "ecomcanvas login" once, then try again.\nNo licence yet? ${site}/pricing`);
  }
  if (!res.ok) fail(json.error || `${site} answered ${res.status}. Try again shortly.`);

  const manifest = readManifest(theme);
  const added = [], updated = [], replaced = [], kept = [];
  let same = 0;
  for (const file of json.files) {
    const target = join(theme, file.installTo);
    const fresh = file.base64 != null ? Buffer.from(file.base64, 'base64') : Buffer.from(file.content, 'utf8');
    if (sha256(fresh) !== file.sha256) fail(`${file.installTo} arrived damaged. Run it again.`);
    let action;
    if (!existsSync(target)) action = added;
    else {
      const current = sha256(readFileSync(target));
      if (current === file.sha256) action = null;
      else if (manifest.files[file.installTo] === current) action = updated; // untouched since we put it there
      else if (force) action = replaced;
      else action = kept;
    }
    if (action === null) same++;
    if (action) action.push(file.installTo);
    if (action === kept) continue;
    manifest.files[file.installTo] = file.sha256;
    if (!action) continue;
    if (dryRun) continue;
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, fresh);
  }

  const would = (done, todo) => (dryRun ? `would ${todo}` : done);
  const brought = json.components.filter((n) => !asked.includes(n) && n !== 'core');
  if (!updating) console.log(`${asked.join(', ')}${brought.length ? `  (with ${brought.join(', ')})` : ''}`);
  // Paid parts a free component can use, held by small stand-ins until bought.
  if (json.placeholders?.length) console.log(`${json.placeholders.join(', ')} ${json.placeholders.length === 1 ? 'comes' : 'come'} with Pro, so ${json.placeholders.length === 1 ? 'it has' : 'they have'} placeholders. With a licence, "ecomcanvas update" swaps in the real ones.`);
  const parts = [
    added.length && `${would('added', 'add')} ${plural(added.length, 'file')}`,
    updated.length && `${would('updated', 'update')} ${updated.length}`,
    replaced.length && `${would('replaced', 'replace')} ${replaced.length}`,
    same && `${same} already up to date`,
  ].filter(Boolean);
  console.log(`${(parts.join(', ') || 'Nothing to do').replace(/^./, (c) => c.toUpperCase())}.`);
  if (added.length <= 40) for (const f of added) console.log(`  + ${f}`);
  for (const f of [...updated, ...replaced]) console.log(`  ~ ${f}`);
  if (kept.length) {
    console.log(`\nLeft alone, because they've been edited in this theme (${kept.length}):`);
    for (const f of kept) console.log(`  ! ${f}`);
    console.log('Run again with --force to replace them. Your changes to those files would be lost.');
  }

  if (!dryRun) {
    manifest.site = site;
    manifest.components = [...new Set([...manifest.components, ...asked])].sort();
    writeFileSync(join(theme, MANIFEST), JSON.stringify(manifest, null, 2) + '\n');
    if (!updating && (added.length || replaced.length)) {
      console.log('\nNext: in the theme editor, add the "EC …" block or section where you want it.');
    }
  }
}

/* -------------------------------------------------------------- commands */

function help() {
  console.log(`ecomcanvas ${VERSION}: polished components for Shopify themes

  ecomcanvas add <component ...>   copy them into this theme, with what they need
  ecomcanvas add --all             the whole library (needs a licence)
  ecomcanvas update                bring the components in this theme up to date
  ecomcanvas login                 sign in once, for licensed components
  ecomcanvas logout | whoami
  ecomcanvas list                  every component
  ecomcanvas needs <component>     what a component brings with it

  --theme <folder>   the theme folder (default: this folder)
  --dry-run          show what would happen, change nothing
  --force            also replace files you've edited
  --grant <ecg_…>    a 24-hour link from a copied prompt, instead of signing in
  --key <ec_…>       with login: your key from the account page
  --site <url>       another ecomcanvas server (default https://ecomcanvas.com)

Edited files are never replaced unless you pass --force.`);
}

if (!command || command === 'help' || command === '--help' || command === '-h') {
  help();
} else if (command === '--version' || command === '-v') {
  console.log(VERSION);
} else if (command === 'login') {
  await login();
} else if (command === 'logout') {
  const config = readConfig();
  delete config.keys?.[site];
  if (Object.keys(config.keys || {}).length) saveConfig(config);
  else rmSync(CONFIG, { force: true });
  console.log('Signed out on this computer.');
} else if (command === 'whoami') {
  if (!savedKey()) fail('Not signed in. Free components work without signing in; run "ecomcanvas login" for the rest.');
  const { json } = await request('/api/me');
  if (!json.signedIn) fail('Your saved key no longer works. Run "ecomcanvas login" again.');
  console.log(`${json.planName} licence for ${json.email}.`);
} else if (command === 'list') {
  const signedIn = Boolean(savedKey());
  for (const c of await catalogue()) console.log(`${c.name}${c.free || signedIn ? '' : '  (licence)'}`);
} else if (command === 'needs') {
  const list = await catalogue();
  const name = tidy(args[0] || '');
  const entry = list.find((c) => c.name === name);
  if (!entry) fail(`No component called "${name}".${suggest(name, list)}`);
  console.log(`${name} uses: ${entry.needs.join(', ') || 'only the core files'}`);
} else if (command === 'add') {
  const options = { dryRun: flag('--dry-run'), force: flag('--force'), grant: option('--grant') };
  const all = flag('--all');
  const theme = themeFolder();
  const list = await catalogue();
  const asked = all ? list.map((c) => c.name) : args.map(tidy);
  if (!asked.length) fail('Which component? For example: ecomcanvas add cart-drawer');
  for (const name of asked) if (!list.some((c) => c.name === name)) fail(`No component called "${name}".${suggest(name, list)}`);
  await install(asked, theme, options);
} else if (command === 'update') {
  const options = { dryRun: flag('--dry-run'), force: flag('--force'), grant: option('--grant'), updating: true };
  const theme = themeFolder();
  const { components } = readManifest(theme);
  if (!components.length) fail(`No components installed by ecomcanvas in this theme yet. Add one with "ecomcanvas add <component>".`);
  console.log(`Updating ${components.join(', ')}`);
  await install(components, theme, options);
} else {
  help();
  process.exit(1);
}
