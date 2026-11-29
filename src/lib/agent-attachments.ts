export type AgentAttachmentKind = "image" | "file" | "audio";

export type AgentAttachment = {
  id: string;
  kind: AgentAttachmentKind;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
};

const MAX_BYTES = 4 * 1024 * 1024;

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function fileToAttachment(
  file: File,
  kind: AgentAttachmentKind,
): Promise<AgentAttachment> {
  if (file.size > MAX_BYTES) {
    return Promise.reject(
      new Error(`"${file.name}" is too large. Max ${formatFileSize(MAX_BYTES)}.`),
    );
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        id: `att-${crypto.randomUUID()}`,
        kind,
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        dataUrl: String(reader.result),
      });
    };
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

export function blobToAudioAttachment(
  blob: Blob,
  name: string,
): Promise<AgentAttachment> {
  const file = new File([blob], name, { type: blob.type || "audio/webm" });
  return fileToAttachment(file, "audio");
}