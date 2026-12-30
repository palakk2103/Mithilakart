import { ratioValue } from './bannerRatio';

/** width / height a flash banner is shown at: the admin's shape, else the picture's own, else null. */
export const flashRatio = (banner) => ratioValue(banner?.shape)
  || (banner?.width && banner?.height ? banner.width / banner.height : null);

/** How tall it may get on a screen: wide ones stay low; tall ones get room but leave the categories in view. */
export const flashMaxHeight = (ratio) => (ratio >= 1.5 ? '240px' : 'min(420px, 50vh)');
