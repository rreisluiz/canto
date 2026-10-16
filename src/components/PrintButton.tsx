"use client";

import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/pt-BR";

/** "Baixar cronograma": the browser's print dialog, where "Salvar como PDF" is one click. */
export function PrintButton() {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => window.print()}
      className="no-print h-11 self-start bg-paper text-[15px] shadow-none"
    >
      <FileDown aria-hidden />
      {t.celebrations.print}
    </Button>
  );
}
