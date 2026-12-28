/** Nothing left to order. Unknown stock counts as available. */
export const isSoldOut = (item) => {
  const units = item?.availableStock ?? item?.stock ?? item?.product?.availableStock ?? item?.product?.stock;
  return units !== undefined && units !== null && units !== '' && Number(units) <= 0;
};

/** Keeps a list's order, with the sold-out products moved after the rest. */
export const soldOutLast = (list) => [...list.filter((item) => !isSoldOut(item)), ...list.filter(isSoldOut)];
