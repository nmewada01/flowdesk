import { CommentNotificationType } from '../comments/comment-recipient-resolver';
import {
  ActivityEmailAction,
  ActivityEmailPayload,
  CommentEmailPayload,
  EmailPayload,
} from './email-notification.types';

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

type ActivityTemplateRegistry = Record<
  ActivityEmailAction,
  (payload: ActivityEmailPayload) => EmailTemplateContent
>;
type CommentTemplateRegistry = Record<
  CommentNotificationType,
  (payload: CommentEmailPayload) => EmailTemplateContent
>;

const EMAIL_TEMPLATE_REGISTRY: {
  activity: ActivityTemplateRegistry;
  comment: CommentTemplateRegistry;
} = {
  activity: {
    added: (payload) => ({
      subject: `${payload.actorName} added you to ${payload.projectName}`,
      message: `${payload.actorName} added you to the project.`,
      contextLabel: 'Project',
      contextValue: payload.projectName,
      detail: payload.detail,
    }),
    removed: (payload) => ({
      subject: `${payload.actorName} removed you from ${payload.projectName}`,
      message: `${payload.actorName} removed you from the project.`,
      contextLabel: 'Project',
      contextValue: payload.projectName,
      detail: payload.detail,
    }),
    assigned: (payload) => ({
      subject: `${payload.actorName} assigned you ${payload.entityName}`,
      message: `${payload.actorName} assigned you to ${payload.entityName}.`,
      contextLabel: 'Project',
      contextValue: payload.projectName,
      detail: payload.detail,
    }),
    mentioned: (payload) => ({
      subject: `${payload.actorName} mentioned you in ${payload.entityName}`,
      message: `${payload.actorName} mentioned you in ${payload.entityName}.`,
      contextLabel: 'Project',
      contextValue: payload.projectName,
      detail: payload.detail,
    }),
    updated: (payload) => ({
      subject: `${payload.entityName} was updated`,
      message: `${payload.entityName} was updated by ${payload.actorName}.`,
      contextLabel: 'Project',
      contextValue: payload.projectName,
      detail: payload.detail,
    }),
  },
  comment: {
    comment_created: (payload) => ({
      subject: payload.isIssueReporter
        ? `${payload.actorName} commented on your issue "${payload.issueTitle}"`
        : `${payload.actorName} commented on issue "${payload.issueTitle}"`,
      message: payload.isIssueReporter
        ? `${payload.actorName} commented on your issue ${payload.issueKey}.`
        : `${payload.actorName} commented on issue ${payload.issueKey}.`,
      contextLabel: 'Issue',
      contextValue: `${payload.issueKey}: ${payload.issueTitle}`,
      quote: replaceMentionHandles(
        payload.commentContent,
        payload.mentionNames,
      ),
      parentCommentContent: payload.parentCommentContent,
      mentionedUsers: payload.mentionedUsers,
    }),
    comment_replied: (payload) => ({
      subject: `${payload.actorName} replied to your comment on "${payload.issueTitle}"`,
      message: `${payload.actorName} replied to your comment on ${payload.issueKey}.`,
      contextLabel: 'Issue',
      contextValue: `${payload.issueKey}: ${payload.issueTitle}`,
      quote: replaceMentionHandles(
        payload.commentContent,
        payload.mentionNames,
      ),
      parentCommentContent: payload.parentCommentContent,
      mentionedUsers: payload.mentionedUsers,
    }),
    user_mentioned: (payload) => ({
      subject: `${payload.actorName} mentioned you in "${payload.issueTitle}"`,
      message: `${payload.actorName} mentioned you in a comment on ${payload.issueKey}.`,
      contextLabel: 'Issue',
      contextValue: `${payload.issueKey}: ${payload.issueTitle}`,
      quote: replaceMentionHandles(
        payload.commentContent,
        payload.mentionNames,
      ),
      parentCommentContent: payload.parentCommentContent,
      mentionedUsers: payload.mentionedUsers,
    }),
  },
};

export function resolveEmailTemplate(
  payload: EmailPayload,
): EmailTemplateContent {
  if ('kind' in payload) {
    return EMAIL_TEMPLATE_REGISTRY.activity[payload.action](payload);
  }
  return EMAIL_TEMPLATE_REGISTRY.comment[payload.notificationType](payload);
}

function replaceMentionHandles(
  content: string,
  mentionNames: Record<string, string> = {},
): string {
  return content.replace(/@(\w+)/g, (mention, username: string) => {
    const displayName = mentionNames[username.toLowerCase()];
    return displayName || mention;
  });
}
