// Between two pages of Gestão only a short fade says that the screen changed:
// here people work, and movement would tire (docs/DESIGN.md, "Motion").
export default function ManagementTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-screen-in">{children}</div>;
}
