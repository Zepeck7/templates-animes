#!/usr/bin/env node
/*
 * Synchro automatique à plusieurs, via GitHub.
 * Chacun lance `npm run synchro` sur son PC :
 *   - dès que tu enregistres un fichier, il est envoyé sur GitHub ;
 *   - toutes les quelques secondes, les modifications des autres arrivent dans ton dossier.
 * Aucune dépendance : il faut juste Node.js (18+) et Git.
 *
 * Réglages (variables d'environnement, facultatives) :
 *   SYNCHRO_INTERVALLE=5   secondes entre deux vérifications de GitHub
 *   SYNCHRO_BRANCHE=main   branche synchronisée
 */
'use strict';
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BRANCH = process.env.SYNCHRO_BRANCHE || 'main';
const POLL_MS = Math.max(2, Number(process.env.SYNCHRO_INTERVALLE) || 5) * 1000;
const QUIET_MS = 1500;               // on attend 1,5 s sans enregistrement avant d'envoyer
const IGNORED = /(^|[\\/])(\.git|node_modules)([\\/]|$)/;
const MARKERS = /^(<{7}|={7}|>{7})( |$)/m;

/* ---------- affichage ---------- */
const tty = process.stdout.isTTY;
const col = (n, s) => (tty ? `\x1b[${n}m${s}\x1b[0m` : s);
const now = () => new Date().toLocaleTimeString('fr-FR');
const log = (icon, msg) => console.log(`${col(90, now())}  ${icon}  ${msg}`);
const list = files => {
  const names = [...new Set(files)].filter(Boolean);
  return names.slice(0, 3).join(', ') + (names.length > 3 ? ` (+${names.length - 3})` : '');
};

/* ---------- git ---------- */
let CRED = [];   // identifiants GitHub CLI si dispo (sans toucher à la config git), sinon ceux de git
function run(cmd, args) {
  return new Promise(resolve => {
    execFile(cmd, args, {
      cwd: ROOT, windowsHide: true, maxBuffer: 32 * 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_EDITOR: 'true', GIT_MERGE_AUTOEDIT: 'no' },
    }, (err, stdout, stderr) => resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, out: String(stdout).replace(/\s+$/, ''), err: String(stderr).trim() }));
  });
}
async function git(args, { net = false, ok = false } = {}) {
  const r = await run('git', net ? [...CRED, ...args] : args);
  if (r.code && !ok) throw new Error(`git ${args[0]} : ${r.err || r.out}`);
  return r;
}
const lines = s => (s ? s.split('\n').map(l => l.trim()).filter(Boolean) : []);
const count = async range => Number((await git(['rev-list', '--count', range])).out) || 0;

async function findGh() {
  const cands = ['gh'];
  if (process.platform === 'win32') cands.push(path.join(process.env.ProgramFiles || 'C:\\Program Files', 'GitHub CLI', 'gh.exe'));
  for (const gh of cands) {
    const r = await run(gh, ['auth', 'status']);
    if (r.code === 0) return gh;
  }
  return null;
}

/* ---------- état local ---------- */
async function changedFiles() {
  // pas de trim ici : le 1er caractère de chaque ligne (" M", "??") compte
  return (await git(['status', '--porcelain', '-uall'])).out.split(/\r?\n/).filter(l => l.length > 3).map(l => l.slice(3).replace(/^.* -> /, '').replace(/^"|"$/g, ''));
}
const unmerged = async () => lines((await git(['diff', '--name-only', '--diff-filter=U'])).out);
const gitPath = async p => path.resolve(ROOT, (await git(['rev-parse', '--git-path', p])).out);
const exists = p => { try { fs.accessSync(p); return true; } catch { return false; } };

/* ---------- conflit : deux personnes ont modifié les mêmes lignes ---------- */
let conflictShown = false;
async function handleConflict() {
  const files = await unmerged();
  for (const f of files) {
    let txt = '';
    try { txt = fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch { /* fichier supprimé */ }
    if (!MARKERS.test(txt)) await git(['add', '--', f]);
  }
  const left = await unmerged();
  if (left.length) {
    if (!conflictShown) {
      conflictShown = true;
      log(col(33, '⚠'), col(33, `Conflit : vous avez modifié les mêmes lignes en même temps dans ${list(left)}.`));
      console.log(`            Ouvre le fichier, cherche ${col(1, '<<<<<<<')}, garde la bonne version, supprime les lignes`);
      console.log(`            ${col(1, '<<<<<<<')}, ${col(1, '=======')} et ${col(1, '>>>>>>>')}, puis enregistre : la synchro repart toute seule.`);
    }
    return false;
  }
  await git(['commit', '-q', '--no-edit']);
  conflictShown = false;
  log(col(32, '✓'), 'Conflit réglé, la synchro reprend.');
  return true;
}
async function inMerge() { return exists(await gitPath('MERGE_HEAD')); }

/* ---------- un tour de synchro ---------- */
let lastEdit = 0, online = false, timer = 0;
async function cycle() {
  if (await inMerge() && !(await handleConflict())) return;

  // 1. mes modifications → un commit (seulement quand j'ai fini d'enregistrer)
  const mine = await changedFiles();
  if (mine.length) {
    if (Date.now() - lastEdit < QUIET_MS) return;
    await git(['add', '-A']);
    await git(['commit', '-q', '-m', `synchro : ${list(mine)}`]);
  }

  // 2. ce qu'il y a sur GitHub
  const f = await git(['fetch', '-q', 'origin', BRANCH], { net: true, ok: true });
  online = !f.code;
  if (f.code) {
    if (!stopping) log(col(33, '⚠'), `GitHub injoignable (${(f.err.split('\n').pop() || 'pas de réponse').slice(0, 120)}). Nouvel essai dans ${POLL_MS / 1000} s.`);
    return;
  }
  const remote = `origin/${BRANCH}`;
  const behind = await count(`HEAD..${remote}`), ahead = await count(`${remote}..HEAD`);

  // 3. je récupère les modifications des autres
  if (behind) {
    const who = [...new Set(lines((await git(['log', '--format=%an', `HEAD..${remote}`])).out))].join(', ');
    const files = lines((await git(['diff', '--name-only', `HEAD...${remote}`])).out);
    const r = await git(['rebase', '-q', '--autostash', remote], { ok: true });
    if (r.code) {
      // mêmes lignes modifiées des deux côtés : on repasse par une fusion classique avec marqueurs de conflit
      await git(['rebase', '--abort'], { ok: true });
      const m = await git(['merge', '--no-edit', '-q', '--autostash', '-m', 'synchro : fusion des modifications', remote], { ok: true });
      if (m.code && !(await handleConflict())) return;
    }
    log(col(36, '↓'), `Reçu de ${col(1, who || 'GitHub')} : ${list(files)}`);
  }

  // 4. j'envoie les miennes
  if (ahead) {
    const sent = lines((await git(['diff', '--name-only', `${remote}...HEAD`])).out);
    const p = await git(['push', '-q', 'origin', `HEAD:${BRANCH}`], { net: true, ok: true });
    if (p.code) { log(col(33, '⚠'), 'Envoi refusé pour l\'instant (quelqu\'un vient d\'envoyer aussi), nouvel essai au prochain tour.'); return; }
    log(col(35, '↑'), `Envoyé : ${list(sent)}`);
  }
}

/* ---------- un seul tour à la fois ---------- */
let running = false, again = false, stopping = false;
async function tick() {
  if (stopping) return;
  if (running) { again = true; return; }
  running = true;
  try {
    do { again = false; await cycle(); } while (again && !stopping);
  } catch (e) {
    log(col(31, '✗'), e.message.split('\n')[0]);
  } finally { running = false; }
}

/* ---------- démarrage ---------- */
(async () => {
  const top = await run('git', ['rev-parse', '--show-toplevel']);
  if (top.code) { console.error('✗ Ce dossier n\'est pas un dépôt git. Clone d\'abord le projet depuis GitHub.'); process.exit(1); }
  const url = await run('git', ['remote', 'get-url', 'origin']);
  if (url.code) { console.error('✗ Aucun dépôt GitHub "origin" n\'est relié à ce dossier.'); process.exit(1); }
  const branch = (await run('git', ['branch', '--show-current'])).out;
  if (branch !== BRANCH) { console.error(`✗ Tu es sur la branche "${branch}". La synchro travaille sur "${BRANCH}" : fais d'abord  git switch ${BRANCH}`); process.exit(1); }
  if (exists(await gitPath('rebase-merge')) || exists(await gitPath('rebase-apply'))) await run('git', ['rebase', '--abort']);

  const gh = await findGh();
  if (gh) CRED = ['-c', 'credential.helper=', '-c', `credential.helper=!'${gh.replace(/\\/g, '/')}' auth git-credential`];
  const me = (await run('git', ['config', 'user.name'])).out || '?';

  console.log('');
  console.log(`  ${col(1, 'Synchro active')}  ${col(90, url.out.replace(/^https:\/\/github\.com\/|\.git$/g, ''))}  ·  branche ${BRANCH}  ·  toi : ${me}`);
  console.log(`  ${col(90, `Tes fichiers enregistrés partent tout seuls, ceux des autres arrivent toutes les ${POLL_MS / 1000} s. Ctrl+C pour arrêter.`)}`);
  console.log('');

  fs.watch(ROOT, { recursive: true }, (ev, file) => {
    if (!file || IGNORED.test(file)) return;
    lastEdit = Date.now();
    clearTimeout(timer);
    timer = setTimeout(tick, QUIET_MS + 50);
  });
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    while (running) await new Promise(r => setTimeout(r, 100));
    console.log(`\n  Synchro arrêtée. ${col(90, 'Relance-la avec  npm run synchro')}`);
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  setInterval(tick, POLL_MS);
  await tick();
  if (online && !conflictShown) log(col(32, '✓'), 'À jour avec GitHub.');
})();
