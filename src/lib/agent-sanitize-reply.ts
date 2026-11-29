/** Strip markdown emphasis so replies read clean in chat (no * or _). */
export function sanitizeAgentReply(text: string): string {
  let s = text.trim();
  s = s.replace(/\*\*([^*]+)\*\*/g, "$1");
  s = s.replace(/__([^_]+)__/g, "$1");
  s = s.replace(/\*([^*\n]+)\*/g, "$1");
  s = s.replace(/_([^_\n]+)_/g, "$1");
  s = s.replace(/^\s*[-*]\s+/gm, "• ");
  s = s.replace(/`([^`]+)`/g, "$1");
  return s.trim();
}