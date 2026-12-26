"use client";

import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { firstName } from "@/lib/domain/people";
import { buildWaMeUrl } from "@/lib/domain/whatsapp";
import { t } from "@/i18n/pt-BR";

const { detail } = t.people;

/** "Enviar link pelo WhatsApp": opens the chat with the app's address and how to enter. */
export function SendAppLink({
  name,
  phone,
  email,
}: {
  name: string;
  phone: string | null;
  email: string | null;
}) {
  if (!buildWaMeUrl(phone, "")) return null;
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        const text = detail.sendLinkText(firstName(name), window.location.origin, email);
        window.open(buildWaMeUrl(phone, text) ?? "", "_blank", "noopener");
      }}
    >
      <Send aria-hidden />
      {detail.sendLink}
    </Button>
  );
}
