/** Nothing left to order. Unknown stock counts as available. */
export const isSoldOut = (item) => {
  const units = item?.availableStock ?? item?.stock ?? item?.product?.availableStock ?? item?.product?.stock;
  return units !== undefined && units !== null && units !== '' && Number(units) <= 0;
};

/** Keeps a list's order, with the sold-out products moved after the rest. */
/** Where the "we will notify you" popup goes: just above the button that was tapped, kept on screen. */
export const popupSpot = (button) => {
  const box = button.getBoundingClientRect();
  const width = Math.min(290, window.innerWidth - 24);
  const right = Math.min(Math.max(12, window.innerWidth - box.right), window.innerWidth - 12 - width);
  return { button, top: box.top, bottom: window.innerHeight - box.top + 10, right, width };
};

export const soldOutLast = (list) => [...list.filter((item) => !isSoldOut(item)), ...list.filter(isSoldOut)];
