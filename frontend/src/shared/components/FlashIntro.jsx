/**
 * The opening screen (Admin > Banner Manager > Flash Screens): the Mithilakart banner full screen for a few
 * seconds, then the promo video, which can be closed only after the admin's seconds. The banner then moves into
 * its place under the header (the element marked data-flash-image="mithilakart").
 *
 * Plays once, when the app is opened on its home, login or signup page (the Android app opens on login). A
 * refresh or a later visit to home does not play it. `?intro=preview` plays it again for the admin.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Play, Volume2, VolumeX, X } from 'lucide-react';
import { refreshPublicConfig, useFlashScreens } from '../config/publicConfig';
import { useFlashIntroStore } from '../config/flashIntroStore';
import { getImageUrl } from '../utils/imageUtils';
import { flashRatio } from '../utils/flashShape';

const SEEN_KEY = 'mk_flash_intro_seen';
const OPENED_KEY = 'mk_app_opened'; // kept for the app session, so a refresh is not taken for a new opening
const HOME_PATH = /^\/(vendor\/?)?(home\/?)?$/;
const AUTH_PATH = /^\/(vendor\/)?(login|signup)\/?$/;
const CONFIG_WAIT_MS = 2500;
const IMAGE_WAIT_MS = 1500;
const DOCK_MS = 800;
const STALL_SECONDS = 8;

const today = () => new Date().toDateString();

function alreadyShown(repeat) {
  try {
    return repeat === 'daily' ? localStorage.getItem(SEEN_KEY) === today() : sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberShown() {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
    localStorage.setItem(SEEN_KEY, today());
  } catch { /* storage blocked: it may show again */ }
}

function openedBefore() {
  try {
    return sessionStorage.getItem(OPENED_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberOpened() {
  try {
    sessionStorage.setItem(OPENED_KEY, '1');
  } catch { /* storage blocked: a refresh may play it again */ }
}

/** What there is to play, or null. */
function planIntro(screens) {
  const intro = screens?.intro;
  if (!intro?.enabled) return null;
  const home = screens.tabs?.mithilakart;
  const banner = home?.enabled && home.imageUrl ? home : null;
  if (!banner && !intro.videoUrl) return null;
  return { banner, videoUrl: intro.videoUrl, bannerSeconds: intro.bannerSeconds, skipAfter: intro.skipAfterSeconds, repeat: intro.repeat };
}

/** Where the full-screen banner sits: as large as fits, in the middle. */
function centredBox(ratio) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(vw, 900, vh * 0.9 * ratio);
  const height = width / ratio;
  return { left: (vw - width) / 2, top: (vh - height) / 2, width, height };
}

const FlashIntro = ({ holding = false }) => {
  const { t } = useTranslation();
  const [launch] = useState(() => {
    const path = window.location.pathname;
    const preview = new URLSearchParams(window.location.search).get('intro') === 'preview';
    const home = HOME_PATH.test(path);
    return { preview, home, plays: preview || (!openedBefore() && (home || AUTH_PATH.test(path))) };
  });
  const screens = useFlashScreens();
  const [phase, setPhase] = useState(launch.plays ? 'waiting' : 'done');
  const [plan, setPlan] = useState(null);
  const [fresh, setFresh] = useState(false);

  const expected = phase === 'waiting' ? planIntro(screens) : null;
  const coverWhileWaiting = Boolean(expected && (launch.preview || !alreadyShown(expected.repeat)));
  const covering = coverWhileWaiting || phase === 'banner' || phase === 'video' || phase === 'dock';

  useLayoutEffect(() => { useFlashIntroStore.setState({ covering }); }, [covering]);
  useEffect(() => () => useFlashIntroStore.setState({ covering: false }), []);

  // The page underneath must not scroll while the screen is up.
  useEffect(() => {
    if (!covering) return undefined;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = before; };
  }, [covering]);

  // Play what the admin has saved now, not what this phone remembered; give up waiting after a moment.
  useEffect(() => {
    if (!launch.plays) { rememberOpened(); return undefined; } // e.g. opened from a product link
    let live = true;
    const done = () => { if (live) setFresh(true); };
    const timer = setTimeout(done, CONFIG_WAIT_MS);
    refreshPublicConfig({ force: true }).finally(done);
    return () => { live = false; clearTimeout(timer); };
  }, [launch]);

  useEffect(() => {
    if (phase !== 'waiting' || !fresh || holding) return undefined;
    const timer = setTimeout(() => {
      rememberOpened();
      const next = planIntro(screens);
      if (!next || (!launch.preview && alreadyShown(next.repeat))) { setPhase('done'); return; }
      rememberShown();
      setPlan(next);
      setPhase(next.banner ? 'banner' : 'video');
    }, 0);
    return () => clearTimeout(timer);
  }, [phase, fresh, holding, screens, launch]);

  // ── Banner ──
  const videoRef = useRef(null);
  const failedRef = useRef(false); // the video file could not be played
  const [ratio, setRatio] = useState(null);
  const [imageReady, setImageReady] = useState(false);
  const imageRatio = flashRatio(plan?.banner) || ratio || 2.5;

  useEffect(() => {
    if (phase !== 'banner') return undefined;
    const timer = setTimeout(() => setImageReady(true), IMAGE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  // The seconds count from when the picture is on screen.
  useEffect(() => {
    if (phase !== 'banner' || !imageReady) return undefined;
    const timer = setTimeout(() => setPhase(plan.videoUrl && !failedRef.current ? 'video' : 'dock'), plan.bannerSeconds * 1000);
    return () => clearTimeout(timer);
  }, [phase, imageReady, plan]);

  // ── Video ──
  const [watched, setWatched] = useState(0);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [stuck, setStuck] = useState(false);

  const finishVideo = useCallback(() => {
    videoRef.current?.pause();
    setPhase(plan?.banner ? 'dock' : 'done');
  }, [plan]);

  const startVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    setBlocked(false);
    video.muted = false;
    const playing = video.play();
    playing?.then(() => setMuted(false)).catch(() => {
      // Phones allow a video to start by itself only without sound.
      video.muted = true;
      setMuted(true);
      video.play()?.catch(() => setBlocked(true));
    });
  }, []);

  useEffect(() => {
    if (phase !== 'video') return undefined;
    startVideo();
    const video = videoRef.current;
    let last = 0;
    let still = 0;
    // A video that will not move (network, unsupported file) must not lock the shopper out.
    const watch = setInterval(() => {
      if (document.hidden || !video) return;
      if (video.currentTime > last) { last = video.currentTime; still = 0; setStuck(false); }
      else { still += 1; if (still >= STALL_SECONDS) setStuck(true); }
    }, 1000);
    const resume = () => { if (!document.hidden && video?.paused && !video.ended) video.play()?.catch(() => {}); };
    document.addEventListener('visibilitychange', resume);
    return () => { clearInterval(watch); document.removeEventListener('visibilitychange', resume); };
  }, [phase, startVideo]);

  // ── Moving into place ──
  const [target, setTarget] = useState(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (phase !== 'dock') return undefined;
    let tries = 0;
    let timer = null;
    window.scrollTo(0, 0);
    const hasPlace = launch.home || launch.preview; // login / signup have no banner to move into
    const go = () => {
      const slot = hasPlace ? document.querySelector('[data-flash-image="mithilakart"]')?.getBoundingClientRect() : null;
      if (slot && slot.width > 0) {
        setTarget({ left: slot.left, top: slot.top, width: slot.width, height: slot.height });
        setLeaving(true);
        timer = setTimeout(() => setPhase('done'), DOCK_MS + 60);
        return;
      }
      tries += 1;
      if (hasPlace && tries < 15) { timer = setTimeout(go, 150); return; }
      // No place to go to (login / signup, or another page was opened): just fade away.
      setLeaving(true);
      timer = setTimeout(() => setPhase('done'), DOCK_MS + 60);
    };
    timer = setTimeout(go, 250);
    return () => clearTimeout(timer);
  }, [phase, launch]);

  if (phase === 'done' || (phase === 'waiting' && !coverWhileWaiting)) return null;

  const banner = plan?.banner || expected?.banner;
  const remaining = Math.max(0, (plan?.skipAfter || 0) - watched);
  const canClose = remaining === 0 || stuck || blocked;
  const box = target || centredBox(imageRatio);
  const inVideo = phase === 'video';

  return (
    <div data-testid="flash-intro" data-phase={phase} className={`fixed inset-0 z-[99990] overflow-hidden ${leaving ? 'pointer-events-none' : ''}`}>
      <div
        className="absolute inset-0 overflow-hidden bg-[#F4FAEC]"
        style={{ opacity: leaving ? 0 : 1, transition: `opacity ${DOCK_MS}ms ease` }}
      >
        {banner && <img src={getImageUrl(banner.imageUrl)} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-40" />}
      </div>

      {banner && !inVideo && (
        <img
          src={getImageUrl(banner.imageUrl)}
          alt={banner.heading || 'Mithilakart'}
          data-testid="flash-intro-banner"
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.currentTarget;
            if (naturalWidth && naturalHeight) setRatio(naturalWidth / naturalHeight);
            setImageReady(true);
          }}
          className="fixed object-cover shadow-xl"
          style={{
            ...box,
            borderRadius: target ? 16 : 0,
            transition: ['left', 'top', 'width', 'height', 'border-radius'].map((p) => `${p} ${DOCK_MS}ms cubic-bezier(.22,.8,.24,1)`).join(', '),
          }}
        />
      )}

      {plan?.videoUrl && (phase === 'banner' || inVideo) && (
        <div className={`absolute inset-0 bg-black ${inVideo ? '' : 'invisible'}`}>
          <video
            ref={videoRef}
            src={getImageUrl(plan.videoUrl)}
            data-testid="flash-intro-video"
            className="w-full h-full object-contain"
            preload="auto"
            playsInline
            disablePictureInPicture
            controlsList="nodownload noplaybackrate noremoteplayback"
            onContextMenu={(e) => e.preventDefault()}
            onTimeUpdate={(e) => setWatched(Math.floor(e.currentTarget.currentTime))}
            onPlaying={() => setBlocked(false)}
            onPause={(e) => { if (inVideo && !document.hidden && !e.currentTarget.ended) e.currentTarget.play()?.catch(() => {}); }}
            onEnded={finishVideo}
            onError={() => { failedRef.current = true; if (inVideo) finishVideo(); }}
          />

          {inVideo && (
            <>
              <div className="absolute right-3 top-[calc(env(safe-area-inset-top,0px)+14px)]">
                {canClose ? (
                  <button type="button" onClick={finishVideo} data-testid="flash-intro-close" aria-label={t('common.close', { defaultValue: 'Close' })} className="w-10 h-10 rounded-full bg-white text-slate-900 flex items-center justify-center shadow-lg active:scale-90 transition-transform">
                    <X size={22} strokeWidth={2.6} />
                  </button>
                ) : (
                  <span data-testid="flash-intro-countdown" className="min-w-10 h-10 px-3 rounded-full bg-black/55 ring-1 ring-white/30 text-white text-[13px] font-bold flex items-center justify-center tabular-nums">
                    {remaining}s
                  </span>
                )}
              </div>
              {blocked ? (
                <button type="button" onClick={startVideo} data-testid="flash-intro-play" aria-label="Play video" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-xl">
                  <Play size={28} className="ml-1" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { const video = videoRef.current; if (!video) return; video.muted = !video.muted; setMuted(video.muted); }}
                  data-testid="flash-intro-sound"
                  aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
                  className="absolute right-3 bottom-[calc(var(--safe-bottom)+22px)] h-10 px-3.5 rounded-full bg-black/55 ring-1 ring-white/30 text-white text-[12px] font-bold flex items-center gap-1.5 active:scale-95 transition-transform"
                >
                  {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                  {muted && <span>Tap for sound</span>}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default FlashIntro;
