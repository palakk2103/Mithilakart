const fs = require('fs');
let s = fs.readFileSync('useVendorStore.js', 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
const ed = (a, b) => { if (s.split(a).length !== 2) throw new Error('nomatch ' + a.slice(0, 50)); s = s.replace(a, () => b); };
ed("      set((state) => ({\n        homeSections: mapped,\n        homeBanners: data?.banners || [],\n        bannersByFlow: { ...state.bannersByFlow, [flowKey]: data?.banners || [] },\n        homeLoading: false,",
"      set((state) => ({\n        homeSections: mapped,\n        homeSectionsFlow: flow,\n        homeBanners: data?.banners || [],\n        bannersByFlow: { ...state.bannersByFlow, [flowKey]: data?.banners || [] },\n        homeLoading: false,");
ed("  fetchStandardNav: async () => get().fetchHomeSections('standard'),",
"  // Called by the layout on every page. On a Mithilak / Quick Shop / Fresh page it must only refresh the nav:\n  // writing the standard sections there put Mithilakart products on those pages.\n  fetchStandardNav: async () => {\n    const path = typeof window !== 'undefined' ? window.location.pathname : '';\n    const onOtherFlow = ['/mithilak', '/quick-shop', '/fresh-grocery'].some((p) => path.includes(p));\n    return get().fetchHomeSections('standard', { navOnly: onOtherFlow });\n  },");
ed("  homeSections: { ...emptyHomeSections },\n", "  homeSections: { ...emptyHomeSections },\n  homeSectionsFlow: null, // which flow's home the sections above belong to\n");
fs.writeFileSync('useVendorStore.js', crlf ? s.replace(/\n/g, '\r\n') : s);
