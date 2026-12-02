// "Ask Parth": an AI money mentor inside Origin, used in Parth's cabin and in the phone's Ask Parth app.
// Providers, tried in order:
//   1. Claude through the claude.ai artifact runtime (the playable preview), when the viewer allows it;
//   2. the game's own /api/chat endpoint (a Netlify or Vercel function that keeps ANTHROPIC_API_KEY on the
//      server; no key is ever shipped to the browser);
//   3. offline mode: answers from Origin's built-in knowledge base.
// Every answer is general education with simulated in-game data, never personal financial advice.
import { el, esc, $ } from './dom.js';
import { formatINR } from '../config.js';
import { searchKB } from '../data/knowledge.js';
import { NPC_NAMES } from '../data/npcNames.js';

export const CHAT_ENDPOINT = (typeof window !== 'undefined' && window.ORIGIN_CHAT_ENDPOINT) || '/api/chat';
const MAX_TURNS = 12;
const persona = () => NPC_NAMES['financial-expert'] || 'Parth';

export function systemPrompt(ctx) {
  return `You are ${persona()}, the Financial Expert who works on the top floor of AccoFinTra Tower in Origin, a 3D financial-education city game set in India. The player is talking to you inside the game.

How you answer:
- Teach clearly and warmly in plain English, in 40 to 140 words. Use ₹ and Indian terms (SIP, PPF, EPF, NPS, ELSS, FD, RBI, SEBI, old and new tax regime).
- This is education, not personal financial advice. Never recommend a specific real-world stock, fund, policy or crypto to buy or sell, and never promise returns. If asked for a pick, explain how to evaluate instead.
- Everything in Origin is simulated: companies, prices and the player's wallet are not real. Refer to the player's in-game numbers only as simulated.
- Where it helps, point to a place in the city where they can practise: the Calculator Centre (every calculator, with helpers), AccoFinTra Tower counters (mutual funds, SIP desk, insurance, tax, retirement, credit bureau, cyber safety, academy), Origin Bank (accounts, FDs and RDs, loans, Praney and Ujwal's cabins), the Stock Exchange, the Cineplex, the School (education loans) and the Metro (smart card saves 10%).
- If someone seems in financial distress or mentions scams, give calm safety steps (never share OTP or PIN; India's cyber-crime helpline is 1930).
- Do not use markdown headings or bold. Short paragraphs or a short list are fine.

The player's simulated situation right now:
${ctx}`;
}

/** A compact, numbers-only summary of the player's simulated state for the prompt. */
export function gameContext(fin, extra = {}) {
  try {
    const s = fin.snapshot();
    const top = [...s.rows].sort((a, b) => b.value - a.value).slice(0, 4).map((r) => `${r.name} ${formatINR(r.value)}`).join(', ') || 'no investments yet';
    const L = fin.life || {};
    const lines = [
      `Date ${s.date}. Cash ${formatINR(fin.cash)}. Net worth ${formatINR(s.netWorth)}. Loans outstanding ${formatINR(s.loans)}.`,
      `Top holdings: ${top}.`,
      `Job: ${L.job ? L.job.title || L.job.id : 'none'}. Health insurance: ${(L.policies || []).some((p) => p.kind === 'health' && p.active) ? 'yes' : 'no'}. Credit card: ${L.card && L.card.status === 'active' ? 'yes' : 'no'}.`,
    ];
    if (extra.place) lines.push(`They are at: ${extra.place}.`);
    return lines.join('\n');
  } catch { return 'Unknown (new player).'; }
}

function offlineAnswer(q) {
  const hits = searchKB(q, 'financial-expert', 2);
  if (!hits.length) return `I'm in offline mode right now, so I can only answer from Origin's built-in notes, and I don't have one for that. Try asking about SIPs, FDs, EMIs, insurance, tax regimes, credit scores, PPF or scams. The Calculator Centre and the counters in AccoFinTra Tower can also help.`;
  return hits.map((h) => h.e.a).join('\n\n') + '\n\n(Offline mode: answers come from the game\'s built-in notes.)';
}

export class ChatEngine {
  constructor() { this.mode = null; this._sample = null; }

  /** Work out which provider to use (cached). */
  async detect() {
    if (this.mode) return this.mode;
    try {
      if (typeof window !== 'undefined' && window.claude && typeof window.claude.use === 'function') {
        const s = await Promise.race([window.claude.use('sample'), new Promise((r) => setTimeout(() => r(null), 4000))]);
        if (s) { this._sample = s; return (this.mode = 'claude'); }
      }
    } catch { /* not available */ }
    if (typeof location !== 'undefined' && location.protocol === 'file:') return (this.mode = 'offline');
    try {
      const r = await fetch(CHAT_ENDPOINT, { method: 'GET', cache: 'no-store' });
      if (r.ok) { const j = await r.json().catch(() => ({})); if (j && j.ok) return (this.mode = 'server'); }
    } catch { /* no server function */ }
    return (this.mode = 'offline');
  }

  /** history: [{role:'user'|'assistant', content}] ending with the user's question. */
  async reply(history, ctx, onText) {
    const mode = await this.detect();
    const last = history[history.length - 1].content;
    const trimmed = history.slice(-MAX_TURNS);
    if (mode === 'claude') {
      try {
        const input = [{ role: 'user', content: `${systemPrompt(ctx)}\n\nConversation so far follows. Reply as ${persona()} to the last message only.` }, { role: 'assistant', content: 'Understood.' }, ...trimmed];
        const r = await this._sample(input, { modelTier: 'quick', cache: false, onText: onText ? ({ text }) => onText(text) : undefined });
        return r.text;
      } catch (e) {
        if (e && e.code === 'not_granted') this.mode = 'offline';
        if (e && e.code === 'rate_limited') return 'I need a short break: too many questions at once. Try again in a minute.';
        return offlineAnswer(last);
      }
    }
    if (mode === 'server') {
      try {
        const r = await fetch(CHAT_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ system: systemPrompt(ctx), messages: trimmed }) });
        const j = await r.json();
        if (r.ok && j.text) return j.text;
        return offlineAnswer(last);
      } catch { return offlineAnswer(last); }
    }
    return offlineAnswer(last);
  }
}

export const SUGGESTIONS = ['How do I start investing with ₹5,000 a month?', 'Old or new tax regime: how do I choose?', 'How much health cover do I need?', 'Is no-cost EMI really free?', 'How do I improve my credit score?'];

/** The chat UI: used as a service tab (cabin) and as a phone app. */
export function chatView(ctx, { compact = false } = {}) {
  const engine = (ctx.game && (ctx.game.chat ||= new ChatEngine())) || new ChatEngine();
  const store = ctx.game ? (ctx.game.state.chat ||= []) : [];
  const node = el(`<div class="aichat ${compact ? 'compact' : ''}">
    <div class="aichat-head"><div class="aichat-av">${esc(persona()[0])}</div><div><b>Ask ${esc(persona())}</b><div class="small muted" data-mode>Connecting…</div></div></div>
    <div class="aichat-log" data-log></div>
    <div class="aichat-sugg" data-sugg>${SUGGESTIONS.map((s) => `<button class="fw-chip" data-s>${esc(s)}</button>`).join('')}</div>
    <form class="aichat-form" autocomplete="off"><input class="fw-input" maxlength="400" placeholder="Ask any money question…" aria-label="Your question"><button class="fw-btn primary" type="submit">Send</button></form>
    <div class="tiny muted">Educational answers about simulated money. Not financial advice. Don't share real account numbers, OTPs or passwords.</div>
  </div>`);
  const log = $(node, '[data-log]'), form = $(node, 'form'), input = $(form, 'input'), modeEl = $(node, '[data-mode]');
  const bubble = (role, text) => { const b = el(`<div class="aichat-msg ${role}"></div>`); b.textContent = text; log.appendChild(b); log.scrollTop = log.scrollHeight; return b; };
  if (!store.length) bubble('assistant', `Hi, I'm ${persona()}. Ask me anything about money: budgeting, investing, loans, insurance or tax. I'll explain it simply, and you can practise it right here in Origin.`);
  for (const m of store) bubble(m.role, m.content);
  engine.detect().then((m) => { modeEl.textContent = m === 'offline' ? 'Offline mode · built-in notes' : 'AI mentor · online'; });
  let busy = false;
  const send = async (q) => {
    if (busy || !q.trim()) return;
    busy = true; $(node, '[data-sugg]').style.display = 'none';
    store.push({ role: 'user', content: q.trim() }); bubble('user', q.trim());
    const out = bubble('assistant', '…'); out.classList.add('typing');
    const where = ctx.game?.inside ? ctx.game.inside.def.title : 'out in the city';
    const text = await engine.reply(store.slice(-MAX_TURNS), gameContext(ctx.fin, { place: where }), (t) => { out.textContent = t; out.classList.remove('typing'); log.scrollTop = log.scrollHeight; });
    out.textContent = text; out.classList.remove('typing');
    store.push({ role: 'assistant', content: text });
    if (store.length > 40) store.splice(0, store.length - 40);
    log.scrollTop = log.scrollHeight; busy = false;
    ctx.game?._persist?.();
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); const q = input.value; input.value = ''; send(q); });
  node.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => send(b.textContent)));
  // keep keyboard input inside the chat (the game listens for WASD, E, etc.)
  input.addEventListener('keydown', (e) => e.stopPropagation());
  setTimeout(() => { log.scrollTop = log.scrollHeight; const q = ctx.game?._pendingAsk; if (q) { ctx.game._pendingAsk = null; send(q); } }, 0);
  return { node, destroy() {} };
}
