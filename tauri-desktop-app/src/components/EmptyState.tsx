/**
 * EmptyState - 首屏欢迎页 (ChatGPT / Kimi 风格)
 *   - 渐变大标题
 *   - 4 个示例提示卡 (2x2 网格)
 */
import clsx from 'clsx';
import { Icon, type IconName } from './Icon';

interface Sample {
  icon: IconName;
  title: string;
  desc: string;
}

interface Props {
  username?: string | null;
  samples: Sample[];
  onSelect: (text: string) => void;
}

export function EmptyState({ username, samples, onSelect }: Props): JSX.Element {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 animate-fade-in">
      {/* 大 Logo */}
      <div className="w-14 h-14 rounded-2xl bg-gradient-brand flex items-center justify-center shadow-lg mb-6">
        <Icon name="sparkles" size={28} color="white" />
      </div>

      {/* 欢迎语 */}
      <h1 className="text-3xl font-semibold tracking-tight text-gradient mb-2">
        {username ? `你好, ${username}` : '你好, 欢迎使用'}
      </h1>
      <p className="text-[15px] text-text-secondary mb-12 max-w-md text-center">
        我是企业 AI 助手, 可以帮你查员工资料、查公司制度, 或者回答一般问题。
      </p>

      {/* 示例提示卡 */}
      <div className="grid grid-cols-2 gap-3 w-full max-w-[640px]">
        {samples.map((s, i) => (
          <button
            key={i}
            onClick={() => onSelect(s.desc)}
            className={clsx(
              'flex items-start gap-3 p-3.5 bg-elevated border border-border rounded-lg text-left',
              'transition-all duration-200 hover:border-primary hover:shadow-md hover:-translate-y-0.5',
              'animate-fade-in',
            )}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="w-8 h-8 rounded-md bg-primary-soft text-primary flex items-center justify-center flex-shrink-0">
              <Icon name={s.icon} size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold mb-0.5">{s.title}</div>
              <div className="text-xs text-text-muted leading-snug line-clamp-2">
                {s.desc}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
