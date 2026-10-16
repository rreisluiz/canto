import { BottomNav } from "@/components/BottomNav";

// Member pages: content + bottom nav. Each page checks the login itself
// (requirePerson), because layouts don't run again on client navigation.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-6">{children}</main>
      <BottomNav />
    </>
  );
}
