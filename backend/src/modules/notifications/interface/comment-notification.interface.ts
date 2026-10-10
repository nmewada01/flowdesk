import { CommentRecipient } from '../../comments/interface/comment-recipient.interface';
import { CommentModel } from '../../comment.model';
import { IssueModel } from '../../issues/model/issue.model';
import { UserModel } from '../../users/models/user.model';

export interface CreateCommentNotificationsEvent {
  actorId: number;
  actorName: string;
  projectId: number;
  issue: IssueModel;
  comment: CommentModel;
  parentComment: CommentModel | null;
  mentionedUsers: UserModel[];
  recipients: Array<CommentRecipient & { name: string; email: string }>;
}
