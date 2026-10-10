export interface EmailTemplateContent {
  subject: string;
  message: string;
  contextLabel: string;
  contextValue: string;
  detail?: string | null;
  quote?: string | null;
  parentCommentContent?: string | null;
  mentionedUsers?: string[];
}
