// Simple line icons (decorative; always paired with visible text).
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
type P = { className?: string }
const Svg = ({ className = 'h-6 w-6', children }: P & { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>{children}</svg>
)

export const QuizIcon = (p: P) => <Svg {...p}><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7" /><circle cx="12" cy="16.5" r=".6" fill="currentColor" /></Svg>
export const TrophyIcon = (p: P) => <Svg {...p}><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M9.5 17h5" /></Svg>
export const GiftIcon = (p: P) => <Svg {...p}><rect x="4" y="9" width="16" height="4" rx="1" /><path d="M5.5 13v7h13v-7M12 9v11M12 9c-1.5-3-5-3.5-5-1.25S10 9 12 9Zm0 0c1.5-3 5-3.5 5-1.25S14 9 12 9Z" /></Svg>
export const CameraIcon = (p: P) => <Svg {...p}><path d="M4 8h3l1.5-2h7L17 8h3v11H4V8Z" /><circle cx="12" cy="13.5" r="3.5" /></Svg>
export const MicIcon = (p: P) => <Svg {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" /></Svg>
export const CalendarIcon = (p: P) => <Svg {...p}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></Svg>
export const PinIcon = (p: P) => <Svg {...p}><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11Z" /><circle cx="12" cy="10" r="2.2" /></Svg>
export const WalletIcon = (p: P) => <Svg {...p}><path d="M4 7h14a2 2 0 0 1 2 2v9H6a2 2 0 0 1-2-2V7Zm0 0 11-3v3" /><circle cx="16" cy="13" r="1" fill="currentColor" /></Svg>
export const ShirtIcon = (p: P) => <Svg {...p}><path d="M9 4 4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0Z" /></Svg>
export const LinkIcon = (p: P) => <Svg {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Svg>
export const ChatIcon = (p: P) => <Svg {...p}><path d="M4 19.5 5.3 16A8 8 0 1 1 8 18.7L4 19.5Z" /></Svg>
export const SnowflakeIcon = (p: P) => <Svg {...p}><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2" /></Svg>
