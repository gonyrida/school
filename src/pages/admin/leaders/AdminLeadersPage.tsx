import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { OrgChart } from '@/components/sections/OrgChart';
import { useLanguage } from '@/hooks/useLanguage';
import { useLeaders } from '@/hooks/useLeaders';
import { useAuth } from '@/hooks/useAuth';
import {
  localizedLeaderText,
  type Leader,
  type LeaderFormData,
  type LeaderStructure,
  type LeaderTier,
  type LocalizedString,
} from '@/types/leader';

const STRUCTURES: Array<{ id: LeaderStructure; label: string }> = [
  { id: 'board', label: 'Board of Directors' },
  { id: 'leadership', label: 'Leadership Council' },
];
const TIERS: Array<{ id: LeaderTier; label: string }> = [
  { id: 'root', label: 'Root' },
  { id: 'side', label: 'Side' },
  { id: 'child', label: 'Child' },
];
const LANGUAGES: Array<{ id: 'en' | 'km' | 'ar'; label: string }> = [
  { id: 'en', label: 'EN' },
  { id: 'km', label: 'KM' },
  { id: 'ar', label: 'AR' },
];

function localizedDraft(value?: LocalizedString): Record<'en' | 'km' | 'ar', string> {
  if (typeof value === 'string') return { en: value, km: '', ar: '' };
  return { en: value?.en ?? '', km: value?.km ?? '', ar: value?.ar ?? '' };
}

function toMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) return String(error.message);
  return String(error);
}

interface LeaderFormModalProps {
  leader?: Leader;
  leaders: Leader[];
  defaultStructure: LeaderStructure;
  onSave: (data: LeaderFormData, previousRoot?: Leader) => Promise<void>;
  onClose: () => void;
  uploadImage: (file: File, id: string) => Promise<string>;
  deleteImage: (url?: string) => Promise<void>;
}

function LeaderFormModal({
  leader,
  leaders,
  defaultStructure,
  onSave,
  onClose,
  uploadImage,
  deleteImage,
}: LeaderFormModalProps) {
  const { language } = useLanguage();
  const [form, setForm] = useState<LeaderFormData>({
    full_name: leader?.full_name ?? { en: '', km: '', ar: '' },
    position: leader?.position ?? { en: '', km: '', ar: '' },
    bio: leader?.bio ?? '',
    email: leader?.email ?? '',
    phone: leader?.phone ?? '',
    image_url: leader?.image_url ?? '',
    social_facebook: leader?.social_facebook ?? '',
    social_instagram: leader?.social_instagram ?? '',
    social_linkedin: leader?.social_linkedin ?? '',
    structure: leader?.structure ?? defaultStructure,
    tier: leader?.tier ?? 'child',
    is_visible: leader?.is_visible !== false,
    sort_order: leader?.sort_order ?? 0,
  });
  const [activeLanguage, setActiveLanguage] = useState<'en' | 'km' | 'ar'>('en');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [rootToMove, setRootToMove] = useState<Leader | undefined>();
  const [formError, setFormError] = useState('');
  const [previewUrl, setPreviewUrl] = useState(leader?.image_url ?? '');
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadId = useRef(leader?.id ?? crypto.randomUUID());
  const pendingImageUrl = useRef<string | undefined>();

  const setLocalizedField = (field: 'full_name' | 'position', lang: 'en' | 'km' | 'ar', value: string) => {
    setForm((current) => ({
      ...current,
      [field]: { ...localizedDraft(current[field]), [lang]: value },
    }));
    setErrors((current) => ({ ...current, [field]: '' }));
  };

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    for (const field of ['full_name', 'position'] as const) {
      if (!Object.values(localizedDraft(form[field])).some((value) => value.trim())) {
        nextErrors[field] = field === 'full_name' ? 'Enter a name in at least one language.' : 'Enter a role in at least one language.';
      }
    }
    if (form.structure === 'board' && form.tier === 'side') {
      nextErrors.tier = 'The Board of Directors does not support side members.';
    }
    if (form.tier === 'side') {
      const currentSideCount = leaders.filter((item) =>
        item.structure === form.structure &&
        item.tier === 'side' &&
        item.id !== leader?.id
      ).length;
      if (currentSideCount >= 2) nextErrors.tier = 'The Leadership Council supports at most two side members.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const persist = async (previousRoot?: Leader) => {
    setFormError('');
    setSaving(true);
    try {
      await onSave(form, previousRoot);
      if (leader?.image_url && leader.image_url !== form.image_url) {
        await deleteImage(leader.image_url);
      }
      pendingImageUrl.current = undefined;
      onClose();
    } catch (error) {
      setFormError(toMessage(error));
    } finally {
      setSaving(false);
      setRootToMove(undefined);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    const existingRoot = form.tier === 'root'
      ? leaders.find((item) =>
          item.structure === form.structure &&
          item.tier === 'root' &&
          item.id !== leader?.id
        )
      : undefined;
    if (existingRoot) {
      setRootToMove(existingRoot);
      return;
    }
    await persist();
  };

  const handleImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((current) => ({ ...current, image: 'Choose an image file.' }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((current) => ({ ...current, image: 'Image must be 5 MB or smaller.' }));
      return;
    }

    const localUrl = URL.createObjectURL(file);
    setPreviewUrl(localUrl);
    setUploading(true);
    setErrors((current) => ({ ...current, image: '' }));
    try {
      const imageUrl = await uploadImage(file, uploadId.current);
      if (pendingImageUrl.current) {
        try {
          await deleteImage(pendingImageUrl.current);
        } catch (error) {
          try {
            await deleteImage(imageUrl);
          } catch (cleanupError) {
            throw new Error(`${toMessage(error)} Photo cleanup failed: ${toMessage(cleanupError)}`);
          }
          throw error;
        }
      }
      pendingImageUrl.current = imageUrl;
      setForm((current) => ({ ...current, image_url: imageUrl }));
      setPreviewUrl(imageUrl);
    } catch (error) {
      setPreviewUrl(form.image_url ?? '');
      setErrors((current) => ({ ...current, image: toMessage(error) }));
    } finally {
      URL.revokeObjectURL(localUrl);
      setUploading(false);
    }
  };

  const handleRemoveImage = async () => {
    if (pendingImageUrl.current) {
      try {
        await deleteImage(pendingImageUrl.current);
        pendingImageUrl.current = undefined;
      } catch (error) {
        setErrors((current) => ({ ...current, image: toMessage(error) }));
        return;
      }
    }
    setForm((current) => ({ ...current, image_url: '' }));
    setPreviewUrl('');
  };

  const handleClose = async () => {
    if (saving || uploading) return;
    if (pendingImageUrl.current) {
      try {
        await deleteImage(pendingImageUrl.current);
      } catch (error) {
        setFormError(`Could not clean up the uploaded photo: ${toMessage(error)}`);
        return;
      }
    }
    onClose();
  };

  const childCount = leaders.filter((item) =>
    item.structure === form.structure &&
    item.tier === 'child' &&
    item.id !== leader?.id
  ).length + (form.tier === 'child' ? 1 : 0);
  const draftLeader: Leader = {
    ...form,
    id: leader?.id ?? 'draft-leader',
    image_url: previewUrl,
  };
  const previewLeaders = [
    ...leaders
      .filter((item) => item.id !== leader?.id)
      .map((item) =>
        item.id === rootToMove?.id ||
        (form.tier === 'root' && item.structure === form.structure && item.tier === 'root')
          ? { ...item, tier: 'child' as const }
          : item
      ),
    draftLeader,
  ];

  const localizedInputs = (field: 'full_name' | 'position', label: string) => (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-ink-700">{label} *</label>
      <div className="mb-2 flex gap-1" role="tablist" aria-label={`${label} language`}>
        {LANGUAGES.map(({ id, label: languageLabel }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeLanguage === id}
            onClick={() => setActiveLanguage(id)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
              activeLanguage === id ? 'bg-brand-700 text-white' : 'bg-surface-muted text-ink-500'
            }`}
          >
            {languageLabel}
          </button>
        ))}
      </div>
      <input
        value={localizedDraft(form[field])[activeLanguage]}
        dir={activeLanguage === 'ar' ? 'rtl' : 'ltr'}
        onChange={(event) => setLocalizedField(field, activeLanguage, event.target.value)}
        className="input-field"
      />
      {errors[field] && <p className="mt-1 text-xs text-red-600">{errors[field]}</p>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leader-form-title"
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
      >
        <form onSubmit={handleSubmit}>
          <header className="sticky top-0 z-10 flex items-center justify-between border-b border-ink-300/10 bg-white px-6 py-4">
            <h2 id="leader-form-title" className="font-display text-lg font-bold text-ink-900">
              {leader ? 'Edit member' : 'Add member'}
            </h2>
            <button type="button" onClick={handleClose} disabled={saving || uploading} aria-label="Close form" className="rounded-lg p-2 hover:bg-surface-muted disabled:opacity-50">
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="space-y-5 px-6 py-5">
            {formError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError}</p>}
            <div className="flex items-start gap-4">
              <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-ink-300/20 bg-surface-muted">
                {previewUrl ? (
                  <img src={previewUrl} alt="Photo preview" className="h-full w-full object-cover" />
                ) : (
                  <UserRound className="h-8 w-8 text-ink-300" />
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <input ref={fileRef} type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="btn-outline text-sm">
                  <Upload className="h-4 w-4" /> {uploading ? 'Uploading…' : previewUrl ? 'Replace photo' : 'Upload photo'}
                </button>
                {previewUrl && (
                  <button type="button" onClick={handleRemoveImage} disabled={uploading} className="btn-outline text-sm text-red-600">
                    Remove photo
                  </button>
                )}
                <p className="w-full text-xs text-ink-400">Image files only; maximum 5 MB.</p>
                {errors.image && <p role="alert" className="w-full text-xs text-red-600">{errors.image}</p>}
              </div>
            </div>

            {localizedInputs('full_name', 'Name')}
            {localizedInputs('position', 'Role / position')}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="leader-structure" className="mb-1.5 block text-sm font-semibold text-ink-700">Structure *</label>
                <select
                  id="leader-structure"
                  value={form.structure}
                  onChange={(event) => setForm((current) => ({ ...current, structure: event.target.value as LeaderStructure }))}
                  className="input-field"
                >
                  {STRUCTURES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="leader-tier" className="mb-1.5 block text-sm font-semibold text-ink-700">Tier *</label>
                <select
                  id="leader-tier"
                  value={form.tier}
                  onChange={(event) => {
                    setForm((current) => ({ ...current, tier: event.target.value as LeaderTier }));
                    setErrors((current) => ({ ...current, tier: '' }));
                  }}
                  className="input-field"
                >
                  {TIERS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
                {errors.tier && <p className="mt-1 text-xs text-red-600">{errors.tier}</p>}
              </div>
            </div>
            {form.structure === 'board' && form.tier === 'side' && (
              <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Board members cannot use the Side tier.</p>
            )}
            {form.tier === 'side' && form.structure === 'leadership' &&
              leaders.filter((item) => item.structure === 'leadership' && item.tier === 'side' && item.id !== leader?.id).length >= 2 && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">The Leadership Council supports at most two side members.</p>
              )}
            {childCount > 8 && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">More than eight children may make this chart crowded.</p>
            )}
            <label className="flex items-center justify-between rounded-xl bg-surface-muted px-4 py-3 text-sm font-medium text-ink-700">
              Visible on public chart
              <input
                type="checkbox"
                checked={form.is_visible}
                onChange={(event) => setForm((current) => ({ ...current, is_visible: event.target.checked }))}
                className="h-4 w-4 accent-brand-700"
              />
            </label>
            <div>
              <label htmlFor="leader-bio" className="mb-1.5 block text-sm font-semibold text-ink-700">Bio (optional)</label>
              <textarea id="leader-bio" value={form.bio} onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))} rows={3} className="input-field resize-y" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="leader-email" className="mb-1.5 block text-sm font-semibold text-ink-700">Email (optional)</label>
                <input id="leader-email" type="email" value={form.email ?? ''} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} className="input-field" />
              </div>
              <div>
                <label htmlFor="leader-phone" className="mb-1.5 block text-sm font-semibold text-ink-700">Phone (optional)</label>
                <input id="leader-phone" type="tel" value={form.phone ?? ''} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} className="input-field" />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {([
                ['social_facebook', 'Facebook'],
                ['social_instagram', 'Instagram'],
                ['social_linkedin', 'LinkedIn'],
              ] as const).map(([field, label]) => (
                <div key={field}>
                  <label htmlFor={field} className="mb-1.5 block text-sm font-semibold text-ink-700">{label}</label>
                  <input id={field} type="url" value={form[field] ?? ''} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} className="input-field" />
                </div>
              ))}
            </div>
            {rootToMove && (
              <div role="alertdialog" aria-modal="true" className="rounded-xl border border-amber-300 bg-amber-50 p-4">
                <p className="text-sm text-amber-900">
                  {localizedLeaderText(rootToMove.full_name, 'en')} is currently the root. Move them to Child and assign this member as the new root?
                </p>
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => setRootToMove(undefined)} className="btn-outline text-sm">Cancel</button>
                  <button type="button" disabled={saving} onClick={() => void persist(rootToMove)} className="btn-primary text-sm">
                    {saving ? 'Saving…' : 'Move and assign root'}
                  </button>
                </div>
              </div>
            )}
            <section className="rounded-xl border border-ink-300/10" aria-label="Live draft preview">
              <h3 className="border-b border-ink-300/10 px-4 py-3 text-sm font-bold text-ink-700">Live preview</h3>
              <div className="max-h-[28rem] overflow-auto">
                <OrgChart leaders={previewLeaders} variant={form.structure} language={language} />
              </div>
            </section>
          </div>

          <footer className="sticky bottom-0 flex justify-end gap-3 border-t border-ink-300/10 bg-white px-6 py-4">
            <button type="button" onClick={handleClose} disabled={saving || uploading} className="btn-outline">Cancel</button>
            <button type="submit" disabled={saving || uploading || Boolean(rootToMove)} className="btn-primary">
              {saving ? 'Saving…' : 'Save member'}
            </button>
          </footer>
        </form>
      </motion.div>
    </div>
  );
}

function TierLabel({ tier }: { tier: LeaderTier }) {
  const label = tier === 'child' ? 'Children' : tier === 'side' ? 'Side members' : 'Root';
  return <h3 id={`admin-tier-${tier}`} className="mb-3 text-sm font-bold uppercase tracking-wide text-ink-500">{label}</h3>;
}

export default function AdminLeadersPage() {
  const { leaders, loading, error, createLeader, updateLeader, deleteLeader, uploadImage, deleteImage, reorderLeaders, refetch } = useLeaders({ includeHidden: true });
  const { role } = useAuth();
  const { language } = useLanguage();
  const [activeStructure, setActiveStructure] = useState<LeaderStructure>('board');
  const [editing, setEditing] = useState<Leader | undefined>();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Leader | undefined>();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState('');
  const [busy, setBusy] = useState(false);
  const isAdmin = role === 'admin';
  const structureLeaders = useMemo(
    () => leaders.filter((leader) => leader.structure === activeStructure),
    [leaders, activeStructure],
  );

  const handleSave = async (data: LeaderFormData, previousRoot?: Leader) => {
    setPageError('');
    const nextTierOrder = leaders
      .filter((leader) => leader.structure === data.structure && leader.tier === data.tier && leader.id !== editing?.id && leader.id !== previousRoot?.id)
      .reduce((max, leader) => Math.max(max, leader.sort_order), -1) + 1;
    try {
      if (previousRoot) {
        const childOrder = leaders
          .filter((item) => item.structure === previousRoot.structure && item.tier === 'child')
          .reduce((max, item) => Math.max(max, item.sort_order), -1) + 1;
        await updateLeader(previousRoot.id, { tier: 'child', sort_order: childOrder });
      }
      const saveData = {
        ...data,
        sort_order: editing && editing.structure === data.structure && editing.tier === data.tier
          ? editing.sort_order
          : nextTierOrder,
      };
      if (editing) await updateLeader(editing.id, saveData);
      else await createLeader(saveData);
      toast.success(editing ? 'Member updated.' : 'Member added.');
      setModalOpen(false);
      setEditing(undefined);
    } catch (saveError) {
      setPageError(`Could not save member: ${toMessage(saveError)}`);
      throw saveError;
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setPageError('');
    setBusy(true);
    try {
      await deleteLeader(deleteTarget.id);
      await deleteImage(deleteTarget.image_url);
      toast.success('Member deleted.');
      setDeleteTarget(undefined);
    } catch (deleteError) {
      setPageError(`Could not delete member: ${toMessage(deleteError)}`);
      await refetch();
    } finally {
      setBusy(false);
    }
  };

  const moveWithinTier = async (leader: Leader, offset: number) => {
    const tierLeaders = structureLeaders
      .filter((item) => item.tier === leader.tier)
      .sort((a, b) => a.sort_order - b.sort_order);
    const from = tierLeaders.findIndex((item) => item.id === leader.id);
    const to = from + offset;
    if (from < 0 || to < 0 || to >= tierLeaders.length) return;
    const [item] = tierLeaders.splice(from, 1);
    tierLeaders.splice(to, 0, item);
    await saveOrder(tierLeaders);
  };

  const saveOrder = async (ordered: Leader[]) => {
    setPageError('');
    try {
      await reorderLeaders(ordered);
      toast.success('Order saved.');
    } catch (reorderError) {
      setPageError(`Could not save the new order: ${toMessage(reorderError)}`);
    }
  };

  const dropOn = (target: Leader) => {
    if (!draggingId || draggingId === target.id) return;
    const tierLeaders = structureLeaders
      .filter((item) => item.tier === target.tier)
      .sort((a, b) => a.sort_order - b.sort_order);
    const from = tierLeaders.findIndex((item) => item.id === draggingId);
    const to = tierLeaders.findIndex((item) => item.id === target.id);
    if (from < 0 || to < 0) return;
    const [item] = tierLeaders.splice(from, 1);
    tierLeaders.splice(to, 0, item);
    void saveOrder(tierLeaders);
  };

  const handleDeleteConfirm = (leader: Leader) => {
    setDeleteTarget(leader);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink-900">Leadership structures</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-500">
            Manage the Board of Directors and Leadership Council charts. Reordering applies within a tier only; root is assigned by tier, not list position.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => { setEditing(undefined); setModalOpen(true); }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" /> Add member
          </button>
        )}
      </header>

      <div role="tablist" aria-label="Choose leadership structure" className="flex flex-wrap gap-2">
        {STRUCTURES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeStructure === id}
            onClick={() => setActiveStructure(id)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              activeStructure === id ? 'bg-brand-700 text-white' : 'bg-white text-ink-500 hover:bg-brand-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!isAdmin && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Editors can view charts; only administrators can change leadership records.</p>}
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div><strong>Unable to load leaders.</strong> {error}</div>
        </div>
      )}
      {pageError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{pageError}</p>}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section aria-label={`${STRUCTURES.find(({ id }) => id === activeStructure)?.label} members`} className="min-w-0">
          {loading ? (
            <div className="space-y-3" aria-label="Loading leaders">
              {[1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-2xl bg-surface-muted" />)}
            </div>
          ) : !error && structureLeaders.length === 0 ? (
            <div className="card p-10 text-center">
              <UserRound className="mx-auto mb-3 h-10 w-10 text-ink-300" />
              <p className="font-medium text-ink-700">No members yet. Add the first one.</p>
              {isAdmin && (
                <button type="button" onClick={() => { setEditing(undefined); setModalOpen(true); }} className="btn-primary mt-4">
                  <Plus className="h-4 w-4" /> Add member
                </button>
              )}
            </div>
          ) : !error && (
            <div className="space-y-6">
              {TIERS.map(({ id: tier }) => {
                const items = structureLeaders
                  .filter((leader) => leader.tier === tier)
                  .sort((a, b) => a.sort_order - b.sort_order);
                if (!items.length) return null;
                return (
                  <section key={tier} aria-labelledby={`admin-tier-${tier}`}>
                    <TierLabel tier={tier} />
                    <div className="space-y-3">
                      {items.map((leader, index) => (
                        <article
                          key={leader.id}
                          draggable={isAdmin}
                          onDragStart={() => setDraggingId(leader.id)}
                          onDragOver={(event) => { if (draggingId) event.preventDefault(); }}
                          onDrop={(event) => { event.preventDefault(); dropOn(leader); setDraggingId(null); }}
                          onDragEnd={() => setDraggingId(null)}
                          className={`card flex items-center gap-3 p-3 ${draggingId === leader.id ? 'opacity-50' : ''}`}
                        >
                          {isAdmin && <GripVertical className="h-5 w-5 shrink-0 cursor-grab text-ink-300" aria-hidden="true" />}
                          {leader.image_url ? (
                            <img src={leader.image_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-ink-300">
                              <UserRound className="h-6 w-6" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-semibold text-ink-900">{localizedLeaderText(leader.full_name, language)}</p>
                              {leader.tier === 'root' && <span className="rounded-full bg-brand-700 px-2 py-0.5 text-xs text-white">Root</span>}
                              {!leader.is_visible && <span className="rounded-full bg-ink-100 px-2 py-0.5 text-xs text-ink-500">Hidden</span>}
                            </div>
                            <p className="truncate text-xs text-ink-400">{localizedLeaderText(leader.position, language)}</p>
                          </div>
                          {isAdmin && (
                            <div className="flex shrink-0 items-center gap-1">
                              {tier !== 'root' && (
                                <button type="button" onClick={() => void moveWithinTier(leader, -1)} disabled={index === 0} aria-label={`Move ${localizedLeaderText(leader.full_name, language)} up`} className="rounded-lg p-2 text-ink-500 hover:bg-surface-muted disabled:opacity-30">
                                  <ArrowUp className="h-4 w-4" />
                                </button>
                              )}
                              {tier !== 'root' && (
                                <button type="button" onClick={() => void moveWithinTier(leader, 1)} disabled={index === items.length - 1} aria-label={`Move ${localizedLeaderText(leader.full_name, language)} down`} className="rounded-lg p-2 text-ink-500 hover:bg-surface-muted disabled:opacity-30">
                                  <ArrowDown className="h-4 w-4" />
                                </button>
                              )}
                              <button type="button" onClick={() => { setEditing(leader); setModalOpen(true); }} aria-label={`Edit ${localizedLeaderText(leader.full_name, language)}`} className="rounded-lg p-2 text-ink-500 hover:bg-surface-muted">
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={() => handleDeleteConfirm(leader)} aria-label={`Delete ${localizedLeaderText(leader.full_name, language)}`} className="rounded-lg p-2 text-red-500 hover:bg-red-50">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </section>

        <section className="min-w-0 rounded-2xl border border-ink-300/10 bg-white" aria-label="Live chart preview">
          <h2 className="border-b border-ink-300/10 px-4 py-3 text-sm font-bold text-ink-700">Live chart preview</h2>
          {loading || error ? (
            <p className="p-5 text-sm text-ink-400">{loading ? 'Loading preview…' : 'Preview unavailable until leaders load.'}</p>
          ) : (
            <OrgChart
              leaders={structureLeaders.filter((leader) => leader.is_visible)}
              variant={activeStructure}
              language={language}
            />
          )}
        </section>
      </div>

      <AnimatePresence>
        {modalOpen && isAdmin && (
          <LeaderFormModal
            leader={editing}
            leaders={leaders}
            defaultStructure={activeStructure}
            onSave={handleSave}
            onClose={() => { setModalOpen(false); setEditing(undefined); }}
            uploadImage={uploadImage}
            deleteImage={deleteImage}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <h2 className="text-lg font-bold text-ink-900">Delete member?</h2>
              <p className="mt-2 text-sm text-ink-500">
                Delete {localizedLeaderText(deleteTarget.full_name, 'en')} and remove their photo?
              </p>
              {deleteTarget.tier === 'root' && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">This is the root. The chart will have no root until another is assigned.</p>}
              {pageError && <p role="alert" className="mt-3 text-sm text-red-700">{pageError}</p>}
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" disabled={busy} onClick={() => setDeleteTarget(undefined)} className="btn-outline">Cancel</button>
                <button type="button" disabled={busy} onClick={() => void handleDelete()} className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  <Trash2 className="h-4 w-4" /> {busy ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
