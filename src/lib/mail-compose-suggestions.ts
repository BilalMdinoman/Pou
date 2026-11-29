export type ComposeSuggestContext = {
  to?: string;
  recipientName?: string;
  executiveName?: string;
};

function firstNameFromTo(to?: string, name?: string) {
  if (name?.trim()) return name.trim().split(/\s+/)[0] ?? "there";
  const local = to?.split("@")[0]?.replace(/[._]/g, " ") ?? "";
  if (local) {
    const part = local.split(/\s+/)[0] ?? "there";
    return part.charAt(0).toUpperCase() + part.slice(1);
  }
  return "there";
}

function subjectPool(ctx: ComposeSuggestContext): string[] {
  const who = firstNameFromTo(ctx.to, ctx.recipientName);
  return [
    `Following up with ${who}`,
    `Quick update for ${who}`,
    `Meeting request`,
    `Re: next steps`,
    `Thanks — ${who}`,
    `Introduction — ${ctx.executiveName ?? "Pöü"}`,
    `Action items from our call`,
    `Checking in`,
  ];
}

function bodyPool(ctx: ComposeSuggestContext): string[] {
  const who = firstNameFromTo(ctx.to, ctx.recipientName);
  const exec = ctx.executiveName ?? "Daniel";
  return [
    `Hi ${who},\n\nI hope you're doing well.`,
    `Hi ${who},\n\nThank you for your time earlier.`,
    `Hi ${who},\n\nI wanted to follow up on our conversation.`,
    `Hi ${who},\n\nPlease let me know if you have any questions.`,
    `Hi ${who},\n\nLooking forward to hearing from you.`,
    `Best regards,\n${exec}`,
    `Thanks again,\n${exec}`,
    `I hope this email finds you well.`,
    `Please let me know what times work for you this week.`,
    `Happy to jump on a quick call if that's easier.`,
  ];
}

function linePool(ctx: ComposeSuggestContext): string[] {
  const who = firstNameFromTo(ctx.to, ctx.recipientName);
  const exec = ctx.executiveName ?? "Daniel";
  return [
    `Hi ${who},`,
    `I hope you're doing well.`,
    `I hope this email finds you well.`,
    `Thank you for getting back to me.`,
    `Please let me know if you have any questions.`,
    `Looking forward to your thoughts.`,
    `Best regards,`,
    `Thanks,`,
    `${exec}`,
  ];
}

function pickSuffix(
  text: string,
  templates: string[],
  allowLineMatch: boolean,
): string | null {
  const lower = text.toLowerCase();
  for (const t of templates) {
    const tl = t.toLowerCase();
    if (tl.startsWith(lower) && t.length > text.length) {
      return t.slice(text.length);
    }
  }
  if (!allowLineMatch) return null;
  const line = text.split("\n").pop() ?? "";
  if (line.length < 2) return null;
  for (const t of linePool({})) {
    const tl = t.toLowerCase();
    if (tl.startsWith(line.toLowerCase()) && t.length > line.length) {
      return t.slice(line.length);
    }
  }
  for (const block of templates) {
    for (const lineT of block.split("\n")) {
      const tl = lineT.toLowerCase();
      if (tl.startsWith(line.toLowerCase()) && lineT.length > line.length) {
        return lineT.slice(line.length);
      }
    }
  }
  return null;
}

export function suggestSubjectLine(
  text: string,
  ctx: ComposeSuggestContext,
): string | null {
  if (text.length > 80) return null;
  return pickSuffix(text, subjectPool(ctx), false);
}

export function suggestBodyLine(
  text: string,
  ctx: ComposeSuggestContext,
): string | null {
  return pickSuffix(text, bodyPool(ctx), true);
}