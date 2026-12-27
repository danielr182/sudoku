const PATHS = {
  home: 'M3 11 12 3l9 8M5.5 9.5V20h13V9.5M10 20v-6h4v6',
  calendar: 'M4 6h16v14H4zM4 10.5h16M8 3v4M16 3v4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c1-4 4-5.5 7.500-5.500s6.500 1.500 7.500 5.500',
  back: 'M15 4l-8 8 8 8',
  next: 'M9 4l8 8-8 8',
  undo: 'M8 4 4 8l4 4M4 8h9a6 6 0 0 1 0 12H8',
  erase: 'M9 20 3.500 14.500 14 4l6.500 6.500L11 20zM8.500 9.500l6.500 6.500M9 20h11',
  notes: 'M4 20l1-4.500L16.500 4 20 7.500 8.500 19zM14 6.500 17.500 10',
  hint: 'M9 17h6M10 20.500h4M9 17c0-2.500-3-3.500-3-7.500a6 6 0 0 1 12 0c0 4-3 5-3 7.500',
  pause: 'M9 6v12M15 6v12',
  play: 'M8 5l11 7-11 7z',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  star: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H4c0 3.500 1 5 3.500 5.500M17 5.500h3c0 3.500-1 5-3.500 5.500M12 14v3.500M8 20.500h8M9.500 17.500h5v3h-5z',
}
export function Icon({ name, size = 28, fill }: { name: keyof typeof PATHS; size?: number; fill?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor"
      strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  )
}
