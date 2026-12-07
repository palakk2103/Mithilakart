const fs = require('fs');
let s = fs.readFileSync('useVendorStore.js', 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
const ed = (a, b) => { if (s.split(a).length !== 2) throw new Error('nomatch ' + a.slice(0, 50)); s = s.replace(a, () => b); };
ed("  fetchHomeSections: async (commerceFlow) => {\n    set({ homeLoading: true, homeError: null });\n    try {\n      const data = commerceFlow\n        ? await getHome(commerceFlow)\n        : await getHome();\n\n      const mapped = mapStorefrontSections(data, get().homeSections);\n      const isStandardFlow = !commerceFlow || commerceFlow === 'standard';\n      const flowKey = data?.commerceFlow || commerceFlow || 'standard';\n      set((state) => ({\n        homeSections: mapped,\n        homeBanners: data?.banners || [],\n        bannersByFlow",
`  // \`navOnly\`: refresh just the menus/chips/banners-by-flow, never the product sections on screen.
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
        bannersByFlow`);
ed("  fetchFlowHome: async (flow) => {\n    set({ homeLoading: true, homeError: null });\n    try {\n      const data = await getFlowHome(flow);\n      const mapped = mapStorefrontSections(data, get().homeSections);",
"  fetchFlowHome: async (flow) => {\n    set({\n      homeLoading: true,\n      homeError: null,\n      ...(get().homeSectionsFlow !== flow ? { homeSections: { ...emptyHomeSections } } : {}),\n    });\n    try {\n      const data = await getFlowHome(flow);\n      const mapped = mapStorefrontSections(data, emptyHomeSections);");
fs.writeFileSync('useVendorStore.js', crlf ? s.replace(/\n/g, '\r\n') : s);
