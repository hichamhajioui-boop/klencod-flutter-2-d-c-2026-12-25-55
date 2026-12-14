export type LawStatus = 'active' | 'amended' | 'repealed';

export interface Category {
  id: string;
  name_ar: string;
  name_fr: string;
  slug: string;
  icon: string;
  description: string;
}

export interface Law {
  id: string;
  title_ar: string;
  title_fr: string;
  category_id: string;
  summary_ar: string;
  summary_fr: string;
  official_reference: string;
  official_source_url: string;
  publication_date: string;
  last_updated_at: string;
  status: LawStatus;
  language: string;
}

export interface Article {
  id: string;
  law_id: string;
  section_title?: string;
  article_number: string;
  title: string;
  original_text: string;
  simple_explanation: string;
  darija_explanation: string;
  source_url: string;
  official_reference: string;
  publication_date: string;
}

export interface LawArchiveVersion {
  id: string;
  law_id: string;
  article_id?: string;
  article_number?: string;
  version_label: string;
  change_summary: string;
  previous_text: string;
  new_text: string;
  official_reference: string;
  archived_at: string;
  source_url: string;
}

export interface ReadingPosition {
  lawId: string;
  articleId?: string;
  articleNumber?: string;
  scrollY: number;
  progressPct: number;
  updatedAt: string;
}

export interface SavedArticle {
  id: string;
  user_id: string;
  article_id: string;
  folder?: string;
  note?: string;
  created_at: string;
}

export interface FollowedLaw {
  id: string;
  user_id: string;
  law_id: string;
  created_at: string;
}

export type UpdateImportance = 'major' | 'minor';

export interface LegalUpdate {
  id: string;
  law_id: string;
  title: string;
  change_summary: string;
  published_at: string;
  source_url: string;
  importance?: UpdateImportance;
}

export interface AssistantConversation {
  id: string;
  user_id: string;
  title?: string;
  created_at: string;
}

export interface AssistantMessage {
  id: string;
  conversation_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  cited_article_ids: string[];
  structured?: AssistantStructuredResponse;
  created_at: string;
}

export interface AssistantStructuredResponse {
  has_sufficient_info: boolean;
  simple_answer: string;
  practical_steps: string[];
  cited_article_ids: string[];
}

export interface LegalGlossaryTerm {
  id: string;
  term: string;
  aliases?: string[];
  categoryId: string;
  categoryLabel: string;
  simple_explanation: string;
  darija_explanation: string;
  example_darija?: string;
  french_term?: string;
  relatedArticleIds?: string[];
  definition: string;
}

export interface QuickSituationGuide {
  id: string;
  label: string;
  query: string;
  categoryId: string;
  whatToDocument: string;
  deadlines: string;
  authority: string;
  relatedArticleIds: string[];
}

export type ThemeMode = 'system' | 'light' | 'dark';
export type FontScale = 'small' | 'medium' | 'large';
export type NotificationPreferenceMode = 'major_only' | 'all_followed' | 'in_app_only';

export type AppTab =
  | 'home'
  | 'library'
  | 'search'
  | 'courts'
  | 'saved'
  | 'account'
  | 'assistant';

export type CourtType =
  | 'primary'
  | 'appeal'
  | 'commercial'
  | 'administrative'
  | 'judicial_center';

export interface CourtLocation {
  lat: number;
  lng: number;
}

export interface CourtRecord {
  id: string;
  placeId?: string;
  name: string;
  type: CourtType;
  typeLabel: string;
  city: string;
  address: string | null;
  phone: string | null;
  workingHours: string | null;
  location?: CourtLocation;
  googleMapsUrl: string;
  officialSourceUrl: string;
  sourceOrigin: 'mahakim_and_places' | 'mahakim_catalog' | 'google_places';
}

export interface SavedCourt {
  id: string;
  placeId?: string;
  name: string;
  type: CourtType;
  typeLabel: string;
  city: string;
  officialSourceUrl: string;
  created_at: string;
}
