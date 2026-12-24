// Remounts on every navigation inside the dashboard, so only the content
// area fades and rises in; the sidebar and topbar live in layout.tsx and
// stay still. motion-safe only.
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="motion-safe:animate-[qe-rise_180ms_ease-out_backwards]">{children}</div>;
}
