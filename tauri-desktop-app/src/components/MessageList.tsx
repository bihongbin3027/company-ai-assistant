import type { Message, ToolCallBlock } from '../types/chat';

interface Props {
  messages: Message[];
}

/** 工具状态卡片: pending/running=灰, success=绿, error=红 */
function ToolCallCard({ block }: { block: ToolCallBlock }): JSX.Element {
  const palette: Record<ToolCallBlock['status'], { bg: string; border: string; label: string }> = {
    pending: { bg: '#f6f8fa', border: '#d0d7de', label: '准备调用...' },
    running: { bg: '#f6f8fa', border: '#d0d7de', label: `正在调用 ${block.name}...` },
    success: { bg: '#dafbe1', border: '#1a7f37', label: `${block.name} 调用成功` },
    error: { bg: '#ffebe9', border: '#cf222e', label: `${block.name} 调用失败` },
  };
  const p = palette[block.status];

  return (
    <div style={{
      margin: '4px 0',
      padding: '8px 12px',
      background: p.bg,
      border: `1px solid ${p.border}`,
      borderRadius: 6,
      fontSize: 12,
    }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>🔧 {p.label}</div>
      {Object.keys(block.args).length > 0 && (
        <div style={{ color: '#656d76', marginBottom: 4 }}>
          参数: <code>{JSON.stringify(block.args)}</code>
        </div>
      )}
      {block.result && (
        <pre style={{
          margin: 0, padding: 6,
          background: 'rgba(255,255,255,0.6)',
          borderRadius: 4,
          whiteSpace: 'pre-wrap', wordBreak: 'break-word',
          maxHeight: 200, overflow: 'auto',
        }}>
          {block.result}
        </pre>
      )}
    </div>
  );
}

export function MessageList({ messages }: Props): JSX.Element {
  if (messages.length === 0) {
    return (
      <div style={{ textAlign: 'center', color: '#656d76', padding: 32 }}>
        开始一段对话吧 👋
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {messages.map((m) => {
        if (m.role === 'user') {
          return (
            <div key={m.id} style={{ alignSelf: 'flex-end', maxWidth: '70%' }}>
              <div style={{
                padding: '10px 14px',
                background: '#0969da', color: '#fff',
                borderRadius: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
              }}>
                {m.content}
              </div>
            </div>
          );
        }

        // assistant
        return (
          <div key={m.id} style={{ alignSelf: 'flex-start', maxWidth: '80%' }}>
            {m.toolCalls.map((tc) => (
              <ToolCallCard key={tc.id} block={tc} />
            ))}
            {m.content && (
              <div style={{
                padding: '10px 14px',
                background: '#fff',
                border: '1px solid #d0d7de',
                borderRadius: 12,
                whiteSpace: 'pre-wrap', wordBreak: 'break-word',
              }}>
                {m.content}
                {m.streaming && <span style={{ opacity: 0.5 }}>▍</span>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
