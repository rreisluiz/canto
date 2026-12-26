import { describe, expect, it } from "vitest";
import {
  ALLOWED_MIME_TYPES,
  attachmentIcon,
  defaultLabel,
  formatBytes,
  normalizeUrl,
  safeFileName,
  songReferences,
  storageLevel,
  validateUpload,
  visibilityOptions,
  type AttachmentView,
} from "./attachments";
import { canDeleteComment, canEditComment, commentBody } from "./comments";
import { THEME_SCRIPT, nextTheme, parseTheme, resolveTheme } from "./theme";

const MB = 1024 * 1024;

describe("validateUpload", () => {
  it("accepts a cifra PDF, a photo and a guide audio", () => {
    expect(validateUpload({ name: "Sede - cifra.pdf", size: 200_000, type: "application/pdf" })).toEqual({
      ok: true,
      mimeType: "application/pdf",
    });
    expect(validateUpload({ name: "foto.JPG", size: MB, type: "image/jpeg" }).ok).toBe(true);
    expect(validateUpload({ name: "guia.mp3", size: 9 * MB, type: "audio/mpeg" }).ok).toBe(true);
  });

  it("an .m4a without a type (Windows) gets audio/mp4", () => {
    expect(validateUpload({ name: "Águas guia.m4a", size: MB, type: "" })).toEqual({
      ok: true,
      mimeType: "audio/mp4",
    });
  });

  it("10 MB is the limit: exactly 10 MB passes, a byte more doesn't", () => {
    expect(validateUpload({ name: "a.pdf", size: 10 * MB, type: "application/pdf" }).ok).toBe(true);
    expect(validateUpload({ name: "a.pdf", size: 10 * MB + 1, type: "application/pdf" })).toEqual({
      ok: false,
      reason: "Arquivo maior que 10 MB. Para áudios longos, use um link.",
    });
  });

  it("refuses an .exe, a video, a renamed file and an empty one", () => {
    expect(validateUpload({ name: "setup.exe", size: 100, type: "application/x-msdownload" }).ok).toBe(false);
    expect(validateUpload({ name: "ensaio.mp4", size: 100, type: "video/mp4" }).ok).toBe(false);
    expect(validateUpload({ name: "virus.pdf", size: 100, type: "application/x-msdownload" }).ok).toBe(false);
    expect(validateUpload({ name: "vazio.pdf", size: 0, type: "application/pdf" })).toEqual({
      ok: false,
      reason: "O arquivo está vazio.",
    });
  });

  it("lists the same types as the bucket", () => {
    expect(ALLOWED_MIME_TYPES.sort()).toEqual(
      ["application/pdf", "audio/m4a", "audio/mp3", "audio/mp4", "audio/mpeg", "audio/x-m4a", "image/jpeg", "image/png", "image/webp"].sort(),
    );
  });
});

describe("normalizeUrl", () => {
  it("adds https:// when the link has none", () => {
    expect(normalizeUrl("cifraclub.com.br/sede")).toBe("https://cifraclub.com.br/sede");
    expect(normalizeUrl("  https://youtu.be/abc ")).toBe("https://youtu.be/abc");
    expect(normalizeUrl("http://example.com")).toBe("http://example.com/");
  });

  it("refuses javascript:, mailto:, spaces and things that aren't addresses", () => {
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("mailto:a@b.com")).toBeNull();
    expect(normalizeUrl("cifra do louvor")).toBeNull();
    expect(normalizeUrl("")).toBeNull();
    expect(normalizeUrl("sede")).toBeNull();
  });
});

describe("file names and labels", () => {
  it("a safe storage name and a label without the extension", () => {
    expect(safeFileName("Cifra Águas Purificadoras (v2).pdf")).toBe("Cifra-Aguas-Purificadoras-v2.pdf");
    expect(safeFileName("???")).toBe("arquivo");
    expect(defaultLabel("Cifra Sede.pdf")).toBe("Cifra Sede");
    expect(formatBytes(820 * 1024)).toBe("820 KB");
    expect(formatBytes(2.4 * MB)).toBe("2,4 MB");
    expect(formatBytes(0)).toBe("0 KB");
    expect(formatBytes(1024 * MB)).toBe("1 GB");
    expect(formatBytes(1.25 * 1024 * MB)).toBe("1,3 GB");
  });

  it("knows a file's icon", () => {
    expect(attachmentIcon({ kind: "file", mimeType: "audio/mpeg" })).toBe("audio");
    expect(attachmentIcon({ kind: "file", mimeType: "image/png" })).toBe("image");
    expect(attachmentIcon({ kind: "file", mimeType: "application/pdf" })).toBe("pdf");
    expect(attachmentIcon({ kind: "link", mimeType: null })).toBe("link");
  });
});

describe("visibilityOptions", () => {
  it("never more open than the parent", () => {
    expect(visibilityOptions("public")).toEqual(["public", "members", "team"]);
    expect(visibilityOptions("members")).toEqual(["members", "team"]);
    expect(visibilityOptions("team")).toEqual(["team"]);
    expect(visibilityOptions("ministry")).toEqual(["members", "team"]);
  });
});

describe("songReferences", () => {
  const file = (id: string): AttachmentView => ({
    id,
    kind: "file",
    label: id,
    url: null,
    mimeType: "application/pdf",
    sizeBytes: 100,
    visibility: "members",
    createdBy: null,
  });
  it("this day's files first, then the library's files, then its links", () => {
    const refs = songReferences([file("guia 31 out")], {
      files: [file("cifra")],
      links: [{ label: "YouTube", url: "https://youtu.be/x" }],
    });
    expect(refs.map((r) => [r.source, r.kind === "link" ? r.link.label : r.attachment.label])).toEqual([
      ["day", "guia 31 out"],
      ["library", "cifra"],
      ["library", "YouTube"],
    ]);
  });
  it("an avulsa has only its own; nothing, nothing", () => {
    expect(songReferences([file("x")], null).map((r) => r.source)).toEqual(["day"]);
    expect(songReferences([], null)).toEqual([]);
  });
});

describe("storageLevel", () => {
  const GB = 1024 * MB;
  it("ok below 80 %, a warning from 80 %, full at 100 %", () => {
    expect(storageLevel(0, GB)).toBe("ok");
    expect(storageLevel(0.79 * GB, GB)).toBe("ok");
    expect(storageLevel(0.8 * GB, GB)).toBe("warn");
    expect(storageLevel(GB - 1, GB)).toBe("warn");
    expect(storageLevel(GB, GB)).toBe("full");
  });
});

describe("comments", () => {
  const written = new Date("2026-10-31T13:00:00Z");
  const comment = { personId: "victor", createdAt: written, deletedAt: null };
  const minutes = (n: number) => new Date(written.getTime() + n * 60 * 1000);

  it("the author edits within 15 minutes: exactly 15 counts, a second more doesn't", () => {
    expect(canEditComment({ personId: "victor" }, comment, minutes(1))).toBe(true);
    expect(canEditComment({ personId: "victor" }, comment, minutes(15))).toBe(true);
    expect(canEditComment({ personId: "victor" }, comment, new Date(minutes(15).getTime() + 1000))).toBe(false);
    expect(canEditComment({ personId: "beatriz" }, comment, minutes(1))).toBe(false);
    expect(canEditComment({ personId: "victor" }, { ...comment, deletedAt: minutes(2) }, minutes(3))).toBe(false);
  });

  it("the author removes any time; the admin removes anyone's; others can't; never twice", () => {
    expect(canDeleteComment({ personId: "victor", isAdmin: false }, comment)).toBe(true);
    expect(canDeleteComment({ personId: "luiz", isAdmin: true }, comment)).toBe(true);
    expect(canDeleteComment({ personId: "beatriz", isAdmin: false }, comment)).toBe(false);
    expect(canDeleteComment({ personId: "victor", isAdmin: false }, { ...comment, deletedAt: written })).toBe(false);
  });

  it("a comment has 1 to 1 000 characters", () => {
    expect(commentBody("  Levo o teclado.  ")).toBe("Levo o teclado.");
    expect(commentBody("   ")).toBeNull();
    expect(commentBody("x".repeat(1001))).toBeNull();
  });
});

describe("theme", () => {
  it("each case: Claro, Escuro, Sistema with the phone light or dark", () => {
    expect(resolveTheme("claro", true)).toBe("light");
    expect(resolveTheme("escuro", false)).toBe("dark");
    expect(resolveTheme("sistema", true)).toBe("dark");
    expect(resolveTheme("sistema", false)).toBe("light");
  });
  it("anything unknown is Claro; the button goes round", () => {
    expect(parseTheme("escuro")).toBe("escuro");
    expect(parseTheme(undefined)).toBe("claro");
    expect(parseTheme("dark")).toBe("claro");
    expect(nextTheme("claro")).toBe("escuro");
    expect(nextTheme("sistema")).toBe("claro");
  });
});

describe("THEME_SCRIPT", () => {
  // Runs the first script of every page against a fake page.
  function run(cookie: string, pathname: string, systemDark: boolean) {
    const attributes = new Map<string, string>();
    const meta = { content: "", setAttribute: (_: string, value: string) => (meta.content = value) };
    const html = {
      style: { colorScheme: "" },
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      removeAttribute: (name: string) => attributes.delete(name),
    };
    const document = {
      cookie,
      documentElement: html,
      querySelector: () => meta,
      addEventListener: () => {},
    };
    const window = { matchMedia: () => ({ matches: systemDark, addEventListener: () => {} }) };
    new Function("document", "window", "location", "self", "top", THEME_SCRIPT)(
      document,
      window,
      { pathname },
      window,
      window,
    );
    return { dark: attributes.get("data-theme") === "dark", color: meta.content };
  }

  it("follows the cookie: escuro is dark, claro light, sistema the phone", () => {
    expect(run("nav=collapsed; tema=escuro", "/", false)).toEqual({ dark: true, color: "#041B1D" });
    expect(run("tema=claro", "/", true)).toEqual({ dark: false, color: "#062E31" });
    expect(run("tema=sistema", "/calendario", true).dark).toBe(true);
    expect(run("tema=sistema", "/calendario", false).dark).toBe(false);
  });

  it("without a cookie: Claro in the app, Sistema on /entrar and the public pages", () => {
    expect(run("", "/", true).dark).toBe(false);
    expect(run("", "/agenda", true).dark).toBe(true);
    expect(run("", "/entrar", true).dark).toBe(true);
    expect(run("", "/canto-diario/recomecos", true).dark).toBe(true);
    expect(run("", "/r/abc", true).dark).toBe(true);
  });
});
