import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, CircleCheck, FileText, TriangleAlert } from "lucide-react";
import { AdminGate } from "@/components/AdminGate";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { STORAGE_LIMIT_BYTES, formatBytes, storageLevel } from "@/lib/domain/attachments";
import { loadStorage } from "@/lib/queries/settings";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.storagePage;
const sectionTitle = "text-section font-extrabold tracking-tight";

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

const levelLook = {
  ok: { icon: CircleCheck, text: "text-ok", bar: "bg-ok" },
  warn: { icon: TriangleAlert, text: "text-warn", bar: "bg-warn" },
  full: { icon: CircleAlert, text: "text-danger", bar: "bg-danger" },
} as const;

// Configurações · Armazenamento (Step 7.6, admin): how much of Supabase
// Free's 1 GB the files (anexos) and photos (fotos) use, and the 10
// biggest files with a link to where each is used. Desktop: the bar on the
// left, the biggest files on the right.
export default function StoragePage() {
  return (
    <>
      <BackLink fallbackHref="/gestao/configuracoes" />
      <h1 className="text-title font-extrabold tracking-tight">{copy.title}</h1>
      <Suspense fallback={<Loading />}>
        <AdminGate part="system">
          <Storage />
        </AdminGate>
      </Suspense>
    </>
  );
}

async function Storage() {
  const { buckets, biggest } = await loadStorage();
  const used = buckets.reduce((sum, bucket) => sum + bucket.bytes, 0);
  const level = storageLevel(used, STORAGE_LIMIT_BYTES);
  const look = levelLook[level];
  const Icon = look.icon;
  const percent = Math.min(100, Math.round((used / STORAGE_LIMIT_BYTES) * 100));
  const named = (bucket: string) =>
    bucket === "anexos" || bucket === "fotos" ? copy.buckets[bucket] : bucket;

  return (
    <>
      <p className="-mt-2 max-w-2xl text-base text-soft">{copy.intro}</p>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section
          aria-labelledby="uso"
          className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4"
        >
          <h2 id="uso" className={sectionTitle}>
            {copy.used(formatBytes(used), formatBytes(STORAGE_LIMIT_BYTES))}
          </h2>
          <div
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label={copy.title}
            className="h-3 overflow-hidden rounded-full bg-sunken"
          >
            <div
              className={cn("h-full rounded-full transition-[width] duration-500 ease-soft", look.bar)}
              style={{ width: `${Math.max(percent, used > 0 ? 1 : 0)}%` }}
            />
          </div>
          <p className={cn("flex items-start gap-1.5 text-sm ", look.text)}>
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <span className="tabular font-semibold">{copy.percent(percent)}</span> · {copy.levels[level]}
            </span>
          </p>
          <ul className="flex flex-col border-t border-line pt-2">
            {buckets.map((bucket) => (
              <li key={bucket.bucket} className="flex min-h-11 items-center justify-between gap-3 text-base">
                <span className="flex flex-col">
                  <span className="font-medium">{named(bucket.bucket)}</span>
                  <span className="text-sm text-soft">{copy.files(bucket.files)}</span>
                </span>
                <span className="tabular text-soft">{formatBytes(bucket.bytes)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="maiores" className="flex flex-col gap-3">
          <h2 id="maiores" className={sectionTitle}>
            {copy.biggest}
          </h2>
          {biggest.length === 0 ? (
            <p className="rounded-lg border border-line bg-surface p-4 text-base text-soft">{copy.none}</p>
          ) : (
            <ol className="stagger overflow-hidden rounded-lg border border-line bg-surface">
              {biggest.map((file) => (
                <li
                  key={file.id}
                  className="flex items-center gap-3 border-t border-line px-4 py-2 first:border-t-0"
                >
                  <FileText aria-hidden className="size-4 shrink-0 text-soft" />
                  <span className="flex min-w-0 grow flex-col">
                    <span className="truncate text-base font-medium">{file.label}</span>
                    <span className="text-sm text-soft">
                      {copy.parents[file.parent]}
                      {file.parentTitle && " · "}
                      {file.href ? (
                        <Link
                          href={file.href}
                          aria-label={copy.openParent(file.parentTitle)}
                          className="font-bold text-primary underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-gold"
                        >
                          {file.parentTitle}
                        </Link>
                      ) : (
                        file.parentTitle
                      )}
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-sm text-soft">{formatBytes(file.sizeBytes)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
