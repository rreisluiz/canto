import { describe, expect, it } from "vitest";
import { escapeHtml, markdownToText, renderMarkdownLite } from "./markdown";

describe("renderMarkdownLite", () => {
  it("renders the seed's Louvor aviso: a paragraph and a list", () => {
    expect(
      renderMarkdownLite(
        "No Salão principal, às 14:30.\n\n- Tragam as cifras impressas\n- Chegar 10 minutos antes",
      ),
    ).toBe(
      "<p>No Salão principal, às 14:30.</p><ul><li>Tragam as cifras impressas</li><li>Chegar 10 minutos antes</li></ul>",
    );
  });

  it("returns nothing for an empty body", () => {
    expect(renderMarkdownLite("")).toBe("");
    expect(renderMarkdownLite("  \n\n ")).toBe("");
  });

  it("escapes a <script> and any tag someone typed", () => {
    const html = renderMarkdownLite('<script>alert("x")</script> <b onclick="x">oi</b>');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<b ");
    expect(html).toBe(
      "<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &lt;b onclick=&quot;x&quot;&gt;oi&lt;/b&gt;</p>",
    );
  });

  it("makes bold and italic, and leaves snake_case and 2*3*4 alone", () => {
    expect(renderMarkdownLite("**Ensaio** às *14:30*, _sem falta_")).toBe(
      "<p><strong>Ensaio</strong> às <em>14:30</em>, <em>sem falta</em></p>",
    );
    expect(renderMarkdownLite("arquivo_de_som e 2*3*4")).toBe("<p>arquivo_de_som e 2*3*4</p>");
  });

  it("opens links in a new tab with noopener noreferrer", () => {
    expect(renderMarkdownLite("Veja [a cifra](https://example.com/sede?a=1&b=2).")).toBe(
      '<p>Veja <a href="https://example.com/sede?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">a cifra</a>.</p>',
    );
  });

  it("links a bare address, without the final full stop", () => {
    expect(renderMarkdownLite("Inscrições em https://example.com/form.")).toBe(
      '<p>Inscrições em <a href="https://example.com/form" target="_blank" rel="noopener noreferrer">https://example.com/form</a>.</p>',
    );
  });

  it("never links javascript: and never reads a link's address as italic", () => {
    expect(renderMarkdownLite("[clique](javascript:alert(1))")).toBe(
      "<p>[clique](javascript:alert(1))</p>",
    );
    expect(renderMarkdownLite("[x](https://a.com/_b_/c)")).toContain('href="https://a.com/_b_/c"');
  });

  it("can't break out of the link's attribute with a quote", () => {
    const html = renderMarkdownLite('[x](https://a.com/"onmouseover="alert(1))');
    expect(html).not.toContain('"onmouseover');
  });

  it("keeps line breaks inside a paragraph and numbers ordered lists", () => {
    expect(renderMarkdownLite("Linha 1\nLinha 2\n\n1. Um\n2. Dois")).toBe(
      "<p>Linha 1<br>Linha 2</p><ol><li>Um</li><li>Dois</li></ol>",
    );
  });

  it("starts a list right after a paragraph line", () => {
    expect(renderMarkdownLite("Levem:\n- cifras\n- água")).toBe(
      "<p>Levem:</p><ul><li>cifras</li><li>água</li></ul>",
    );
  });
});

describe("markdownToText", () => {
  it("drops the marks and keeps the link's address", () => {
    expect(markdownToText("**Ensaio** às *14:30*: [cifra](https://x.com)\n\n- um\n- dois")).toBe(
      "Ensaio às 14:30: cifra (https://x.com)\n\n- um\n- dois",
    );
  });
});

describe("escapeHtml", () => {
  it("escapes the five characters", () => {
    expect(escapeHtml(`<a href="x">Tom & 'Jerry'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;",
    );
  });
});
