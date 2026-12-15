/** What the heart / share / cart controls act on: the real product plus the section's display fields. */
export const sectionProductTarget = (item, title) => ({
  ...(item.product || {}),
  id: item.product?.id || item.product?._id || item.id,
  productId: item.product?.productId || item.id,
  listingId: item.product?.listingId || item.listingId || undefined,
  marketplaceTab: item.product?.marketplaceTab || item.marketplaceTab || undefined,
  name: title,
  title,
  image: item.img || item.image || item.product?.image,
});
