// Release notes follow one fixed template (see
// .claude/skills/queens-export-release-notes/SKILL.md): "# " title, "## "
// section headings, "- " bullet lists, blank-line-separated paragraphs. A
// full CommonMark renderer would be overkill for one fixed shape — this
// covers exactly those four constructs.
type Block =
  | { type: "h1"; text: string }
  | { type: "h2"; text: string }
  | { type: "list"; items: string[] }
  | { type: "p"; text: string };

function parseBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  function flushParagraph() {
    if (paragraph.length > 0) {
      blocks.push({ type: "p", text: paragraph.join(" ") });
      paragraph = [];
    }
  }
  function flushList() {
    if (list.length > 0) {
      blocks.push({ type: "list", items: list });
      list = [];
    }
  }

  for (const rawLine of markdown.split("\n")) {
    const line = rawLine.trimEnd();
    if (line.startsWith("# ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h1", text: line.slice(2).trim() });
    } else if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h2", text: line.slice(3).trim() });
    } else if (line.startsWith("- ")) {
      flushParagraph();
      list.push(line.slice(2).trim());
    } else if (line.trim() === "") {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
  flushList();
  return blocks;
}

export function ReleaseMarkdown({ markdown }: { markdown: string }) {
  const blocks = parseBlocks(markdown);
  return (
    <div className="flex flex-col gap-3">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "h1":
            return (
              <h1 key={index} className="font-heading text-2xl font-semibold tracking-tight text-foreground">
                {block.text}
              </h1>
            );
          case "h2":
            return (
              <h2 key={index} className="mt-4 font-heading text-base font-semibold text-foreground">
                {block.text}
              </h2>
            );
          case "list":
            return (
              <ul key={index} className="list-disc pl-5 text-sm text-foreground">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex} className="mb-1">
                    {item}
                  </li>
                ))}
              </ul>
            );
          case "p":
            return (
              <p key={index} className="text-sm text-foreground">
                {block.text}
              </p>
            );
        }
      })}
    </div>
  );
}
