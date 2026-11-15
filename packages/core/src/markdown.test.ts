import { describe, expect, it } from "vitest";
import { escapeHtml, renderMarkdownToHtml } from "./markdown";

describe("escapeHtml", () => {
  it("neutralizes HTML special characters", () => {
    expect(escapeHtml(`<script>alert("x") & 'y'</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;",
    );
  });
});

describe("renderMarkdownToHtml", () => {
  it("renders headings", () => {
    expect(renderMarkdownToHtml("# Title")).toBe("<h1>Title</h1>");
    expect(renderMarkdownToHtml("### Sub")).toBe("<h3>Sub</h3>");
  });

  it("renders paragraphs with line breaks", () => {
    expect(renderMarkdownToHtml("line1\nline2")).toBe("<p>line1<br/>line2</p>");
  });

  it("renders bold, italic, strikethrough and inline code", () => {
    expect(renderMarkdownToHtml("**b** *i* ~~s~~ `c`")).toBe(
      "<p><strong>b</strong> <em>i</em> <del>s</del> <code>c</code></p>",
    );
  });

  it("escapes raw HTML in content", () => {
    const html = renderMarkdownToHtml("hello <img src=x onerror=alert(1)>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });

  it("renders fenced code blocks with escaped content", () => {
    const html = renderMarkdownToHtml("```\nconst a = 1 < 2;\n```");
    expect(html).toBe("<pre><code>const a = 1 &lt; 2;</code></pre>");
  });

  it("renders ordered and unordered lists", () => {
    expect(renderMarkdownToHtml("- a\n- b")).toBe("<ul><li>a</li><li>b</li></ul>");
    expect(renderMarkdownToHtml("1. a\n2. b")).toBe("<ol><li>a</li><li>b</li></ol>");
  });

  it("renders task list items read-only", () => {
    const html = renderMarkdownToHtml("- [ ] todo\n- [x] done");
    expect(html).toContain("&#9744; todo");
    expect(html).toContain("&#9745; done");
    expect(html).toContain('class="md-task"');
  });

  it("renders safe links", () => {
    expect(renderMarkdownToHtml("[site](https://example.com)")).toContain(
      '<a href="https://example.com"',
    );
    expect(renderMarkdownToHtml("[rel](/dashboard)")).toContain('<a href="/dashboard"');
  });

  it("does not link javascript: URLs", () => {
    const html = renderMarkdownToHtml("[x](javascript:alert(1))");
    expect(html).not.toContain("<a");
    expect(html).toContain("[x]");
  });

  it("renders blockquotes and hr", () => {
    expect(renderMarkdownToHtml("> quoted")).toBe("<blockquote>quoted</blockquote>");
    expect(renderMarkdownToHtml("---")).toBe("<hr/>");
  });
});
