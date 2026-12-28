import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { ShoppingBag, MoreHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getHeaderChipIcon } from '../../../../shared/constants/headerChipIcons';
import { moreMenuPosition, samePosition } from '../../utils/moreMenuPosition';
import { handleImageError } from '../../../../shared/utils/imageUtils';
import FitLabel from '../../../../shared/components/FitLabel';
import { tName } from '../../../../shared/utils/translateName';

// Header categories row for the Mithilak tab: same folder-tab design as the
// Mithilakart tab (thumbnail + name side by side), in Mithilak teal.
// Colours are mixed from the Mithilak tab theme colour (--ml-primary), so they
// follow whatever theme admin sets for the tab.
const makeTabPalette = (accent) => ({
  bg: `color-mix(in srgb, ${accent} 10%, white)`,
  line: accent,
  idleFill: `color-mix(in srgb, ${accent} 18%, white)`,
  idleLine: `color-mix(in srgb, ${accent} 55%, white)`,
});
const ML = 'var(--ml-primary,#207C8A)';
const TAB_EDGE_W = 22;              // width of each slanted side
const TAB_W = 116;                  // every tab is the same width
const TAB_PAD_X = 18;               // equal inner space on the left and right of the icon + label
const TAB_OVERLAP = 8;              // neighbouring tabs overlap at their feet

// One slanted folder side (left). Right side is the same SVG mirrored.
const FolderEdge = ({ h, fill, stroke, mirror }) => {
  const W = TAB_EDGE_W;
  const b = h - 0.5;
  const curve = `M0,${b} C5,${b} 6,${h - 3} 7,${h - 10} L10,22 C11.5,11 14.5,0.5 ${W},0.5`;
  return (
    <svg
      width={W}
      height={h}
      viewBox={`0 0 ${W} ${h}`}
      className="flex-shrink-0 block"
      style={mirror ? { transform: 'scaleX(-1)' } : undefined}
      aria-hidden="true"
    >
      {/* style (not attributes) so CSS var()/color-mix() colours work */}
      <path d={`${curve} L${W + 1},0.5 L${W + 1},${h} L0,${h} Z`} style={{ fill }} />
      <path d={curve} style={{ fill: 'none', stroke }} strokeWidth="1" />
    </svg>
  );
};

const MithilaChip = ({ chip, onClick, active = false, icon = null, buttonRef, palette, accent = ML, ...rest }) => {
  const DynamicIcon = getHeaderChipIcon(chip.iconKey);
  const label = chip.label ? tName(chip.label) : chip.rawLabel;
  const h = active ? 50 : 44;
  const p = palette || makeTabPalette(accent);
  const fill = active ? p.bg : p.idleFill;
  const stroke = active ? p.line : p.idleLine;
  return (
    <button
      type="button"
      ref={buttonRef}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      data-active={active ? 'true' : undefined}
      {...rest}
      className={`relative flex-shrink-0 -ml-2.5 first:ml-0 cursor-pointer outline-none transition-[height] duration-200 ${active ? 'z-10' : 'hover:brightness-[0.98]'
        }`}
      style={{ height: h, width: TAB_W }}
    >
      {/* Folder shape: slanted left side + top edge + slanted right side */}
      <span className="absolute inset-0 flex pointer-events-none" aria-hidden="true">
        <FolderEdge h={h} fill={fill} stroke={stroke} />
        <span className="flex-1 -mx-px" style={{ backgroundColor: fill, borderTop: `1px solid ${stroke}` }} />
        <FolderEdge h={h} fill={fill} stroke={stroke} mirror />
        {!active && <span className="absolute left-0 right-0 bottom-0 h-px" style={{ backgroundColor: p.line }} />}
      </span>

      <span className="relative h-full w-full flex items-center justify-center gap-1.5" style={{ paddingLeft: TAB_PAD_X, paddingRight: TAB_PAD_X }}>
        <span className={`${chip.imageUrl && !icon ? 'w-[30px]' : 'w-[18px]'} h-[30px] rounded-[9px] overflow-hidden flex items-center justify-center flex-shrink-0 [&_svg]:w-[18px] [&_svg]:h-[18px]`} style={{ color: accent }}>
          {icon ? (
            icon
          ) : chip.imageUrl ? (
            <img src={chip.imageUrl} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" onError={handleImageError} />
          ) : DynamicIcon ? (
            <DynamicIcon size={18} />
          ) : (
            <ShoppingBag size={18} />
          )}
        </span>
        <FitLabel
          className={`text-[11.5px] leading-[1.15] tracking-tight text-left flex-initial min-w-0 whitespace-normal break-words line-clamp-2 ${active ? 'font-extrabold text-[color:var(--ml-primary,#207C8A)]' : 'font-semibold text-[#3F2A20]'
            }`}
        >
          {label}
        </FitLabel>
      </span>
    </button>
  );
};

export const MithilaHeaderChips = ({ chips, onSelect, isChipActive = null, themeVar = ML, paletteOverride = null }) => {
  const palette = paletteOverride || makeTabPalette(themeVar);
  const { t } = useTranslation();
  const rowRef = useRef(null);
  const moreBtnRef = useRef(null);
  const menuRef = useRef(null);
  // { first, second } — null = show everything until measured.
  const [pageCounts, setPageCounts] = useState(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });

  // Same logic as the Mithilakart header: all tabs share one width, ~3 screens of
  // tabs are shown (last one ends with "More"), the rest go in More.
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return undefined;
    const compute = () => {
      const total = chips.length;
      const available = row.clientWidth - 20; // strip has pl-1 + pr-4
      const step = TAB_W - TAB_OVERLAP;
      const perScreen = Math.max(1, Math.floor((available - TAB_W) / step) + 1);
      if (total <= perScreen * 3) {
        setPageCounts({ first: Math.min(perScreen, total), second: Math.max(total - perScreen, 0) });
        return;
      }
      setPageCounts({ first: perScreen, second: Math.max(perScreen * 2 - 1, 1) });
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(row);
    return () => ro.disconnect();
  }, [chips.length]);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const inside = (el, target) => el && (el === target || el.contains(target));
    const onDown = (e) => {
      if (inside(menuRef.current, e.target) || inside(moreBtnRef.current, e.target)) return;
      setMoreOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setMoreOpen(false); };
    // The menu stays open until the shopper closes it (tap outside, tap More again, Escape, or pick a
    // category). Scrolling never closes it: it just follows the More tab, wherever the tab moves.
    const follow = () => {
      if (!moreBtnRef.current) return;
      const next = moreMenuPosition(moreBtnRef.current);
      setMenuPos((prev) => (samePosition(prev, next) ? prev : next));
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  }, [moreOpen]);

  const toggleMore = () => {
    if (!moreOpen && moreBtnRef.current) {
      setMenuPos(moreMenuPosition(moreBtnRef.current));
    }
    setMoreOpen((p) => !p);
  };

  const shownCount = pageCounts ? pageCounts.first + pageCounts.second : chips.length;
  const hidden = chips.slice(shownCount);
  // Which tab is selected (the "More" tab when the selected one is tucked inside it).
  const activeIdx = isChipActive ? chips.findIndex((c) => isChipActive(c)) : -1;
  const activeKey = activeIdx < 0 ? '' : activeIdx < shownCount ? String(chips[activeIdx].id) : 'more';
  const centredOnce = useRef(false);

  // On a fresh load / refresh / arriving from another page the strip starts at the left, which hid the
  // selected tab (say Mithila Fashion) off-screen. Bring the selected tab into view — sideways only.
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row || !activeKey) return;
    const el = row.querySelector('[data-selected="true"]');
    if (!el) return;
    const r = row.getBoundingClientRect();
    const e = el.getBoundingClientRect();
    const target = Math.max(0, row.scrollLeft + (e.left - r.left) - (row.clientWidth - e.width) / 2);
    row.scrollTo({ left: target, behavior: centredOnce.current ? 'smooth' : 'auto' });
    centredOnce.current = true;
  }, [activeKey, shownCount]);

  if (!chips.length) return null;

  return (
    <>
      <div
        className="sticky top-[var(--mobile-header-height,170px)] md:top-[var(--desktop-header-height,57px)] z-40 pt-1 transition-all duration-200"
        style={{ backgroundColor: palette.bg }}
      >
        <div ref={rowRef} className="relative overflow-x-auto no-scrollbar" style={{ WebkitOverflowScrolling: 'touch' }}>
          {/* Folder-tab strip: the bottom line is the "panel" edge the active tab opens into */}
          <div className="relative flex items-end pl-1 pr-4 pt-0 w-max min-w-full md:justify-center">
            {chips.slice(0, shownCount).map((chip) => (
              <MithilaChip
                key={chip.id}
                chip={chip}
                palette={palette}
                accent={themeVar}
                active={!moreOpen && Boolean(isChipActive && isChipActive(chip))}
                data-selected={isChipActive && isChipActive(chip) ? 'true' : undefined}
                onClick={(e) => {
                  e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                  onSelect(chip);
                }}
              />
            ))}
            {hidden.length > 0 && (
              <MithilaChip
                buttonRef={moreBtnRef}
                palette={palette}
                accent={themeVar}
                chip={{ id: 'more', label: t('common.more') }}
                // Looks selected while its menu is open, and when the selected category lives inside it.
                active={moreOpen || Boolean(isChipActive && hidden.some((c) => isChipActive(c)))}
                data-selected={isChipActive && hidden.some((c) => isChipActive(c)) ? 'true' : undefined}
                icon={<MoreHorizontal size={22} />}
                onClick={toggleMore}
                aria-haspopup="true"
                aria-expanded={moreOpen}
              />
            )}
          </div>
        </div>
      </div>

      {moreOpen && hidden.length > 0 && (
        <div
          ref={menuRef}
          role="menu"
          className="fixed z-[70] w-[220px] overflow-y-auto overscroll-contain rounded-2xl border border-[color:var(--ml-primary,#207C8A)]/20 bg-white shadow-[0_12px_30px_rgba(32,124,138,0.2)] p-2"
          style={{ top: menuPos.top, left: menuPos.left, maxHeight: `min(70vh, calc(100dvh - ${menuPos.top + 76}px - var(--safe-bottom)))` }}
        >
          {hidden.map((chip) => {
            const DynamicIcon = getHeaderChipIcon(chip.iconKey);
            const label = chip.label ? tName(chip.label) : chip.rawLabel;
            const active = Boolean(isChipActive && isChipActive(chip));
            return (
              <button
                key={chip.id}
                type="button"
                role="menuitem"
                onClick={() => { onSelect(chip); setMoreOpen(false); }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-[12.5px] font-bold transition-colors cursor-pointer ${active ? 'bg-[color:var(--ml-primary,#207C8A)]/12 text-[color:var(--ml-primary,#207C8A)]' : 'text-[#3F2A20] hover:bg-[#F0F9FA]'
                  }`}
              >
                <span className="w-7 h-7 rounded-full bg-[color:var(--ml-primary,#207C8A)]/10 flex items-center justify-center flex-shrink-0 text-[color:var(--ml-primary,#207C8A)]">
                  {chip.imageUrl ? (
                    <img src={chip.imageUrl} alt={label} className="w-4 h-4 object-contain rounded-full" loading="lazy" decoding="async" onError={handleImageError} />
                  ) : DynamicIcon ? (
                    <DynamicIcon size={14} />
                  ) : (
                    <ShoppingBag size={14} />
                  )}
                </span>
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
};
