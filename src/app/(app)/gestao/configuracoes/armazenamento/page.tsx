import type { Metadata } from "next";
import { CircleAlert, FileText, TriangleAlert } from "lucide-react";
import { Empty, LinkButton, Notice, SectionTitle } from "@/components/kit";
import { SettingsShell } from "@/components/settings/SettingsShell";
import { UsageBar } from "@/components/settings/UsageBar";
import { STORAGE_LIMIT_BYTES, formatBytes, storageLevel } from "@/lib/domain/attachments";
import { loadStorage } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.storagePage;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Armazenamento: how much of the free 1 GB the files and photos use, and the
// biggest files, each with the way to where it is used.
export default function StoragePage() {
  return (
    <SettingsShell part="system" title={copy.title} intro={copy.intro}>
      <Storage />
    </SettingsShell>
  );
}

async function Storage() {
  const { buckets, biggest } = await loadStorage();
  const used = buckets.reduce((sum, bucket) => sum + bucket.bytes, 0);
  const level = storageLevel(used, STORAGE_LIMIT_BYTES);

  return (
    <div className="max-w-4xl">
      <UsageBar
        label={copy.used(formatBytes(used), formatBytes(STORAGE_LIMIT_BYTES))}
        percent={(used / STORAGE_LIMIT_BYTES) * 100}
        level={level}
      />
      <p className="mt-3 text-soft">
        {buckets
          .map((bucket) =>
            copy.bucket(
              copy.buckets[bucket.bucket as keyof typeof copy.buckets] ?? bucket.bucket,
              copy.files(bucket.files),
              formatBytes(bucket.bytes),
            ),
          )
          .join(". ")}
      </p>
      {level !== "ok" && (
        <Notice
          tone={level === "full" ? "danger" : "warn"}
          icon={level === "full" ? CircleAlert : TriangleAlert}
          className="mt-4"
        >
          {copy.levels[level]}
        </Notice>
      )}

      <SectionTitle className="mt-10 mb-3">{copy.biggest}</SectionTitle>
      {biggest.length === 0 ? (
        <Empty>{copy.none}</Empty>
      ) : (
        <ol className="border-b border-line">
          {biggest.map((file) => (
            <li
              key={file.id}
              className="flex min-h-[68px] items-center gap-4 border-t border-line py-2"
            >
              <FileText aria-hidden className="size-6 shrink-0 text-primary max-sm:hidden" />
              <span className="min-w-0 grow">
                <b className="block truncate">{file.label}</b>
                <span className="text-sm text-soft">
                  {[copy.parents[file.parent], file.parentTitle].filter(Boolean).join(", ")}
                </span>
              </span>
              <span className="tabular shrink-0">{formatBytes(file.sizeBytes)}</span>
              {file.href && (
                <LinkButton href={file.href} aria-label={copy.openParent(file.parentTitle)}>
                  {copy.open}
                </LinkButton>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
