import { useCallback, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell } from 'lucide-react';
import { isAuthenticated } from '../../../../shared/api/tokenStorage';
import { useStockAlertText } from '../../../../shared/config/publicConfig';
import useTabTheme from '../../../../shared/hooks/useTabTheme';
import { resolvedTabColours, useActiveTabThemes } from '../../../../shared/theme/tabThemes';
import useStockRequests from '../../hooks/useStockRequests';
import { popupSpot } from '../../utils/stock';
import StockAlertPopup from './StockAlertPopup';

const SIZES = {
  // Fits the narrow add-button slot of the smallest cards.
  card: { button: 'w-full h-8 rounded-lg gap-1 px-1 text-[10px] md:text-[12px]', icon: 11 },
  solid: { button: 'w-full py-1.5 rounded-lg gap-1 px-1 text-[11px]', icon: 12 },
  icon: { button: 'w-7 h-7 rounded-full flex-shrink-0', icon: 13 },
  page: { button: 'rounded-full gap-2', icon: 16 },
};

/**
 * "Notify Me" on a sold-out product. Tapping turns the back-in-stock alert on ("Alert On!"),
 * tapping again turns it off. Used on the product page and on every product card.
 */
const NotifyMeButton = ({ product, size = 'card', className = '' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeFlow, primaryBg, primaryBgHover, primaryText, primaryBorder, primaryLightBg } = useTabTheme();
  const colours = resolvedTabColours(activeFlow, useActiveTabThemes());
  const { buttonText, alertOnText, message } = useStockAlertText();
  const { requestedIds, busyIds, toggle } = useStockRequests();
  const [spot, setSpot] = useState(null);
  const closePopup = useCallback(() => setSpot(null), []);

  const raw = product?.product && typeof product.product === 'object' ? product.product : {};
  const id = String(product?.productId || raw._id || raw.id || product?.id || product?._id || '');
  if (!id) return null;

  const on = requestedIds.includes(id);
  const label = on ? alertOnText : buttonText;
  const look = SIZES[size] || SIZES.card;

  const handleClick = async (event) => {
    // The button sits on a card that opens the product when tapped.
    event.stopPropagation();
    event.preventDefault();
    const button = event.currentTarget;
    if (!isAuthenticated('customer')) {
      navigate('/login', { state: { message: 'Please log in to get notified', from: `${location.pathname}${location.search}`, flow: activeFlow, product } });
      return;
    }
    setSpot(null);
    try {
      if (await toggle(id)) setSpot(popupSpot(button));
    } catch (err) {
      toast.error(err?.message || 'Could not save your request');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={busyIds.includes(id)}
        aria-pressed={on}
        aria-label={label}
        title={label}
        data-testid="notify-me"
        className={`${look.button} ${className} flex min-w-0 items-center justify-center font-black border cursor-pointer active:scale-[0.97] transition-all disabled:opacity-60 ${
          on ? `${primaryLightBg} ${primaryText} ${primaryBorder}` : `${primaryBg} ${primaryBgHover} text-white border-transparent shadow-sm`
        }`}
      >
        <Bell size={look.icon} className={`flex-shrink-0 ${on ? 'fill-current' : ''}`} />
        {size !== 'icon' && <span className="truncate">{label}</span>}
      </button>
      {/* Events from a portal still bubble to the card, so a tap on the popup must be stopped here. */}
      <span className="contents" onClick={(e) => e.stopPropagation()}>
        <StockAlertPopup spot={spot} message={message} colour={colours.dark} onClose={closePopup} />
      </span>
    </>
  );
};

export default NotifyMeButton;
