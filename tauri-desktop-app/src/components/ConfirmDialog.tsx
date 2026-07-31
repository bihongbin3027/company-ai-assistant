/**
 * ConfirmDialog - 通用确认弹窗
 *   风格: 毛玻璃 + 渐变按钮, 跟 LoginModal 一致
 *   variant: 'default' (品牌色) | 'danger' (红色, 用于删除等破坏性操作)
 */
import { useEffect } from 'react';
import clsx from 'clsx';
import { Icon, type IconName } from './Icon';

interface Props {
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'default' | 'danger';
  icon?: IconName;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmText = '确认',
  cancelText = '取消',
  variant = 'default',
  icon,
  onConfirm,
  onCancel,
}: Props): JSX.Element | null {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onCancel();
      if (e.key === 'Enter') onConfirm();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel, onConfirm]);

  if (!open) return null;

  const iconName: IconName = icon ?? (variant === 'danger' ? 'x' : 'sparkles');
  const iconBg = variant === 'danger' ? 'bg-danger-soft' : 'bg-primary-soft';
  const iconColor = variant === 'danger' ? 'text-danger' : 'text-primary';
  const confirmBtn = variant === 'danger'
    ? 'bg-danger text-white hover:opacity-90 shadow-sm'
    : 'btn-brand';

  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 z-[100] bg-text-primary/50 backdrop-blur-md flex items-center justify-center animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-[400px] p-6 bg-elevated rounded-2xl shadow-xl animate-fade-in"
      >
        {/* 关闭按钮 - 卡片右上角内侧 */}
        <button
          type="button"
          onClick={onCancel}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-elevated border border-border shadow-sm flex items-center justify-center text-text-muted transition-all duration-200 hover:bg-hover hover:text-text-primary"
        >
          <Icon name="x" size={14} />
        </button>

        {/* 图标 + 标题 */}
        <div className="flex flex-col items-center mb-5">
          <div
            className={clsx(
              'w-12 h-12 rounded-full flex items-center justify-center mb-4',
              iconBg,
              iconColor,
            )}
          >
            <Icon name={iconName} size={22} />
          </div>
          <h2 className="text-lg font-semibold tracking-tight mb-1.5">{title}</h2>
          <p className="text-sm text-text-secondary text-center leading-relaxed">
            {message}
          </p>
        </div>

        {/* 按钮组 */}
        <div className="flex gap-2 mt-6">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 bg-app border border-border text-text-primary rounded-md text-sm font-medium transition-all duration-200 hover:bg-hover"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={clsx(
              'flex-1 py-2.5 px-4 rounded-md text-sm font-medium transition-all duration-200',
              confirmBtn,
            )}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
