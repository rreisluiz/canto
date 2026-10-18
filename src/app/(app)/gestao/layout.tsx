// Gestão pages are wide (data-wide, see globals.css): their grids need more
// than the members' 640 px. Navigation is the app's navbar; each page checks
// access itself, since layouts don't run again on client navigation.
export default function GestaoLayout({ children }: LayoutProps<"/gestao">) {
  return (
    <div data-wide className="flex flex-col gap-6">
      {children}
    </div>
  );
}
