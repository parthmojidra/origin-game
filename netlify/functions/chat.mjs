// Netlify Function: the "Ask Parth" AI chat for Origin. Served at /api/chat.
// Set ANTHROPIC_API_KEY in Netlify > Site settings > Environment variables. The key stays on the server:
// the game in the browser only ever talks to this function.
const MODEL = process.env.ORIGIN_CHAT_MODEL || 'claude-haiku-5-5';

export default async (req) => {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  if (req.method === 'GET') return json({ ok: !!process.env.ANTHROPIC_API_KEY });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'Chat is not configured' }, 503);
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Bad JSON' }, 400); }
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  if (!messages.length || messages[messages.length - 1].role !== 'user') return json({ error: 'Last message must be from the user' }, 400);
  while (messages[0].role !== 'user') messages.shift();
  const system = typeof body.system === 'string' ? body.system.slice(0, 6000) : '';
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: 600, system, messages }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: data?.error?.message || 'Upstream error' }, 502);
  const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  return json({ text });
};

export const config = { path: '/api/chat' };
