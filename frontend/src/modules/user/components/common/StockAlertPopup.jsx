import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Bell } from 'lucide-react';

/**
 * The message shown just above a "Notify Me" button after it is tapped. `spot` comes from popupSpot(button)
 * (null = hidden). It closes by itself after a few seconds, or when the button scrolls away from under it.
 */
const StockAlertPopup = ({ spot, message, colour, onClose }) => {
  useEffect(() => {
    if (!spot) return undefined;
    const timer = setTimeout(onClose, 3000);
    const onScroll = () => { if (Math.abs(spot.button.getBoundingClientRect().top - spot.top) > 8) onClose(); };
    window.addEventListener('scroll', onScroll, true);
    return () => { clearTimeout(timer); window.removeEventListener('scroll', onScroll, true); };
  }, [spot, onClose]);

  if (!spot) return null;
  // Put on the page body: the floating View Cart pill would otherwise cover it.
  return createPortal(
    <div
      role="status"
      data-testid="stock-alert-popup"
      className="fixed z-[1300] flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-white shadow-[0_8px_24px_rgba(15,23,42,0.28)] animate-in fade-in slide-in-from-bottom-2 duration-200"
      style={{ bottom: spot.bottom, right: spot.right, width: spot.width, backgroundColor: colour }}
    >
      <Bell size={17} className="flex-shrink-0 fill-white" />
      <span className="text-[12px] font-bold leading-snug">{message}</span>
    </div>,
    document.body,
  );
};

export default StockAlertPopup;
