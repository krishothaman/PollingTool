import { useId } from 'react'

type Variant = 'valley' | 'dunes'

function SkyGlow({ id }: { id: string }) {
  return (
    <radialGradient id={`${id}-glow`} cx="50%" cy="72%" r="58%">
      <stop offset="0%" stopColor="#e8a6b6" stopOpacity="0.42" />
      <stop offset="38%" stopColor="#b8687d" stopOpacity="0.16" />
      <stop offset="100%" stopColor="#b8687d" stopOpacity="0" />
    </radialGradient>
  )
}

export function HillsBack({ variant = 'valley', className = '' }: { variant?: Variant; className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 1600 700"
      preserveAspectRatio="xMidYMax slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <SkyGlow id={id} />
        <linearGradient id={`${id}-far`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={variant === 'dunes' ? '#6e4c58' : '#57475a'} />
          <stop offset="100%" stopColor={variant === 'dunes' ? '#3b2832' : '#2f2632'} />
        </linearGradient>
        <linearGradient id={`${id}-mid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={variant === 'dunes' ? '#9a6772' : '#3d2c39'} />
          <stop offset="100%" stopColor={variant === 'dunes' ? '#4a2f3a' : '#1f161d'} />
        </linearGradient>
        <linearGradient id={`${id}-near`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={variant === 'dunes' ? '#c08a8c' : '#2a1b23'} />
          <stop offset="55%" stopColor={variant === 'dunes' ? '#6f4552' : '#160f14'} />
          <stop offset="100%" stopColor={variant === 'dunes' ? '#2a1a22' : '#0b080a'} />
        </linearGradient>
        <linearGradient id={`${id}-mist`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f3dfe4" stopOpacity="0" />
          <stop offset="50%" stopColor="#f3dfe4" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#f3dfe4" stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-5%" y="-20%" width="110%" height="140%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        <filter id={`${id}-haze`} x="-10%" y="-50%" width="120%" height="200%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </defs>

      <rect width="1600" height="700" fill={`url(#${id}-glow)`} />

      {variant === 'valley' ? (
        <>
          <path
            d="M0 455 C 170 418, 310 398, 470 428 S 770 474, 910 442 S 1190 380, 1350 408 S 1545 452, 1600 432 L1600 700 L0 700 Z"
            fill={`url(#${id}-far)`}
            opacity="0.9"
            filter={`url(#${id}-soft)`}
          />
          <rect x="0" y="418" width="1600" height="110" fill={`url(#${id}-mist)`} filter={`url(#${id}-haze)`} />
          <path
            d="M0 520 C 150 470, 330 455, 490 490 S 770 560, 950 520 S 1240 448, 1410 480 S 1565 522, 1600 506 L1600 700 L0 700 Z"
            fill={`url(#${id}-mid)`}
          />
          <path
            d="M0 520 C 150 470, 330 455, 490 490 S 770 560, 950 520 S 1240 448, 1410 480 S 1565 522, 1600 506"
            fill="none"
            stroke="#e8a6b6"
            strokeOpacity="0.16"
            strokeWidth="1.4"
          />
          <path
            d="M0 604 C 210 548, 390 540, 570 576 S 910 642, 1090 602 S 1390 540, 1600 580 L1600 700 L0 700 Z"
            fill={`url(#${id}-near)`}
          />
        </>
      ) : (
        <>
          <path
            d="M0 470 C 220 430, 420 420, 640 452 S 1040 500, 1240 462 S 1500 430, 1600 446 L1600 700 L0 700 Z"
            fill={`url(#${id}-far)`}
            opacity="0.85"
            filter={`url(#${id}-soft)`}
          />
          <rect x="0" y="430" width="1600" height="120" fill={`url(#${id}-mist)`} filter={`url(#${id}-haze)`} />
          <path
            d="M0 560 C 260 470, 520 468, 760 528 S 1180 610, 1380 548 S 1560 500, 1600 512 L1600 700 L0 700 Z"
            fill={`url(#${id}-mid)`}
          />
          <path
            d="M0 560 C 260 470, 520 468, 760 528 S 1180 610, 1380 548 S 1560 500, 1600 512"
            fill="none"
            stroke="#f3cfd6"
            strokeOpacity="0.28"
            strokeWidth="1.6"
          />
          <path
            d="M-40 640 C 240 560, 520 572, 820 626 S 1300 690, 1640 600 L1640 700 L-40 700 Z"
            fill={`url(#${id}-near)`}
          />
          <path
            d="M-40 640 C 240 560, 520 572, 820 626 S 1300 690, 1640 600"
            fill="none"
            stroke="#f7d9df"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
        </>
      )}
    </svg>
  )
}

const BACK_EDGE = 'M0 430 C 180 384, 360 372, 540 404 S 900 462, 1080 418 S 1400 362, 1600 392'
const MID_EDGE = 'M0 528 C 220 470, 420 462, 640 500 S 1040 570, 1240 524 S 1500 474, 1600 494'
const FRONT_EDGE = 'M-20 622 C 260 566, 520 572, 800 606 S 1300 652, 1620 592'

const RIDGES = {
  backEdge: BACK_EDGE,
  back: `${BACK_EDGE} L1600 700 L0 700 Z`,
  midEdge: MID_EDGE,
  mid: `${MID_EDGE} L1600 700 L0 700 Z`,
  frontEdge: FRONT_EDGE,
  front: `${FRONT_EDGE} L1620 700 L-20 700 Z`,
}

export function Foliage({ className = '', viewBox = '0 0 1600 700' }: { className?: string; viewBox?: string }) {
  const id = useId().replace(/:/g, '')

  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox={viewBox}
      preserveAspectRatio="xMidYMax slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={`${id}-r1`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7a4d5d" />
          <stop offset="60%" stopColor="#4a2d3a" />
          <stop offset="100%" stopColor="#2a1820" />
        </linearGradient>
        <linearGradient id={`${id}-r2`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#9a5d70" />
          <stop offset="35%" stopColor="#5c3343" />
          <stop offset="100%" stopColor="#1c0f15" />
        </linearGradient>
        <linearGradient id={`${id}-r3`} gradientUnits="userSpaceOnUse" x1="0" y1="566" x2="0" y2="660">
          <stop offset="0%" stopColor="#2e1a22" />
          <stop offset="45%" stopColor="#100a0d" />
          <stop offset="100%" stopColor="#030303" />
        </linearGradient>
        <linearGradient id={`${id}-mist`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f3dfe4" stopOpacity="0" />
          <stop offset="55%" stopColor="#f3dfe4" stopOpacity="0.11" />
          <stop offset="100%" stopColor="#f3dfe4" stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}-haze`} x="-10%" y="-60%" width="120%" height="220%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <path d={RIDGES.back} fill={`url(#${id}-r1)`} />
      <path d={RIDGES.backEdge} fill="none" stroke="#f0c4cf" strokeOpacity="0.22" strokeWidth="1.4" />
      <rect x="0" y="470" width="1600" height="120" fill={`url(#${id}-mist)`} filter={`url(#${id}-haze)`} />
      <path d={RIDGES.mid} fill={`url(#${id}-r2)`} />
      <path d={RIDGES.midEdge} fill="none" stroke="#f6d3db" strokeOpacity="0.3" strokeWidth="1.3" />
      <rect
        x="0"
        y="560"
        width="1600"
        height="100"
        fill={`url(#${id}-mist)`}
        filter={`url(#${id}-haze)`}
        opacity="0.7"
      />
      <path d={RIDGES.front} fill={`url(#${id}-r3)`} />
      <path d={RIDGES.frontEdge} fill="none" stroke="#e8a6b6" strokeOpacity="0.16" strokeWidth="1.1" />
      <rect x="0" y="672" width="1600" height="28" fill="#030303" />
    </svg>
  )
}
