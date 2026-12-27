import type { ProjectStatus } from '@/types/project';

export interface NotificationProjectRef {
  slug: string;
  title: string;
  status: ProjectStatus;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  actorId: string | null;
  projectId: string | null;
  project: NotificationProjectRef | null;
  likeId: string | null;
  type: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}
