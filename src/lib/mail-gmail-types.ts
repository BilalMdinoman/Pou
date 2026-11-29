export type MailGmailAttachment = {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  attachmentId: string;
  inline: boolean;
  contentId?: string;
};