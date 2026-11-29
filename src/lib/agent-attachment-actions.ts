import type { AgentAttachment } from "@/lib/agent-attachments";

export function openAgentAttachment(attachment: AgentAttachment) {
  if (typeof window === "undefined") return;
  window.open(attachment.dataUrl, "_blank", "noopener,noreferrer");
}

export function saveAgentAttachment(attachment: AgentAttachment) {
  if (typeof window === "undefined") return;
  const anchor = document.createElement("a");
  anchor.href = attachment.dataUrl;
  anchor.download = attachment.name;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}