import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react'
import { useToastStore, type ToastVariant } from '../../lib/toast'
import { cx } from '../../lib/cx'

const icons: Record<ToastVariant, React.FC<any>> = {
  success: CheckCircle,
  error: AlertCircle,
  info: Info,
  warning: AlertTriangle,
}

const styles: Record<ToastVariant, string> = {
  success: 'border-l-ok bg-surface text-text',
  error: 'border-l-err bg-surface text-text',
  warning: 'border-l-warn bg-surface text-text',
  info: 'border-l-accent bg-surface text-text',
}

const iconStyles: Record<ToastVariant, string> = {
  success: 'text-ok',
  error: 'text-err',
  warning: 'text-warn',
  info: 'text-accent',
}

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts)
  const remove = useToastStore((s) => s.remove)

  if (toasts.length === 0) return null

  return (
    <div
      className="fixed bottom-4 right-4 z-[100] flex flex-col-reverse gap-2 pointer-events-none"
      role="region"
      aria-label="Notifications"
    >
      {toasts.map((toast) => {
        const Icon = icons[toast.variant]
        return (
          <div
            key={toast.id}
            role="alert"
            aria-live="polite"
            className={cx(
              'pointer-events-auto flex items-center justify-between gap-3 overflow-hidden rounded shadow-lg border border-border border-l-4 w-[300px] p-3 animate-slideInRight',
              styles[toast.variant]
            )}
          >
            <Icon className={cx('h-4 w-4 shrink-0', iconStyles[toast.variant])} />
            <span className="flex-1 text-[13px]">{toast.message}</span>
            <button
              type="button"
              onClick={() => remove(toast.id)}
              className="shrink-0 rounded p-1 text-text-dim hover:bg-surface-3 hover:text-text transition-colors"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
