// Gestão pages: one column of parts, each page laying out its own grids.
// Navigation is the app's navbar; each page checks access itself, since
// layouts don't run again on client navigation.
export default function GestaoLayout({ children }: LayoutProps<"/gestao">) {
  return (
    <div className="flex flex-col gap-6">
      {children}
    </div>
  );
}
