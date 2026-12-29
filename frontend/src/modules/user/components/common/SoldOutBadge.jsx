import { isSoldOut } from '../../utils/stock';
import { useStockAlertText } from '../../../../shared/config/publicConfig';

/** "Sold Out" across a product picture. Put it inside the picture's (relative) box; shows only when sold out. */
export default function SoldOutBadge({ item, show = isSoldOut(item) }) {
  const { soldOutText } = useStockAlertText();
  if (!show) return null;
  return (
    <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <span data-testid="sold-out-badge" className="rounded-md bg-slate-900/85 px-2 py-1 text-[9px] md:text-[11px] font-black uppercase tracking-wider text-white whitespace-nowrap">{soldOutText}</span>
    </span>
  );
}
