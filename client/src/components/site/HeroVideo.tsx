'use client';

import { useEffect, useRef, useState } from 'react';
import { cldPoster, cldVideo, cx } from '@/lib/format';
import { Icon } from '@/components/Icon';

const SPEEDS = [1, 1.5, 2, 0.5];

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

/**
 * Homepage hero video in the Servolab "simulator" card, with custom controls:
 * play/pause, seek, time, speed, mute and fullscreen. Starts muted and looping
 * (browsers only allow muted autoplay); stays paused for reduced-motion users.
 */
export function HeroVideo({ src, poster, label }: { src: string; poster?: string; label?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {});
    const onFs = () => setFull(document.fullscreenElement === wrap.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  const seek = (value: number) => {
    if (video.current) video.current.currentTime = value;
    setTime(value);
  };
  const toggleMute = () => {
    if (!video.current) return;
    video.current.muted = !video.current.muted;
    setMuted(video.current.muted);
  };
  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    if (video.current) video.current.playbackRate = next;
    setSpeed(next);
  };
  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else wrap.current?.requestFullscreen?.().catch(() => {});
  };
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      toggle();
    } else if (e.key === 'm') toggleMute();
    else if (e.key === 'f') toggleFull();
    else if (e.key === 'ArrowRight') seek(Math.min(duration, time + 5));
    else if (e.key === 'ArrowLeft') seek(Math.max(0, time - 5));
  };

  const pct = duration ? (time / duration) * 100 : 0;
  const status = failed ? 'OFFLINE' : waiting ? 'BUFFERING' : playing ? 'PLAYING' : 'PAUSED';

  return (
    <div
      ref={wrap}
      onKeyDown={onKey}
      className={cx(
        'relative flex flex-col rounded-2xl border border-edge bg-night p-4 sm:p-5',
        full ? 'justify-center' : 'shadow-[12px_12px_0_var(--color-accent)]',
      )}
    >
      <div className="flex items-center justify-between gap-3 px-1 pb-3 font-mono text-xs text-soft">
        <span className="truncate">{label || 'SIM://servolab/demo'}</span>
        <span className={cx('flex shrink-0 items-center gap-1.5', playing && !waiting ? 'text-[#7ce0a3]' : 'text-soft')}>
          <span aria-hidden="true" className={cx('h-2 w-2 rounded-full', playing && !waiting ? 'animate-pulse bg-[#7ce0a3]' : 'bg-soft')} />
          {status}
        </span>
      </div>

      <div className="bg-blueprint-dark relative overflow-hidden rounded-lg border border-edge bg-graphite">
        {failed ? (
          <div className="flex aspect-video items-center justify-center p-6 text-center text-sm text-soft">This video couldn&apos;t load. Try refreshing the page.</div>
        ) : (
          <video
            ref={video}
            src={cldVideo(src)}
            poster={poster || cldPoster(src)}
            className={cx('block w-full object-cover', full ? 'max-h-[80vh]' : 'aspect-video')}
            muted
            loop
            playsInline
            preload="metadata"
            onClick={toggle}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onWaiting={() => setWaiting(true)}
            onPlaying={() => setWaiting(false)}
            onCanPlay={() => setWaiting(false)}
            onError={() => setFailed(true)}
            aria-label={label ? `Video: ${label}` : 'Servolab demo video'}
          />
        )}
        {!playing && !failed && (
          <button
            type="button"
            onClick={toggle}
            aria-label="Play video"
            className="absolute top-1/2 left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#0a0e1c] bg-accent text-[#14161b] shadow-[4px_4px_0_var(--color-ink)] transition hover:scale-105"
          >
            <Icon name="play" size={26} className="ml-1 fill-current" />
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="mt-3 flex items-center gap-2 font-mono text-xs text-[#e9e7e0] sm:gap-3">
        <button type="button" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#1f2640] hover:bg-edge">
          <Icon name={playing ? 'pause' : 'play'} size={16} className={playing ? '' : 'fill-current'} />
        </button>
        <span className="shrink-0 tabular-nums text-soft" aria-hidden="true">{fmt(time)} / {fmt(duration)}</span>
        <label htmlFor="hero-seek" className="sr-only">Seek</label>
        <input
          id="hero-seek"
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
          className="player-range min-w-0 flex-1"
          style={{ '--fill': `${pct}%` } as React.CSSProperties}
        />
        <button type="button" onClick={cycleSpeed} aria-label={`Playback speed ${speed}×, change`} className="h-9 shrink-0 rounded-md bg-[#1f2640] px-2 hover:bg-edge">
          {speed}×
        </button>
        <button type="button" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} aria-pressed={!muted} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#1f2640] hover:bg-edge">
          <Icon name={muted ? 'mute' : 'volume'} size={16} />
        </button>
        <button type="button" onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Full screen'} className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#1f2640] hover:bg-edge sm:flex">
          <Icon name={full ? 'shrink' : 'expand'} size={16} />
        </button>
      </div>
    </div>
  );
}
