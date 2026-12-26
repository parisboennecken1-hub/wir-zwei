import type { ReactNode } from 'react'
import type { Slot } from '../lib/types'

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)
export const SunIcon = () => <Icon><circle cx="12" cy="12" r="4" /><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1 1M17.4 17.4l1 1M5.6 18.4l1-1M17.4 6.6l1-1" /></Icon>
export const HeartIcon = () => <Icon><path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20Z" /></Icon>
export const SlidersIcon = () => <Icon><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></Icon>
export const BackIcon = () => <Icon><path d="m14.5 5-7 7 7 7" /></Icon>
export const CheckIcon = () => <Icon><path d="m5 12.5 4.5 4.5L19 7.5" /></Icon>

const slotPaths: Record<Slot, ReactNode> = {
  1: <><path d="M3 9h10.5a2.75 2.75 0 1 0-2.6-3.6" /><path d="M3 13.5h15a2.6 2.6 0 1 1-2.5 3.4" /><path d="M3 18h7" /></>,
  2: <><circle cx="12" cy="5" r="2" /><path d="M12 9v5M12 10.5 5.5 14M12 10.5l6.5 3.5M12 14c-3 0-6 1.8-7.5 5H19.5C18 15.8 15 14 12 14Z" /></>,
  3: <><path d="M7 7v10M4 9.5v5M17 7v10M20 9.5v5M7 12h10" /></>,
}
export const SlotIcon = ({ slot }: { slot: Slot }) => <Icon>{slotPaths[slot]}</Icon>
