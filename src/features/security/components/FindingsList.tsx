import { CheckCircle2 } from 'lucide-react'
import type { SecurityAuditResult, SecuritySeverity } from '../lib'

interface FindingsListProps {
  audit: SecurityAuditResult
}

const SEVERITY_CLASS: Record<SecuritySeverity, string> = {
  high: 'border-err/40 bg-err/15 text-err',
  medium: 'border-warn/40 bg-warn/15 text-warn',
  low: 'border-border bg-surface-3 text-text-dim',
}

export function FindingsList({ audit }: FindingsListProps) {
  if (audit.totalFindings === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
        <span className="flex items-center gap-1.5 text-ok font-semibold text-sm">
          <CheckCircle2 className="h-4 w-4 text-ok" /> No sensitive credentials detected
        </span>
        <p className="text-xs text-text-dim max-w-sm">
          This HAR capture is sanitized and clean of authorization headers, tokens, and passwords.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-medium text-text-faint uppercase tracking-wider mb-1">
        Detected Secrets ({audit.totalFindings}, {audit.highSeverityCount} high severity)
      </span>
      <div className="flex flex-col rounded border border-border divide-y divide-border/60 overflow-hidden">
        {audit.findings.slice(0, 100).map((f, i) => (
          <div
            key={i}
            className="flex items-center gap-2 px-2.5 py-1.5 text-xs bg-surface hover:bg-surface-2 transition-colors"
          >
            <span
              className={`w-14 shrink-0 rounded border px-1.5 py-0.5 text-center text-[10px] font-semibold uppercase ${SEVERITY_CLASS[f.severity]}`}
            >
              {f.severity}
            </span>
            <span className="shrink-0 rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[10px] text-text-dim border border-border">
              {f.location}
            </span>
            <span className="font-mono text-[11px] font-semibold text-accent shrink-0">
              {f.name}
            </span>
            <span className="font-mono text-[10.5px] text-text-faint shrink-0 max-w-[140px] truncate">
              {f.valueSnippet}
            </span>
            {f.occurrences > 1 && (
              <span
                className="font-mono text-[10.5px] text-text-dim shrink-0"
                title={`Seen ${f.occurrences} times in this capture`}
              >
                ×{f.occurrences}
              </span>
            )}
            <span className="ml-auto font-mono text-[10.5px] text-text-dim truncate max-w-[200px]" dir="ltr">
              {f.url}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
