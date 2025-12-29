export enum AutomationStatus {
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  COMPLETED = 'COMPLETED'
}

export interface ReplyTemplate {
  id: string;
  text: string;
}

export interface AutomationConfig {
  id: string;
  postUrl: string;
  postTopic: string; // Used for AI context since we can't scrape easily
  replyTemplates: ReplyTemplate[];
  dmTemplates: ReplyTemplate[];
  status: AutomationStatus;
  createdAt: number;
  repliedCommentIds: string[]; // Track IDs to avoid duplicate replies
  stats: {
    repliesSent: number;
    dmsSent: number;
  };
}

export interface ActivityLog {
  id: string;
  automationId: string;
  type: 'REPLY' | 'DM';
  targetUser: string;
  content: string;
  timestamp: number;
}

export interface UserProfile {
  name: string;
  headline: string;
  avatarUrl: string;
  isConnected: boolean;
  accessToken?: string;
  id?: string; // URN
}