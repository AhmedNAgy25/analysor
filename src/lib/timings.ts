export const TIMING_SEGMENTS = [
  { key: 'blocked', label: 'Blocked', color: 'var(--color-timing-blocked)' },
  { key: 'dns', label: 'DNS', color: 'var(--color-timing-dns)' },
  { key: 'ssl', label: 'SSL', color: 'var(--color-timing-ssl)' },
  { key: 'connect', label: 'Connect', color: 'var(--color-timing-connect)' },
  { key: 'send', label: 'Send', color: 'var(--color-timing-send)' },
  { key: 'wait', label: 'Wait', color: 'var(--color-timing-wait)' },
  { key: 'receive', label: 'Receive', color: 'var(--color-timing-receive)' },
] as const

export type TimingKey = (typeof TIMING_SEGMENTS)[number]['key']
