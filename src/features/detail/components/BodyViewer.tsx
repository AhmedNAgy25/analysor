import { useMemo, useState } from 'react'
import type { NormalizedEntry } from '../../../shared/types/har'
import { formatBytes } from '../../../shared/lib/format'
import { prettyHtml } from '../lib/prettyHtml'
import { cx } from '../../../shared/lib/cx'
import { JsonTree } from './JsonTree'

const BODY_LIMIT = 2_000_000

/**
 * MIME types allowed to render as images. SVG is deliberately excluded and
 * falls back to raw text; the MIME string itself comes from the HAR file.
 */
const IMAGE_MIME_ALLOWLIST = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/bmp',
  'image/x-icon',
])

export function BodyViewer({ e }: { e: NormalizedEntry }) {
  const [mode, setMode] = useState<'auto' | 'raw'>('auto')
  const body = e.bodyText
  const mime = e.mimeType.toLowerCase()

  const parsed = useMemo(() => {
    if (!body) return null
    try {
      return JSON.parse(body) as unknown
    } catch {
      return null
    }
  }, [body])

  const isBase64 = e.encoding === 'base64'
  const isImage =
    mime.startsWith('image/') &&
    isBase64 &&
    IMAGE_MIME_ALLOWLIST.has(mime) &&
    body.length < BODY_LIMIT
  const isHtml = mime.includes('html')
  const showTree = mode === 'auto' && parsed !== null && body.length < BODY_LIMIT
  const pretty = useMemo(
    () => (mode === 'auto' && isHtml && body.length < BODY_LIMIT ? prettyHtml(body) : null),
    [mode, isHtml, body],
  )

  if (!body && !isImage) {
    return <div className="px-2 py-1.5 text-[11px] text-text-faint">Empty response body</div>
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-1 border-b border-border/60 px-1 py-0.5">
        <button
          type="button"
          onClick={() => setMode('auto')}
          className={cx(
            'rounded px-1.5 py-px text-[10.5px]',
            mode === 'auto' ? 'bg-surface-3 text-text' : 'text-text-dim hover:text-text',
          )}
        >
          Auto
        </button>
        <button
          type="button"
          onClick={() => setMode('raw')}
          className={cx(
            'rounded px-1.5 py-px text-[10.5px]',
            mode === 'raw' ? 'bg-surface-3 text-text' : 'text-text-dim hover:text-text',
          )}
        >
          Raw
        </button>
        <span className="ml-auto font-mono text-[10px] text-text-faint">
          {e.mimeType || 'unknown'} · {formatBytes(body.length)}
          {e.encoding ? ` · ${e.encoding}` : ''}
        </span>
        {parsed !== null && body.length < BODY_LIMIT && (
          <span className="font-mono text-[10px] text-text-faint"> · JSON</span>
        )}
      </div>
      <div className="max-h-[46vh] overflow-auto py-1">
        {isImage ? (
          <img src={`data:${e.mimeType};base64,${body}`} alt="response" className="max-h-[40vh] max-w-full object-contain" />
        ) : showTree ? (
          <div className="px-2">
            <JsonTree node={parsed} depth={0} />
          </div>
        ) : pretty ? (
          <pre className="whitespace-pre-wrap break-all px-2 font-mono text-[10.5px] leading-relaxed text-text select-text">
            {pretty}
          </pre>
        ) : (
          <pre className="whitespace-pre-wrap break-all px-2 font-mono text-[10.5px] leading-relaxed text-text select-text">
            {body.length > BODY_LIMIT
              ? `${body.slice(0, BODY_LIMIT)}\n\n… truncated (${formatBytes(body.length)} total)`
              : body}
          </pre>
        )}
      </div>
    </div>
  )
}
