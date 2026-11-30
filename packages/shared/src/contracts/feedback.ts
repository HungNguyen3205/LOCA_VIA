import { ContentStatus } from '../enums';

export interface CreateFeedbackRequest {
  checkInId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text?: string;
  mediaIds?: string[];
}

export interface FeedbackDto {
  id: string;
  placeId: string;
  userId: string;
  rating: number;
  text?: string | null;
  media: { id: string; url: string; type: 'IMAGE' | 'VIDEO' }[];
  status: ContentStatus;
  createdAt: string;
}
