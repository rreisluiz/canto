/**
 * `DialogContent` classes for a picker (song picker, Escalar): a panel on
 * the right on computers, so the page stays in sight, and a sheet from the
 * bottom on phones. The body scrolls inside.
 */
export const sheetContent = [
  "flex flex-col gap-0 overflow-hidden border-line bg-page p-0 text-base text-ink shadow-none",
  "max-lg:top-auto max-lg:bottom-0 max-lg:max-h-[92dvh] max-lg:max-w-full max-lg:translate-y-0 max-lg:rounded-b-none max-lg:rounded-t-[16px]",
  "max-lg:data-[state=open]:slide-in-from-bottom max-lg:data-[state=closed]:slide-out-to-bottom",
  "lg:top-0 lg:right-0 lg:left-auto lg:h-dvh lg:max-h-none lg:w-[480px] lg:max-w-none lg:translate-x-0 lg:translate-y-0 lg:rounded-none lg:border-y-0 lg:border-r-0 lg:border-l",
  "lg:data-[state=open]:slide-in-from-right lg:data-[state=closed]:slide-out-to-right",
  "data-[state=open]:zoom-in-100 data-[state=closed]:zoom-out-100",
  "data-[state=open]:duration-300 data-[state=open]:ease-soft",
].join(" ");
