export type LeaderStructure = 'board' | 'leadership';
export type LeaderTier = 'root' | 'side' | 'child';
export type LocalizedString = string | Partial<Record<'en' | 'km' | 'ar', string>>;

export interface Leader {
  id: string;
  full_name: LocalizedString;
  position: LocalizedString;
  bio: string;
  email?: string;
  phone?: string;
  image_url?: string;
  social_facebook?: string;
  social_instagram?: string;
  social_linkedin?: string;
  structure: LeaderStructure;
  tier: LeaderTier;
  is_visible: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface LeaderFormData {
  full_name: LocalizedString;
  position: LocalizedString;
  bio: string;
  email?: string;
  phone?: string;
  image_url?: string;
  social_facebook?: string;
  social_instagram?: string;
  social_linkedin?: string;
  structure: LeaderStructure;
  tier: LeaderTier;
  is_visible: boolean;
  sort_order: number;
}

export function normalizeLocalizedString(value: unknown): LocalizedString {
  if (typeof value !== 'string') {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Partial<Record<'en' | 'km' | 'ar', string>>;
    }
    return '';
  }

  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Partial<Record<'en' | 'km' | 'ar', string>>;
    }
  } catch {
    return value;
  }
  return value;
}

export function localizedLeaderText(
  value: LocalizedString | undefined,
  language: 'en' | 'km' | 'ar',
): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value[language] ?? value.en ?? Object.values(value).find(Boolean) ?? '';
}
