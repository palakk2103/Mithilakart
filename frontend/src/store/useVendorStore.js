import { create } from 'zustand';
import { getHome, getFlowHome } from '../modules/user/services/storefrontApi';
import { mapStorefrontSections } from '../modules/user/utils/mappers';

const emptyHomeSections = {
  trendingThisWeek: [],
  todaysSpecialDeals: [],
  topSelection: [],
  brandsSpotlight: [],
  bestQualityGuaranteed: [],
  stillLooking: [],
  bestQuality: [],
  keepShopping: [],
  sectionMeta: {},
};

const emptyStorefrontMeta = {
  homeChips: [],
  homeCategories: [],
};

export const getInitialFlow = () => {
  if (typeof window === 'undefined') return 'mithilakart';
  const path = window.location.pathname;
  if (path.includes('/quick-shop')) return 'quickshop';
  if (path.includes('/fresh-grocery')) return 'freshgrocery';
  if (path.includes('/mithilak')) return 'mithilak';
  if (path === '/home' || path === '/' || path.startsWith('/c/')) return 'mithilakart';

  if (localStorage.getItem('isQuickShopFlow') === 'true') return 'quickshop';
  if (localStorage.getItem('isFreshGroceryFlow') === 'true') return 'freshgrocery';
  if (localStorage.getItem('isMithilakFlow') === 'true') return 'mithilak';
  return 'mithilakart';
};

const rememberFlow = (flow) => {
  try {
    localStorage.setItem('isMithilakFlow', flow === 'mithilak' ? 'true' : 'false');
    localStorage.setItem('isQuickShopFlow', flow === 'quickshop' ? 'true' : 'false');
    localStorage.setItem('isFreshGroceryFlow', flow === 'freshgrocery' ? 'true' : 'false');
  } catch { /* storage may be unavailable */ }
};

// A tab opened by URL or refreshed must be remembered too: otherwise refreshing the cart
// afterwards showed the previously visited tab's (often empty) cart and colours.
const initialFlow = getInitialFlow();
if (typeof window !== 'undefined') rememberFlow(initialFlow);

const useVendorStore = create((set, get) => ({
  activeFlow: initialFlow,
  setActiveFlow: (flow) => {
    rememberFlow(flow);
    set({ activeFlow: flow });
  },
  selectedCategory: 'You Buy',
  setSelectedCategory: (category) => set({ selectedCategory: category }),

  isSaleBannerVisible: true,
  setSaleBannerVisible: (visible) => set({ isSaleBannerVisible: visible }),

  homeSections: { ...emptyHomeSections },
  homeSectionsFlow: null, // which flow's home the sections above belong to
  homeBanners: [],
  // Banners kept per commerce flow. The layout always loads the standard flow while a tab
  // (e.g. Mithilak) loads its own; a single shared list let whichever response landed last win.
  bannersByFlow: {},
  ...emptyStorefrontMeta,
  homeLoading: false,
  homeError: null,

  setHomeSections: (newSections) =>
    set((state) => ({
      homeSections: { ...state.homeSections, ...newSections },
    })),

  setHomeBanners: (banners) => set({ homeBanners: banners }),

  // `navOnly`: refresh just the menus/chips/banners-by-flow, never the product sections on screen.
  // The layout loads the standard flow for the nav while a tab page (Mithilak, Quick Shop...) shows its own sections.
  fetchHomeSections: async (commerceFlow, { navOnly = false } = {}) => {
    const sectionsFlow = commerceFlow || 'standard';
    // Sections of another flow must never stay on screen (their products belong to another cart), so
    // switching flow starts from empty instead of showing — and merging into — the previous flow's sections.
    set({
      homeLoading: true,
      homeError: null,
      ...(!navOnly && get().homeSectionsFlow !== sectionsFlow ? { homeSections: { ...emptyHomeSections } } : {}),
    });
    try {
      const data = commerceFlow
        ? await getHome(commerceFlow)
        : await getHome();

      const mapped = mapStorefrontSections(data, emptyHomeSections);
      const isStandardFlow = !commerceFlow || commerceFlow === 'standard';
      const flowKey = data?.commerceFlow || commerceFlow || 'standard';
      set((state) => ({
        ...(navOnly ? {} : { homeSections: mapped, homeBanners: data?.banners || [], homeSectionsFlow: sectionsFlow }),
        bannersByFlow: { ...state.bannersByFlow, [flowKey]: data?.banners || [] },
        ...(isStandardFlow
          ? {
              homeChips: data?.chips || [],
              homeCategories: data?.categories || [],
            }
          : {}),
        homeLoading: false,
      }));
      return data;
    } catch (err) {
      set({ homeLoading: false, homeError: err.message || 'Failed to load home' });
      return null;
    }
  },

  fetchFlowHome: async (flow) => {
    set({
      homeLoading: true,
      homeError: null,
      ...(get().homeSectionsFlow !== flow ? { homeSections: { ...emptyHomeSections } } : {}),
    });
    try {
      const data = await getFlowHome(flow);
      const mapped = mapStorefrontSections(data, emptyHomeSections);
      const flowKey = data?.commerceFlow || flow;
      set((state) => ({
        homeSections: mapped,
        homeSectionsFlow: flow,
        homeBanners: data?.banners || [],
        bannersByFlow: { ...state.bannersByFlow, [flowKey]: data?.banners || [] },
        homeLoading: false,
      }));
      return data;
    } catch (err) {
      set({ homeLoading: false, homeError: err.message || 'Failed to load home' });
      return null;
    }
  },

  // Called by the layout on every page. On a Mithilak / Quick Shop / Fresh page it must only refresh the nav:
  // writing the standard sections there put Mithilakart products on those pages.
  fetchStandardNav: async () => {
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    const onOtherFlow = ['/mithilak', '/quick-shop', '/fresh-grocery'].some((p) => path.includes(p));
    return get().fetchHomeSections('standard', { navOnly: onOtherFlow });
  },

  refreshForLanguage: async (_lang) => {
    const flow = get().activeFlow;
    if (!flow || flow === 'mithilakart' || flow === 'standard') {
      return get().fetchHomeSections('standard');
    }
    return get().fetchFlowHome(flow);
  },
}));

export default useVendorStore;
