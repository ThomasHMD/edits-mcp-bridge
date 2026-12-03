#!/usr/bin/env node
// stdio -> HTTP bridge to the local MCP server of the Edits by Instagram Mac app.
// Why: Edits answers with `resultType: "complete"` (a newer MCP response format) but without the
// `ttlMs` / `cacheScope` cache fields that Claude Code then requires, so `tools/list` is refused.
// The bridge strips `resultType` from every response and sends `notifications/tools/list_changed`
// after a navigation tool (the tool list follows the screen: home screen or editor).
//
// Settings (environment variables, or a `.env` file next to this script or in the current folder):
//   EDITS_MCP_TOKEN  required  the token shown in Edits > Settings > Automation
//   EDITS_MCP_URL    optional  default http://127.0.0.1:19501/mcp
// Node 18 or later, no dependency.
import { createInterface } from 'node:readline';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAVIGATION = new Set(['newProject', 'openProject', 'closeProject', 'importMcomp',
  'duplicateProject', 'duplicateViaMcomp', 'deleteProject']);

// Minimal `.env` reader: KEY=value lines, optional quotes, `#` comments. Never overrides a variable already set.
function chargerEnv() {
  const dossiers = [dirname(fileURLToPath(import.meta.url)), process.cwd()];
  for (const d of dossiers) {
    const f = join(d, '.env');
    if (!existsSync(f)) continue;
    for (const ligne of readFileSync(f, 'utf8').split(/\r?\n/)) {
      const t = ligne.trim();
      if (!t || t.startsWith('#') || !t.includes('=')) continue;
      const i = t.indexOf('=');
      const cle = t.slice(0, i).trim().replace(/^export\s+/, '');
      let val = t.slice(i + 1).trim();
      if (val.length >= 2 && val[0] === val[val.length - 1] && '"\''.includes(val[0])) val = val.slice(1, -1);
      if (cle && val && !process.env[cle]) process.env[cle] = val;
    }
  }
}

chargerEnv();
const URL_MCP = process.env.EDITS_MCP_URL || 'http://127.0.0.1:19501/mcp';
const TOKEN = process.env.EDITS_MCP_TOKEN;
if (!TOKEN) {
  process.stderr.write('EDITS_MCP_TOKEN is not set (see README: Edits > Settings > Automation).\n');
  process.exit(1);
}

let sessionId = null;
const ecrire = (o) => process.stdout.write(JSON.stringify(o) + '\n');

function nettoyer(msg) {
  if (msg && msg.result && typeof msg.result === 'object' && 'resultType' in msg.result) {
    delete msg.result.resultType;
  }
  return msg;
}

function lireReponse(texte, type) {
  if (!texte.trim()) return [];
  if (type.includes('text/event-stream')) {
    return texte.split(/\r?\n/).filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trim()).filter(Boolean).map((l) => JSON.parse(l));
  }
  const j = JSON.parse(texte);
  return Array.isArray(j) ? j : [j];
}

async function envoyer(msg) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    Authorization: `Bearer ${TOKEN}`,
  };
  if (sessionId) headers['Mcp-Session-Id'] = sessionId;
  try {
    const r = await fetch(URL_MCP, { method: 'POST', headers, body: JSON.stringify(msg) });
    const sid = r.headers.get('mcp-session-id');
    if (sid) sessionId = sid;
    const texte = await r.text();
    if (!r.ok && msg.id !== undefined) {
      return ecrire({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: `Edits HTTP ${r.status}: ${texte.slice(0, 200)}` } });
    }
    for (const rep of lireReponse(texte, r.headers.get('content-type') || '')) ecrire(nettoyer(rep));
    if (msg.method === 'tools/call' && NAVIGATION.has(msg.params?.name)) {
      ecrire({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' });
    }
  } catch (e) {
    if (msg.id !== undefined) {
      ecrire({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: `Edits unreachable (is the app open, with the Automation server enabled?): ${e.message}` } });
    }
  }
}

const rl = createInterface({ input: process.stdin });
rl.on('line', (l) => {
  if (!l.trim()) return;
  let msg;
  try { msg = JSON.parse(l); } catch { return; }
  envoyer(msg);
});
