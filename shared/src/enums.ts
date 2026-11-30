export enum Role {
  User = 'USER',
  TourGuide = 'TOUR_GUIDE',
  Admin = 'ADMIN',
}

/** ADR-04: trạng thái nội dung trước khi công khai */
export enum ContentStatus {
  Draft = 'DRAFT',
  Pending = 'PENDING',
  Approved = 'APPROVED',
  Rejected = 'REJECTED',
  Hidden = 'HIDDEN',
}

export type Locale = 'vi' | 'en';
