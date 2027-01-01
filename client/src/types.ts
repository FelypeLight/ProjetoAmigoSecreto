export interface User {
  id: string;
  name: string;
  email: string;
}

export interface GroupSummary {
  id: string;
  name: string;
  description: string;
  suggestedValue: number; // em centavos
  drawDate: string;
  revealDate: string;
  maxParticipants: number | null;
  allowViewOthersWishlist: boolean;
  inviteToken?: string;
  isDrawn: boolean;
  drawnAt: string | null;
  adminId: string;
  adminName: string;
  isAdmin: boolean;
  memberCount: number;
  viewedCount: number;
  myHasViewedDraw: boolean;
  createdAt: string;
}

export interface GroupDetail extends GroupSummary {
  myWishlist: string;
  minParticipants: number;
}

export interface GroupMember {
  id: string;
  userId: string;
  name: string;
  wishlist?: string;
  hasViewedDraw: boolean;
  viewedAt: string | null;
  joinedAt: string;
  isAdmin: boolean;
  isMe: boolean;
}

export type JoinRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface InvitePreview {
  name: string;
  description: string;
  suggestedValue: number;
  drawDate: string;
  currentParticipants: number;
  maxParticipants: number | null;
  isDrawn: boolean;
  isMember: boolean;
  userRequestStatus: JoinRequestStatus | null;
  groupId?: string;
}

export interface PendingJoinRequest {
  requestId: string;
  groupId: string;
  groupName: string;
  userName: string;
  userEmail: string;
  requestedAt: string;
}

export interface MatchResponse {
  group: {
    id: string;
    name: string;
    suggestedValue: number;
    drawDate: string;
    revealDate: string;
  };
  match: {
    id: string;
    name: string;
    wishlist: string;
  };
  hasViewedDraw: boolean;
  viewedAt: string;
}
