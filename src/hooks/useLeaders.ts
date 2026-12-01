import { useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Leader, LeaderFormData, LeaderStructure } from '@/types/leader';
import { normalizeLocalizedString } from '@/types/leader';

const STATIC_LEADERS: Leader[] = [
  { id: 'board-root', full_name: 'School Board', position: 'Board Chair', bio: '', structure: 'board', tier: 'root', is_visible: true, sort_order: 0 },
  { id: 'board-child-1', full_name: 'Board Member One', position: 'Board Member', bio: '', structure: 'board', tier: 'child', is_visible: true, sort_order: 0 },
  { id: 'board-child-2', full_name: 'Board Member Two', position: 'Board Member', bio: '', structure: 'board', tier: 'child', is_visible: true, sort_order: 1 },
  { id: 'board-child-3', full_name: 'Board Member Three', position: 'Board Member', bio: '', structure: 'board', tier: 'child', is_visible: true, sort_order: 2 },
  { id: 'board-child-4', full_name: 'Board Member Four', position: 'Board Member', bio: '', structure: 'board', tier: 'child', is_visible: true, sort_order: 3 },
  { id: 'leadership-root', full_name: 'Dr. Ahmad Al-Hassan', position: 'Principal', bio: '', structure: 'leadership', tier: 'root', is_visible: true, sort_order: 0 },
  { id: 'leadership-side-1', full_name: 'Sarah Ibrahim', position: 'Vice Principal', bio: '', structure: 'leadership', tier: 'side', is_visible: true, sort_order: 0 },
  { id: 'leadership-side-2', full_name: 'Mohammed Yusuf', position: 'Deputy Principal', bio: '', structure: 'leadership', tier: 'side', is_visible: true, sort_order: 1 },
  { id: 'leadership-child-1', full_name: 'Fatima Noor', position: 'Head of Academics', bio: '', structure: 'leadership', tier: 'child', is_visible: true, sort_order: 0 },
  { id: 'leadership-child-2', full_name: 'Omar Khalid', position: 'Head of Student Affairs', bio: '', structure: 'leadership', tier: 'child', is_visible: true, sort_order: 1 },
  { id: 'leadership-child-3', full_name: 'Amina Hassan', position: 'Head of Languages', bio: '', structure: 'leadership', tier: 'child', is_visible: true, sort_order: 2 },
  { id: 'leadership-child-4', full_name: 'Yusuf Rahman', position: 'Head of Islamic Studies', bio: '', structure: 'leadership', tier: 'child', is_visible: true, sort_order: 3 },
  { id: 'leadership-child-5', full_name: 'Maryam Ali', position: 'Head of Early Years', bio: '', structure: 'leadership', tier: 'child', is_visible: true, sort_order: 4 },
  { id: 'leadership-child-6', full_name: 'Khalid Mansour', position: 'Head of Elementary', bio: '', structure: 'leadership', tier: 'child', is_visible: true, sort_order: 5 },
  { id: 'leadership-child-7', full_name: 'Noor Ibrahim', position: 'Head of Operations', bio: '', structure: 'leadership', tier: 'child', is_visible: true, sort_order: 6 },
];

type UseLeadersOptions = {
  structure?: LeaderStructure;
  includeHidden?: boolean;
};

function normalizeLeader(row: Record<string, unknown>): Leader {
  return {
    ...row,
    full_name: normalizeLocalizedString(row.full_name),
    position: normalizeLocalizedString(row.position),
    structure: row.structure === 'board' ? 'board' : 'leadership',
    tier: row.tier === 'root' || row.tier === 'side' ? row.tier : 'child',
    is_visible: row.is_visible !== false,
  } as Leader;
}

function serializeLocalized(value: LeaderFormData['full_name']): string {
  return typeof value === 'string' ? value : JSON.stringify(value);
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message);
  }
  return String(error);
}

function serializeForm(data: Partial<LeaderFormData>) {
  return {
    ...data,
    ...(data.full_name !== undefined && { full_name: serializeLocalized(data.full_name) }),
    ...(data.position !== undefined && { position: serializeLocalized(data.position) }),
  };
}

function mediaPathFromUrl(imageUrl: string): string | null {
  const marker = '/storage/v1/object/public/media/';
  try {
    const url = new URL(imageUrl);
    const markerIndex = url.pathname.indexOf(marker);
    if (markerIndex < 0) return null;
    return decodeURIComponent(url.pathname.slice(markerIndex + marker.length));
  } catch {
    return null;
  }
}

export function useLeaders(options: UseLeadersOptions = {}) {
  const { structure, includeHidden = false } = options;
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLeaders = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured) {
      const sample = structure
        ? STATIC_LEADERS.filter((leader) => leader.structure === structure)
        : STATIC_LEADERS;
      setLeaders(includeHidden ? sample : sample.filter((leader) => leader.is_visible));
      setLoading(false);
      return;
    }

    try {
      let query = supabase.from('leaders').select('*').order('sort_order', { ascending: true });
      if (structure) query = query.eq('structure', structure);
      if (!includeHidden) query = query.eq('is_visible', true);
      const { data, error: fetchError } = await query;
      if (fetchError) throw fetchError;
      setLeaders((data ?? []).map((row) => normalizeLeader(row as Record<string, unknown>)));
    } catch (fetchError) {
      const message = errorMessage(fetchError);
      console.error('Failed to fetch leaders:', fetchError);
      setLeaders([]);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [includeHidden, structure]);

  useEffect(() => {
    void fetchLeaders();
  }, [fetchLeaders]);

  const createLeader = useCallback(async (data: LeaderFormData): Promise<Leader> => {
    if (!isSupabaseConfigured) {
      const created = normalizeLeader({ ...data, id: crypto.randomUUID() });
      setLeaders((prev) => [...prev, created]);
      return created;
    }

    const { data: created, error: createError } = await supabase
      .from('leaders')
      .insert(serializeForm(data))
      .select()
      .single();
    if (createError) throw createError;
    await fetchLeaders();
    return normalizeLeader(created as Record<string, unknown>);
  }, [fetchLeaders]);

  const updateLeader = useCallback(async (id: string, data: Partial<LeaderFormData>): Promise<void> => {
    if (!isSupabaseConfigured) {
      setLeaders((prev) => prev.map((leader) => leader.id === id ? normalizeLeader({ ...leader, ...data }) : leader));
      return;
    }

    const { data: updated, error: updateError } = await supabase
      .from('leaders')
      .update({ ...serializeForm(data), updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updated) throw new Error('Leader was not updated; it may have been deleted or you may not have permission.');
    await fetchLeaders();
  }, [fetchLeaders]);

  const deleteLeader = useCallback(async (id: string): Promise<void> => {
    if (!isSupabaseConfigured) {
      setLeaders((prev) => prev.filter((leader) => leader.id !== id));
      return;
    }
    const { data: deleted, error: deleteError } = await supabase
      .from('leaders')
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (deleteError) throw deleteError;
    if (!deleted) throw new Error('Leader was not deleted; it may already be gone or you may not have permission.');
    await fetchLeaders();
  }, [fetchLeaders]);

  const uploadImage = useCallback(async (file: File, leaderId: string): Promise<string> => {
    if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
    if (file.size > 5 * 1024 * 1024) throw new Error('Image must be 5 MB or smaller.');
    if (!isSupabaseConfigured) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read the image file.'));
        reader.readAsDataURL(file);
      });
    }

    const extension = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'image';
    const path = `leaders/${leaderId}-${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from('media')
      .upload(path, file, { upsert: false, contentType: file.type });
    if (uploadError) throw uploadError;
    return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
  }, []);

  const deleteImage = useCallback(async (imageUrl?: string): Promise<void> => {
    if (!isSupabaseConfigured || !imageUrl) return;
    const path = mediaPathFromUrl(imageUrl);
    if (!path) return;
    const { error: removeError } = await supabase.storage.from('media').remove([path]);
    if (removeError) throw removeError;
  }, []);

  const reorderLeaders = useCallback(async (reordered: Leader[]): Promise<void> => {
    if (reordered.length === 0) return;
    const tier = reordered[0].tier;
    const structureValue = reordered[0].structure;
    if (reordered.some((leader) => leader.tier !== tier || leader.structure !== structureValue)) {
      throw new Error('Reordering is limited to one structure and tier.');
    }
    const ordered = reordered.map((leader, index) => ({ ...leader, sort_order: index }));
    setLeaders((current) => current.map((leader) => {
      const replacement = ordered.find((item) => item.id === leader.id);
      return replacement ?? leader;
    }));
    if (!isSupabaseConfigured) return;

    const { error: reorderError } = await supabase
      .from('leaders')
      .upsert(ordered.map(({ id, sort_order }) => ({ id, sort_order })));
    if (reorderError) {
      await fetchLeaders();
      throw reorderError;
    }
  }, [fetchLeaders]);

  return {
    leaders,
    loading,
    error,
    createLeader,
    updateLeader,
    deleteLeader,
    uploadImage,
    deleteImage,
    reorderLeaders,
    refetch: fetchLeaders,
  };
}
