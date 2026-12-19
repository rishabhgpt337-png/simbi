import type { Page } from "./domain";

// Conservative parser for numbered questions following an explicit exercise heading.
// Ambiguous headings and unnumbered practice are left to typed Ask.
export function exercises(pages: Page[], number: number) {
  const result: { page: number; text: string; section: string }[] = [];
  let section = "",
    current: (typeof result)[number] | undefined;
  for (const page of pages) {
    for (const line of page.text
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)) {
      if (
        /^(?:\d+(?:\.\d+)*[.)]?\s+)?(?:exercises?|practice questions|review questions|end of chapter questions)\b.{0,60}$/i.test(
          line,
        )
      ) {
        section = line;
        current = undefined;
        continue;
      }
      if (
        /^(?:example|worked example|solutions?|answers?|chapter|references|summary)\b/i.test(
          line,
        )
      ) {
        section = "";
        current = undefined;
        continue;
      }
      if (!section) continue;
      const m = line.match(
        /^(?:(?:question|q)\.?\s*)?(\d{1,3})\s*[.):–-]\s*(.*)$/i,
      );
      if (m) {
        current =
          Number(m[1]) === number
            ? { page: page.n, text: line, section }
            : undefined;
        if (current) result.push(current);
      } else if (current && current.text.length < 1000)
        current.text += " " + line;
    }
  }
  return result;
}
