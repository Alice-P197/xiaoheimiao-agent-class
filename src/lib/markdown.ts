export type CalloutTone = 'insight' | 'warning' | 'note';

export type Block =
  | { type: 'p'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'code'; lang: string; title?: string; code: string }
  | { type: 'callout'; tone: CalloutTone; title: string; paragraphs: string[] }
  | { type: 'lab'; labId: string }
  | { type: 'diagram'; name: string; caption?: string }
  | { type: 'case'; title: string; items: { label: string; text: string }[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'gallery'; name: string };

export interface Section {
  id: string;
  title: string;
  blocks: Block[];
}

const RE_CODE_OPEN = /^```([\w-]*)\s*(.*)$/;
const RE_CODE_CLOSE = /^```\s*$/;
const RE_CONTAINER_OPEN = /^:::(lab|diagram|case|gallery)\s+(.+?)\s*$/;
const RE_CONTAINER_CLOSE = /^:::\s*$/;
const RE_CALLOUT_OPEN = /^>\s*\[!(INSIGHT|WARNING|NOTE)\]\s*(.*)$/i;
const RE_UL = /^[-*]\s+(.*)$/;
const RE_OL = /^\d+\.\s+(.*)$/;

function parseTitle(meta: string): string | undefined {
  const match = meta.match(/title=(?:"([^"]+)"|'([^']+)'|(\S+))/);
  return match ? match[1] || match[2] || match[3] : undefined;
}

export function parseChapter(markdown: string): Section[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const sections: Section[] = [];
  let current: Section | null = null;
  let i = 0;

  const ensureSection = () => {
    if (!current) {
      current = { id: 's0', title: '', blocks: [] };
      sections.push(current);
    }
    return current;
  };

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Section heading
    if (line.startsWith('## ')) {
      const index = sections.length + 1;
      current = { id: `s${index}`, title: line.slice(3).trim(), blocks: [] };
      sections.push(current);
      i += 1;
      continue;
    }

    if (line.startsWith('### ')) {
      ensureSection().blocks.push({ type: 'h3', text: line.slice(4).trim() });
      i += 1;
      continue;
    }

    // Fenced code block
    if (line.startsWith('```')) {
      const open = line.match(RE_CODE_OPEN);
      const lang = (open && open[1]) || 'text';
      const title = parseTitle((open && open[2]) || '');
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !RE_CODE_CLOSE.test(lines[i])) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1; // closing fence
      ensureSection().blocks.push({ type: 'code', lang, title, code: body.join('\n') });
      continue;
    }

    // Container directive: :::lab / :::diagram / :::case
    if (line.startsWith(':::')) {
      const match = line.match(RE_CONTAINER_OPEN);
      if (match) {
        const kind = match[1] as 'lab' | 'diagram' | 'case' | 'gallery';
        const arg = match[2].trim();
        const body: string[] = [];
        i += 1;
        while (i < lines.length && !RE_CONTAINER_CLOSE.test(lines[i])) {
          body.push(lines[i]);
          i += 1;
        }
        i += 1;

        if (kind === 'lab') {
          ensureSection().blocks.push({ type: 'lab', labId: arg });
        } else if (kind === 'gallery') {
          ensureSection().blocks.push({ type: 'gallery', name: arg });
        } else if (kind === 'diagram') {
          const captionLine = body.find((l) => l.trim());
          const caption = captionLine ? captionLine.replace(/^caption:\s*/, '').trim() : undefined;
          ensureSection().blocks.push({ type: 'diagram', name: arg, caption });
        } else {
          const items: { label: string; text: string }[] = [];
          for (const raw of body) {
            const trimmed = raw.trim();
            if (!trimmed.startsWith('-')) continue;
            const content = trimmed.replace(/^-\s+/, '');
            const sep = content.match(/^([^：:]+)[：:]\s*(.*)$/);
            if (sep) {
              items.push({ label: sep[1].replace(/\*\*/g, '').trim(), text: sep[2].trim() });
            } else {
              items.push({ label: '', text: content });
            }
          }
          ensureSection().blocks.push({ type: 'case', title: arg, items });
        }
        continue;
      }
    }

    // Callout block
    if (RE_CALLOUT_OPEN.test(line)) {
      const open = line.match(RE_CALLOUT_OPEN)!;
      const tone = open[1].toLowerCase() as CalloutTone;
      const title = open[2].trim();
      const raw: string[] = [];
      i += 1;
      while (i < lines.length && /^>/.test(lines[i])) {
        raw.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      const paragraphs: string[] = [];
      let buffer: string[] = [];
      for (const l of raw) {
        if (!l.trim()) {
          if (buffer.length) paragraphs.push(buffer.join(' ').trim());
          buffer = [];
        } else {
          buffer.push(l.trim());
        }
      }
      if (buffer.length) paragraphs.push(buffer.join(' ').trim());
      ensureSection().blocks.push({ type: 'callout', tone, title, paragraphs });
      continue;
    }

    // Pipe table
    if (line.trim().startsWith('|')) {
      const rawRows: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rawRows.push(lines[i].trim());
        i += 1;
      }
      const splitRow = (row: string) =>
        row
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());
      if (rawRows.length >= 2 && /^\|?\s*:?-{2,}/.test(rawRows[1])) {
        ensureSection().blocks.push({
          type: 'table',
          headers: splitRow(rawRows[0]),
          rows: rawRows.slice(2).map(splitRow),
        });
      }
      continue;
    }

    // Lists
    if (RE_UL.test(line) || RE_OL.test(line)) {
      const ordered = RE_OL.test(line);
      const re = ordered ? RE_OL : RE_UL;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i])) {
        items.push(lines[i].match(re)![1].trim());
        i += 1;
      }
      ensureSection().blocks.push({ type: 'list', ordered, items });
      continue;
    }

    // Paragraph
    const paragraph: string[] = [line.trim()];
    i += 1;
    while (i < lines.length) {
      const next = lines[i];
      if (
        !next.trim() ||
        next.startsWith('## ') ||
        next.startsWith('### ') ||
        next.startsWith('```') ||
        next.startsWith(':::') ||
        next.trim().startsWith('|') ||
        /^>/.test(next) ||
        RE_UL.test(next) ||
        RE_OL.test(next)
      ) {
        break;
      }
      paragraph.push(next.trim());
      i += 1;
    }
    ensureSection().blocks.push({ type: 'p', text: paragraph.join(' ') });
  }

  return sections;
}
