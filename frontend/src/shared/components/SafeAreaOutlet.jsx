import { Outlet } from 'react-router-dom';

/** For pages without the site layout: their last buttons stay above the phone's own back/home buttons. */
export default function SafeAreaOutlet() {
  return (
    <div className="pb-[var(--safe-bottom)]">
      <Outlet />
    </div>
  );
}
