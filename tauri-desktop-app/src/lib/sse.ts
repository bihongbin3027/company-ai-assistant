/**
 * SSE 客户端: 用 fetch + ReadableStream 解析 Server-Sent Events。
 * 因为 Tauri WebView 内 EventSource 不支持 POST, 而我们 /chat/stream 是 POST。
 */
import type { StreamEvent } from '../types/chat';

export async function* streamChat(
  url: string,
  body: unknown,
  token: string | null,
  signal?: AbortSignal,
): AsyncGenerator<StreamEvent> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // SSE 事件以 \n\n 分隔
    let sepIdx: number;
    while ((sepIdx = buffer.indexOf('\n\n')) !== -1) {
      const rawEvent = buffer.slice(0, sepIdx);
      buffer = buffer.slice(sepIdx + 2);

      const dataLines = rawEvent
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trim());

      if (dataLines.length === 0) continue;
      const data = dataLines.join('\n');

      try {
        const parsed = JSON.parse(data) as StreamEvent;
        yield parsed;
      } catch {
        // 忽略非 JSON 行 (如注释 / 心跳)
      }
    }
  }
}
