import React, { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useTabTheme from '../../../../shared/hooks/useTabTheme';

/**
 * Bottom sheet shown above the mobile bottom nav when "You" is tapped.
 * Items/labels/order come from the admin-managed config (see config/youPopup.js).
 * `anchorRef` is the "You" nav button so taps on it are handled by its own
 * toggle handler rather than being treated as an outside click.
 */
const YouPopup = ({ items, onClose, anchorRef, bottom = 56, loggedIn = true }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { primaryHex, activeFlow } = useTabTheme();
  const panelRef = useRef(null);
  const openedAt = useRef(location.pathname + location.search);

  useEffect(() => {
    const onDown = (e) => {
      if (panelRef.current?.contains(e.target)) return;
      if (anchorRef?.current?.contains(e.target)) return;
      onClose();
    };
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose, anchorRef]);

  // Close on any route change (including browser back/forward).
  useEffect(() => {
    if (location.pathname + location.search !== openedAt.current) onClose();
  }, [location.pathname, location.search, onClose]);

  return (
    <div
      ref={panelRef}
      role="menu"
      aria-label="You menu"
      data-testid="you-popup"
      className="md:hidden fixed left-0 right-0 z-[1050] bg-[#FFF8EE] border-t border-[#EADCC9] rounded-t-2xl px-3 pt-3 pb-3 shadow-[0_-6px_20px_rgba(63,42,32,0.14)]"
      style={{ bottom }}
    >
      {!loggedIn ? (
        // No guest menu: a logged-out visitor only gets a login prompt.
        <div className="flex items-center gap-3 px-1" data-testid="you-popup-login">
          <p className="flex-1 text-[13px] font-semibold text-[#3F2A20]">Login to see your account, orders and wishlist</p>
          <button
            type="button"
            onClick={() => { navigate('/login', { state: { from: location.pathname + location.search, flow: activeFlow } }); onClose(); }}
            className="h-11 px-6 rounded-full text-white text-[13px] font-bold active:scale-95 transition-transform"
            style={{ backgroundColor: primaryHex }}
          >
            Login
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-center text-[12px] font-semibold text-[#3F2A20]/60 py-2">Nothing to show right now</p>
      ) : (
        <div className="flex gap-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              data-testid={`you-popup-item-${item.id}`}
              onClick={() => { navigate(item.route); onClose(); }}
              className="flex-1 min-w-0 min-h-[44px] px-2 py-2.5 rounded-xl border border-[#EADCC9] bg-white text-[12.5px] font-bold text-[#3F2A20] truncate active:scale-95 transition-transform"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default YouPopup;
