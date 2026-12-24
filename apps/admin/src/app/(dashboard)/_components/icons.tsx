// Small inline stroke icons for the admin shell; no icon library dependency.
const PATHS = {
  home: "M3 9.5 10 4l7 5.5V16a1 1 0 0 1-1 1h-3.5v-4.5h-5V17H4a1 1 0 0 1-1-1Z",
  chart: "M4 16V9m4 7V5m4 11v-5m4 5V7M3 17h14",
  bag: "M5 7h10l-.8 9.1a1 1 0 0 1-1 .9H6.8a1 1 0 0 1-1-.9ZM7.5 7V5.5a2.5 2.5 0 0 1 5 0V7",
  ban: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM5.05 5.05l9.9 9.9",
  ticket: "M3 7a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v1.5a1.5 1.5 0 0 0 0 3V13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-1.5a1.5 1.5 0 0 0 0-3ZM12 6v8",
  box: "M3.5 6.5 10 3l6.5 3.5v7L10 17l-6.5-3.5ZM3.5 6.5 10 10l6.5-3.5M10 10v7",
  image: "M3 5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM3 13l4-4 4 4 2-2 4 4M13 7.5h.01",
  layout: "M3 4h14v4H3ZM3 11h6v5H3ZM12 11h5v5h-5Z",
  palette: "M10 3a7 7 0 0 0 0 14c1 0 1.5-.6 1.5-1.4 0-.9-.7-1.3-.7-2.1 0-.8.6-1.5 1.5-1.5H14a3 3 0 0 0 3-3C17 5.8 13.9 3 10 3ZM6.5 9.5h.01M8.5 6.5h.01M12 6.5h.01",
  store: "M3 8 4.5 4h11L17 8M3 8h14M3 8v8h14V8M8 16v-4h4v4",
  card: "M3 5h14v10H3ZM3 8.5h14M6 12.5h3",
  truck: "M2.5 5h9v8h-9ZM11.5 8h3l2.5 2.5V13h-5.5M5.5 15.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM14 15.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  map: "M3 5.5 7.5 4l5 1.5L17 4v10.5L12.5 16l-5-1.5L3 16ZM7.5 4v10.5M12.5 5.5V16",
  package: "M4 6h12v10H4ZM3 3h14v3H3ZM8 9.5h4",
  message: "M4 4h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H8l-4 3v-3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z",
  activity: "M2.5 10h3l2-5 4 10 2-5h4",
  users: "M7.5 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM2.5 16a5 5 0 0 1 10 0M13 4.3a2.5 2.5 0 0 1 0 4.4M15 11.5a5 5 0 0 1 2.5 4.5",
  flag: "M4.5 17V3.5M4.5 4h9.5l-2 3.5 2 3.5H4.5",
  doc: "M5.5 3h6l3 3v11h-9ZM11.5 3v3h3M7.5 10h5M7.5 13h5",
  key: "M12.5 9a3.5 3.5 0 1 0-3.4 2.7L4 16.5V18h2.5v-1.5H8V15h1.5l1.6-1.6A3.5 3.5 0 0 0 12.5 9ZM12.5 7.5h.01",
  logout: "M8 4H4.5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1H8M12.5 13.5 16 10l-3.5-3.5M16 10H7.5",
  menu: "M3.5 5.5h13M3.5 10h13M3.5 14.5h13",
  close: "M5 5l10 10M15 5 5 15",
  chevronDown: "M5.5 8 10 12.5 14.5 8",
  chevronRight: "M8 5.5 12.5 10 8 14.5",
  alert: "M10 3.5 17.5 16.5h-15ZM10 8.5v3.5M10 14.25h.01",
  filter: "M3.5 5.5h13M6 10h8M8.5 14.5h3",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
