// Every app page fades in when it opens: a template mounts again on each
// navigation (a layout doesn't). The animation only runs before it starts
// (`backwards`), so no transform stays on the page afterwards.
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-screen-in">{children}</div>;
}
