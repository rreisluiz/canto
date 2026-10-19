/**
 * `DialogContent` classes for a picker: centered on wider screens, a sheet
 * from the bottom on phones (song picker, Escalar). The body scrolls inside.
 */
export const sheetContent = [
  "flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-[12px] border-hairline bg-paper p-0 text-ink shadow-none sm:max-w-lg",
  "max-sm:top-auto max-sm:bottom-0 max-sm:max-h-[92dvh] max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-[16px]",
].join(" ");
