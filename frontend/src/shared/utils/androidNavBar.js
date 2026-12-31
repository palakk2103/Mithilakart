/**
 * Some Android app shells draw the page behind the phone's back/home buttons but report their height to the
 * page as 0, so --safe-bottom (see index.css) stays empty and bottom buttons end up under them. In that one
 * case the standard button bar height is set here.
 */
const NAV_BAR_PX = 48;
// A page that stops above the buttons is shorter than the screen by the status bar AND the buttons.
const ROOM_FOR_STATUS_BAR_ONLY = 56;

export const coveredByNavBar = ({ userAgent, screenHeight, viewWidth, viewHeight, reportedInset }) => {
  if (!/Android.*; wv\)/.test(userAgent)) return false; // only inside an app; browsers handle their own bars
  if (reportedInset > 0) return false; // the phone told us, the CSS already uses it
  if (viewHeight <= viewWidth) return false; // sideways: the buttons move to the side
  return screenHeight - viewHeight < ROOM_FOR_STATUS_BAR_ONLY; // also false while the keyboard is open
};

const reportedBottomInset = () => {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;height:env(safe-area-inset-bottom,0px)';
  document.body.appendChild(probe);
  const height = probe.offsetHeight;
  probe.remove();
  return height;
};

export default function watchAndroidNavBar() {
  const apply = () => {
    const covered = coveredByNavBar({
      userAgent: navigator.userAgent,
      screenHeight: window.screen.height,
      viewWidth: window.innerWidth,
      viewHeight: window.innerHeight,
      reportedInset: reportedBottomInset(),
    });
    if (covered) document.documentElement.style.setProperty('--safe-bottom', `${NAV_BAR_PX}px`);
    else document.documentElement.style.removeProperty('--safe-bottom');
  };
  apply();
  window.addEventListener('resize', apply);
}
