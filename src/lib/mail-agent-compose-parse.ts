export type ParsedComposeDraft = {
  subject?: string;
  body: string;
};

/** Pull Subject:/Body: blocks from agent compose replies. */
export function parseComposeAgentReply(content: string): ParsedComposeDraft[] {
  const out: ParsedComposeDraft[] = [];
  const chunks = content.split(/(?=(?:^|\n)(?:Idea\s*\d+|Option\s*\d+)[:.\s])/i);
  const blocks = chunks.length > 1 ? chunks : [content];

  for (const block of blocks) {
    const subjectMatch = block.match(/(?:^|\n)Subject:\s*(.+?)(?:\n|$)/i);
    const bodyMatch = block.match(
      /(?:^|\n)Body:\s*\n?([\s\S]+?)(?=(?:\nIdea\s*\d+|\nOption\s*\d+|\nSubject:)\s*|$)/i,
    );
    if (bodyMatch) {
      out.push({
        subject: subjectMatch?.[1]?.trim(),
        body: bodyMatch[1]!.trim(),
      });
      continue;
    }
    if (subjectMatch && !bodyMatch) {
      const rest = block
        .replace(subjectMatch[0], "")
        .replace(/^\s+/, "")
        .trim();
      if (rest.length > 20) {
        out.push({ subject: subjectMatch[1]!.trim(), body: rest });
      }
    }
  }

  if (!out.length && content.trim().length > 0) {
    const subj = content.match(/(?:^|\n)Subject:\s*(.+?)(?:\n|$)/i);
    if (subj) {
      const body = content
        .replace(/(?:^|\n)Subject:\s*.+?(?:\n|$)/i, "")
        .trim();
      out.push({ subject: subj[1]!.trim(), body: body || content.trim() });
    } else {
      out.push({ body: content.trim() });
    }
  }

  return out;
}

export function firstComposeDraft(content: string): ParsedComposeDraft | null {
  const list = parseComposeAgentReply(content);
  return list[0] ?? null;
}