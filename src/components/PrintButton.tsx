"use client";

import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/pt-BR";

/**
 * "Baixar cronograma" (or `label`, e.g. "Imprimir ano"): the browser's print
 * dialog, where "Salvar como PDF" is one click.
 */
export function PrintButton({ label = t.celebrations.print }: { label?: string }) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => window.print()}
      className="no-print self-start"
    >
      <FileDown aria-hidden />
      {label}
    </Button>
  );
}
