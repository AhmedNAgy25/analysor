import { formatClock } from '../../../shared/lib/format'

export function getOpcodeLabel(opcode: number): string {
  switch (opcode) {
    case 0:
      return 'Continuation'
    case 1:
      return 'Text'
    case 2:
      return 'Binary'
    case 8:
      return 'Close'
    case 9:
      return 'Ping'
    case 10:
      return 'Pong'
    default:
      return `Opcode ${opcode}`
  }
}

export function formatFrameTime(time: number, reqStart: number): string {
  if (!time) return '-'
  const epochMs = time > 1e11 ? time : time > 1e8 ? time * 1000 : null
  if (epochMs) {
    const delta = reqStart > 0 ? epochMs - reqStart : null
    if (delta !== null && delta >= 0) {
      return `+${(delta / 1000).toFixed(3)}s`
    }
    return formatClock(epochMs)
  }
  return `+${time.toFixed(2)}ms`
}
