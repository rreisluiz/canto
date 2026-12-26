"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/pt-BR";

// Error boundary for member pages (e.g. a failed Supabase query).
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4"
    >
      <p className="text-base font-medium">{t.common.loadError}</p>
      <p className="text-sm text-soft">{t.common.loadErrorHint}</p>
      <Button
        type="button"
        variant="outline"
        onClick={() => retry()}
        className="self-start"
      >
        {t.common.retry}
      </Button>
    </section>
  );
}
