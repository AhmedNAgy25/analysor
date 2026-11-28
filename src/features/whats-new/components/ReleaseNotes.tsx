import { parseInline, type Release } from '../lib/releaseNotes'

const TITLE_CLASS: Record<string, string> = {
  Added: 'text-ok',
  Changed: 'text-accent',
  Fixed: 'text-purple',
  Removed: 'text-warn',
  Deprecated: 'text-warn',
  Security: 'text-err',
}

function Note({ text }: { text: string }) {
  return parseInline(text).map((span, i) => {
    if (span.kind === 'code') {
      return (
        <code key={i} className="rounded bg-surface-3 px-1 py-px font-mono text-[11px] text-text">
          {span.text}
        </code>
      )
    }
    if (span.kind === 'strong') return <strong key={i} className="font-semibold text-text">{span.text}</strong>
    return span.text
  })
}

export function ReleaseNotes({ release }: { release: Release }) {
  return (
    <section className="flex flex-col gap-4 px-5 py-4" aria-label={`Version ${release.version}`}>
      <div className="flex items-baseline gap-2.5">
        <h3 className="font-mono text-lg font-bold tracking-tight text-text">{release.version}</h3>
        <time dateTime={release.date} className="font-mono text-[11px] text-text-faint">{release.date}</time>
      </div>
      {release.groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-1.5">
          {group.title && (
            <h4 className={`text-[11px] font-semibold uppercase tracking-wider ${TITLE_CLASS[group.title] ?? 'text-text-dim'}`}>
              {group.title}
            </h4>
          )}
          <ul className="flex list-disc flex-col gap-1.5 pl-4 text-xs leading-relaxed text-text-dim marker:text-text-faint">
            {group.items.map((item) => (
              <li key={item}><Note text={item} /></li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
