'use client';

import { useEffect, useState } from 'react';
import { api, revalidateSite } from '@/lib/api';
import { pickFile, uploadToCloudinary } from '@/lib/upload';
import type { Media, SiteSettings } from '@/lib/types';
import { AdminPage, useAdmin } from '@/components/admin/AdminShell';
import { ImageField, Panel } from '@/components/admin/Fields';
import { HeroVideo } from '@/components/site/HeroVideo';
import { RobotArm } from '@/components/site/RobotArm';
import { Icon } from '@/components/Icon';

type Draft = { video: { url: string; publicId?: string } | null; poster?: Media; label: string };

export default function HomepageSettingsPage() {
  const { toast } = useAdmin();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [savedJson, setSavedJson] = useState('');
  const [upload, setUpload] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ settings: SiteSettings }>('/settings')
      .then(({ settings }) => {
        const v = settings.heroVideo;
        const d: Draft = {
          video: v?.url ? { url: v.url, publicId: v.publicId } : null,
          poster: v?.posterUrl ? { url: v.posterUrl, publicId: v.posterPublicId } : undefined,
          label: settings.heroLabel || '',
        };
        setDraft(d);
        setSavedJson(JSON.stringify(d));
      })
      .catch((e) => toast(e.message, 'error'));
  }, [toast]);

  const dirty = draft !== null && JSON.stringify(draft) !== savedJson;

  async function chooseVideo() {
    const file = await pickFile('video/*');
    if (!file) return;
    setUpload(0);
    try {
      const res = await uploadToCloudinary(file, 'video', setUpload);
      setDraft((d) => (d ? { ...d, video: { url: res.url, publicId: res.publicId } } : d));
      toast('Video uploaded — check the preview, then Save');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setUpload(null);
    }
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    try {
      await api('/settings', {
        method: 'PUT',
        body: {
          heroLabel: draft.label,
          heroVideo: draft.video ? { ...draft.video, posterUrl: draft.poster?.url, posterPublicId: draft.poster?.publicId } : null,
        },
      });
      await revalidateSite();
      setSavedJson(JSON.stringify(draft));
      toast(draft.video ? 'Homepage video is live' : 'Video removed — homepage shows the illustration');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminPage
      eyebrow="// site"
      title="Homepage"
      actions={
        <>
          <a href="/" target="_blank" className="btn-outline"><Icon name="external" size={16} /> View homepage</a>
          <button className="btn-primary" onClick={save} disabled={!dirty || saving}>{saving ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}</button>
        </>
      }
    >
      {!draft ? (
        <p className="font-mono text-sm text-muted">Loading…</p>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Panel title="Hero preview — exactly as visitors will see it">
            <div className="mx-auto max-w-2xl py-2 pr-3">
              {draft.video ? (
                <HeroVideo key={draft.video.url + (draft.poster?.url || '')} src={draft.video.url} poster={draft.poster?.url} label={draft.label} />
              ) : (
                <RobotArm />
              )}
            </div>
            {!draft.video && <p className="mt-4 text-center text-sm text-muted">No video yet, so the homepage shows the robot-arm illustration.</p>}
          </Panel>

          <div className="flex flex-col gap-6">
            <Panel title="Hero video">
              <div className="flex flex-col gap-3">
                <button type="button" className="btn-dark" onClick={chooseVideo} disabled={upload !== null}>
                  <Icon name="video" size={16} /> {upload !== null ? `Uploading… ${upload}%` : draft.video ? 'Replace video' : 'Upload video'}
                </button>
                {upload !== null && (
                  <div className="h-2 rounded-full bg-grid" role="progressbar" aria-valuenow={upload} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
                    <div className="h-2 rounded-full bg-accent transition-all" style={{ width: `${upload}%` }} />
                  </div>
                )}
                {draft.video && (
                  <button type="button" className="btn-danger" onClick={() => setDraft({ ...draft, video: null, poster: undefined })}>
                    <Icon name="trash" size={16} /> Remove video
                  </button>
                )}
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
                  <li>MP4, landscape (16:9), up to 100 MB on Cloudinary&apos;s free plan.</li>
                  <li>It plays muted and on a loop, so a 10–30 second clip without voice-over works best.</li>
                  <li>Replacing or removing it deletes the old file from Cloudinary when you save.</li>
                </ul>
              </div>
            </Panel>

            <Panel title="Card details">
              <div className="flex flex-col gap-4">
                <div>
                  <label htmlFor="hero-label" className="label">Top bar label</label>
                  <input id="hero-label" maxLength={60} value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} className="input font-mono text-sm" placeholder="SIM://servolab/demo" />
                  <p className="hint">Small text above the video, e.g. “SIM://soccer-bot/match-01”.</p>
                </div>
                {draft.video && (
                  <div>
                    <ImageField label="Poster image (optional)" value={draft.poster} onChange={(m) => setDraft({ ...draft, poster: m })} />
                    <p className="hint">Shown before the video starts. If empty, the first frame of the video is used.</p>
                  </div>
                )}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </AdminPage>
  );
}
