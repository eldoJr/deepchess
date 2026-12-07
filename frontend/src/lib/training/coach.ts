const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

interface CoachRequest {
  fen: string;
  question: string;
  token: string | null;
  signal: AbortSignal;
  onText: (text: string) => void;
}

/** Streams the coach's answer (SSE `data: {"content"}` lines) and reports the text so far. */
export async function streamCoach({ fen, question, token, signal, onText }: CoachRequest): Promise<void> {
  const res = await fetch(`${API}/chat`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ fen, messages: [{ role: 'user', content: question }] }),
  });
  if (!res.ok || !res.body) throw new Error(res.status === 401 ? 'Sign in to ask the coach.' : 'The coach is unavailable.');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') return;
      try {
        const parsed: unknown = JSON.parse(payload);
        if (typeof parsed === 'object' && parsed !== null && 'content' in parsed && typeof parsed.content === 'string') {
          text += parsed.content;
          onText(text);
        }
      } catch {
        /* ignore partial or non-JSON lines */
      }
    }
  }
}
