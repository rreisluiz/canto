import { Fragment } from "react";
import Image from "next/image";
import { initials, joinNameParts, photoUrl } from "@/lib/domain/people";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/**
 * A person's name. The logged-in person's own name is highlighted (bold on a
 * quiet pill, never brass: brass is the one accent) and read as "Luiz (você)".
 * Use it wherever names are listed: team lists, program rows, schedules.
 */
export function PersonName({ name, isMe }: { name: string; isMe: boolean }) {
  if (!isMe) return name;
  return (
    <span className="rounded-[6px] bg-paper-sunk px-1 font-semibold whitespace-nowrap text-ink">
      {name}
      <span className="sr-only"> ({t.common.me})</span>
    </span>
  );
}

/** Names as pt-BR prose ("Pedro e Débora"), with my own name highlighted. */
export function PeopleNames({
  people,
  meId,
}: {
  people: readonly { personId: string; personName: string }[];
  meId: string;
}) {
  return (
    <>
      {joinNameParts(people.map((p) => p.personName)).map((part, i) =>
        part.nameIndex === null ? (
          <Fragment key={i}>{part.text}</Fragment>
        ) : (
          <PersonName key={i} name={part.text} isMe={people[part.nameIndex].personId === meId} />
        ),
      )}
    </>
  );
}

const avatarSizes = {
  xs: { px: 20, className: "size-5 text-[9px]" },
  sm: { px: 24, className: "size-6 text-[10px]" },
  md: { px: 32, className: "size-8 text-xs" },
  lg: { px: 56, className: "size-14 text-lg" },
  xl: { px: 96, className: "size-24 text-3xl" },
} as const;

export type AvatarSize = keyof typeof avatarSizes;

/**
 * A person's round photo, or their initials on a quiet circle when there is
 * none. Decorative (the name is always next to it), so screen readers skip
 * it. Photos come from /fotos, members only, cached by the browser.
 */
export function PersonAvatar({
  name,
  photoPath,
  size = "sm",
  className,
}: {
  name: string;
  photoPath: string | null | undefined;
  size?: AvatarSize;
  className?: string;
}) {
  const { px, className: sizeClass } = avatarSizes[size];
  const round = cn("inline-flex shrink-0 overflow-hidden rounded-full", sizeClass, className);
  if (photoPath) {
    return (
      <Image
        src={photoUrl(photoPath)}
        alt=""
        width={px}
        height={px}
        unoptimized
        className={cn(round, "bg-paper-sunk object-cover")}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        round,
        "items-center justify-center bg-paper-sunk font-semibold tracking-wide text-stone",
      )}
    >
      {initials(name)}
    </span>
  );
}

/**
 * A person as a rounded label: their round photo (or initials) and name
 * (developer, 2026-10-19: "to make it easier to identify them"). My own
 * label is highlighted like `PersonName` (semibold on the quiet ground) and
 * read as "Luiz (você)"; the others are outlined. `after` sits inside the
 * label, after the name (a status icon, a WhatsApp link).
 */
export function PersonChip({
  name,
  photoPath,
  isMe,
  size = "sm",
  before,
  after,
  className,
}: {
  name: string;
  photoPath: string | null | undefined;
  isMe: boolean;
  size?: "xs" | "sm";
  before?: React.ReactNode;
  after?: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border py-0.5 pl-0.5 align-middle leading-5",
        size === "xs" ? "pr-2 text-[13px]" : "pr-2.5 text-sm",
        isMe
          ? "border-ink/25 bg-paper-sunk font-semibold text-ink"
          : "border-hairline bg-paper text-ink",
        className,
      )}
    >
      <PersonAvatar name={name} photoPath={photoPath} size={size} />
      {before}
      <span className="min-w-0 truncate">
        {name}
        {isMe && <span className="sr-only"> ({t.common.me})</span>}
      </span>
      {after}
    </span>
  );
}
