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
      className="flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4"
    >
      <p className="text-[15px] leading-[22px] font-medium">{t.common.loadError}</p>
      <p className="text-sm text-stone">{t.common.loadErrorHint}</p>
      <Button
        type="button"
        variant="outline"
        onClick={() => retry()}
        className="h-11 self-start bg-paper text-[15px] shadow-none"
      >
        {t.common.retry}
      </Button>
    </section>
  );
}
