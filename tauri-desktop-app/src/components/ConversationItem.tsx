/**
 * ConversationItem - 侧边栏历史会话项
 *   - 标题 + 相对时间
 *   - hover 露出删除按钮
 *   - active 项高亮
 */
import clsx from 'clsx';
import { Icon } from './Icon';
import type { Conversation } from '../types/chat';

interface Props {
  conv: Conversation;
  active: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

function formatRelativeTime(ts: number): string {
  const now = Date.now();
  const diff = now - ts;
  const min = Math.floor(diff / 60_000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;

  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} 小时前`;

  const day = Math.floor(hr / 24);
  const d = new Date(ts);
  if (day < 1) return '今天';
  if (day < 2) return '昨天';
  if (day < 7) {
    return ['日', '一', '二', '三', '四', '五', '六'][d.getDay()] + ' ' +
      `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  }
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function ConversationItem({ conv, active, onSelect, onDelete }: Props): JSX.Element {
  return (
    <div
      className={clsx(
        'group relative flex items-center gap-2 px-2.5 py-2 rounded-md cursor-pointer',
        'transition-colors duration-150',
        active ? 'bg-primary-soft text-primary' : 'text-text-primary hover:bg-hover',
      )}
      onClick={onSelect}
    >
      <Icon
        name="menu"
        size={14}
        style={{ color: active ? 'var(--primary)' : 'var(--text-muted)' }}
        className="flex-shrink-0"
      />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{conv.title || '新对话'}</div>
        <div className={clsx('text-xs truncate', active ? 'text-primary/70' : 'text-text-muted')}>
          {formatRelativeTime(conv.updatedAt)}
        </div>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className={clsx(
          'w-6 h-6 rounded flex items-center justify-center flex-shrink-0',
          'opacity-0 group-hover:opacity-100 transition-opacity duration-150',
          active ? 'hover:bg-primary/20 text-primary' : 'hover:bg-active text-text-secondary',
        )}
        title="删除"
      >
        <Icon name="x" size={12} />
      </button>
    </div>
  );
}
