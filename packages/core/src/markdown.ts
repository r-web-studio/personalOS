// Minimal, safe Markdown renderer for notes preview (Phase 3).
// Escape-first: input HTML is neutralized, then a small line/inline grammar
// is applied. Output is safe for dangerouslySetInnerHTML.

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

function safeHref(escapedUrl: string): string | null {
  // Input is already HTML-escaped; only allow clearly-safe targets.
  if (/^(https?:\/\/|mailto:|\/|#)/i.test(escapedUrl)) return escapedUrl;
  return null;
}

function renderInline(escaped: string): string {
  let out = escaped;
  // code spans first so their content is not further transformed
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  // links: [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^()\s]+)\)/g, (match, text, url) => {
    const href = safeHref(url);
    return href
      ? `<a href="${href}" rel="noopener noreferrer" target="_blank">${text}</a>`
      : match;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
  out = out.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  return out;
}

/**
 * Render markdown to HTML. Supports: h1-h6, hr, fenced code blocks (>), blockquotes,
 * unordered/ordered lists, task list items (- [ ] / - [x], read-only),
 * inline code, bold, italic, strikethrough, links (http/https/mailto/relative/#).
 */
export function renderMarkdownToHtml(markdown: string): string {
  const lines = escapeHtml(markdown ?? "").split(/\r?\n/);
  const out: string[] = [];
  let i = 0;
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      out.push(`<p>${renderInline(paragraph.join("<br/>"))}</p>`);
      paragraph = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];

    // fenced code
    if (/^```/.test(line)) {
      flushParagraph();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      i++; // closing fence (or EOF)
      out.push(`<pre><code>${buf.join("\n")}</code></pre>`);
      continue;
    }

    if (line.trim() === "") {
      flushParagraph();
      i++;
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      const level = heading[1].length;
      out.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
      flushParagraph();
      out.push("<hr/>");
      i++;
      continue;
    }

    if (/^&gt;\s?/.test(line)) {
      flushParagraph();
      const buf: string[] = [];
      while (i < lines.length && /^&gt;\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^&gt;\s?/, ""));
        i++;
      }
      out.push(`<blockquote>${renderInline(buf.join("<br/>"))}</blockquote>`);
      continue;
    }

    // lists (unordered, ordered, task items)
    if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      flushParagraph();
      const ordered = /^\d+\.\s+/.test(line);
      const items: string[] = [];
      while (i < lines.length) {
        const li = lines[i];
        const task = li.match(/^[-*]\s+\[( |x|X)\]\s+(.*)$/);
        if (task) {
          const checked = task[1].toLowerCase() === "x";
          items.push(
            `<li class="md-task">${checked ? "&#9745;" : "&#9744;"} ${renderInline(task[2])}</li>`,
          );
        } else if (!ordered && /^[-*]\s+/.test(li)) {
          items.push(`<li>${renderInline(li.replace(/^[-*]\s+/, ""))}</li>`);
        } else if (ordered && /^\d+\.\s+/.test(li)) {
          items.push(`<li>${renderInline(li.replace(/^\d+\.\s+/, ""))}</li>`);
        } else {
          break;
        }
        i++;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }

    paragraph.push(line);
    i++;
  }
  flushParagraph();
  return out.join("\n");
}
