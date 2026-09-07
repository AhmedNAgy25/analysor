import type { ReactNode } from 'react'

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h4 className="mb-0.5 mt-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-text-faint">
      {children}
    </h4>
  )
}
