import { APP_NAME } from '../../config'

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8.5" fill="#f2f0f1" />
      <rect x="8" y="15" width="3.6" height="9" rx="1.8" fill="#0b0a0b" />
      <rect x="14.2" y="10" width="3.6" height="14" rx="1.8" fill="#0b0a0b" />
      <rect x="20.4" y="17.5" width="3.6" height="6.5" rx="1.8" fill="#0b0a0b" />
      <circle cx="16" cy="6.6" r="1.9" fill="#b8687d" />
    </svg>
  )
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">{APP_NAME}</span>
    </span>
  )
}
