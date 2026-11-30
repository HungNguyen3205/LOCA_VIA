export interface GuideApplicationRequest {
  displayName: string;
  bio: string;
  languages: string[];
  areas: string[];
}

export interface GuideProfileDto extends GuideApplicationRequest {
  id: string;
  userId: string;
}
