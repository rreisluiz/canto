import Link from "next/link";
import { BigLambda, Logo } from "@/components/Logo";

/**
 * The pages outside the app's menus (Entrar, Sem acesso, 404): the brand on
 * petróleo at the left (a band on top on phones), the content beside it.
 */
export function PlainPage({ line, children }: { line: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      <div className="no-print relative flex flex-col justify-between gap-10 overflow-hidden bg-band p-6 text-on-band lg:p-14">
        <BigLambda className="-right-28 bottom-0 h-full" />
        <Link href="/" className="relative self-start rounded-md">
          <Logo onDark />
        </Link>
        <p
          className="nm relative max-w-[14em] text-balance"
          style={{ "--s": 38, "--S": 66 } as React.CSSProperties}
        >
          {line}
        </p>
      </div>
      <main className="flex w-full flex-col justify-center px-5 py-10 lg:px-14">
        <div className="mx-auto flex w-full max-w-[460px] animate-page-in flex-col gap-5">
          {children}
        </div>
      </main>
    </div>
  );
}
