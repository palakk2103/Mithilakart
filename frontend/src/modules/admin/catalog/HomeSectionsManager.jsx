import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { sectionsApi, productsApi, categoriesApi } from '../services/api';
import { extractList } from '../utils/mappers';
import { Save, Loader2, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import HeadingMediaPicker from '../components/HeadingMediaPicker';
import { sanitizeHeadingMedia } from '../../../shared/utils/headingMedia';
import { clearPublicCache } from '../../../shared/api/publicCache';

const SECTION_TITLES = {
  'trending-this-week': 'Trending This Week',
  'todays-special-deals': "Today's Special Deals",
  'top-selection': 'Top Selection',
  'brands-in-spotlight': 'Brands in Spotlight',
  'spotlight': 'Brands in Spotlight',
  'best-quality-guaranteed': 'Best Quality Guaranteed',
  'best-quality': 'Best Quality Guaranteed',
  'still-looking': 'Still Looking For These?',
  'keep-shopping': 'Keep Shopping',
};

const COMMERCE_FLOWS = [
  { id: 'standard', label: 'Standard' },
  { id: 'quick_shop', label: 'Quick Shop' },
  { id: 'fresh_grocery', label: 'Fresh Grocery' },
  { id: 'mithilak', label: 'Mithilak' },
];

// Pages the section arrow can open. Categories are added dynamically from the DB.
const PAGE_LINK_PRESETS = [
  { label: 'All Offers (featured products)', value: '/all-offers' },
  { label: 'Deals & Offers', value: '/deals' },
  { label: 'All Categories', value: '/categories' },
  { label: 'Quick Shop', value: '/quick-shop' },
  { label: 'Mithilak Express', value: '/mithilak' },
  { label: 'Fresh & Groceries', value: '/fresh-grocery' },
  { label: 'Toys Store', value: '/toys' },
  { label: 'Beauty Store', value: '/beauty' },
];

const CUSTOM_LINK = '__custom__';
const isValidViewAllLink = (v) => !v || /^\/(?!\/)\S*$/.test(v) || /^https?:\/\/\S+$/i.test(v);

const HomeSectionsManager = () => {
  const { section: sectionKey = 'trending-this-week' } = useParams();
  const [commerceFlow, setCommerceFlow] = useState('standard');
  const [categories, setCategories] = useState([]);
  const [sectionData, setSectionData] = useState({ title: '', titleMedia: null, productIds: [], viewAllLink: '', isActive: true });
  const [products, setProducts] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');

  // Only the newest load may write state — an older/slower response (React dev double-effect,
  // quick tab switches) must not overwrite what the admin has already changed in the form.
  const loadIdRef = useRef(0);

  const load = useCallback(async () => {
    const loadId = ++loadIdRef.current;
    setLoading(true);
    const [sectionsRes, productsRes, categoriesRes] = await Promise.all([
      sectionsApi.getAll(),
      productsApi.getAll({ limit: 100 }),
      categoriesApi.getAll({ limit: 200 }),
    ]);
    if (loadId !== loadIdRef.current) return;
    setCategories(extractList(categoriesRes?.data).filter((c) => c?.name));
    setCustomMode(false);

    const sections = extractList(sectionsRes.data);
    const match = sections.find(
      (s) => (s.sectionKey === sectionKey ||
             (sectionKey === 'brands-in-spotlight' && s.sectionKey === 'spotlight') ||
             (sectionKey === 'best-quality-guaranteed' && s.sectionKey === 'best-quality') ||
             (sectionKey === 'spotlight' && s.sectionKey === 'brands-in-spotlight') ||
             (sectionKey === 'best-quality' && s.sectionKey === 'best-quality-guaranteed')) &&
             (s.commerceFlow || 'standard') === commerceFlow
    );

    setSectionData({
      title: match?.title || SECTION_TITLES[sectionKey] || sectionKey,
      titleMedia: match?.titleMedia || null,
      productIds: (match?.productIds || []).map((id) => String(id._id || id)),
      viewAllLink: match?.viewAllLink || '',
      isActive: match?.isActive !== false,
    });

    const catalog = extractList(productsRes.data);
    setAllProducts(catalog);

    const ids = (match?.productIds || []).map((id) => String(id._id || id));
    setProducts(ids.map((id) => catalog.find((p) => String(p._id || p.id) === String(id))).filter(Boolean));

    setLoading(false);
  }, [sectionKey, commerceFlow]);

  useEffect(() => { load(); }, [load]);

  const addProduct = () => {
    if (!selectedProductId) return;
    if (sectionData.productIds.includes(selectedProductId)) {
      toast.error('Product already in section');
      return;
    }
    const nextIds = [selectedProductId, ...sectionData.productIds];
    setSectionData((p) => ({ ...p, productIds: nextIds }));
    setProducts(nextIds.map((id) => allProducts.find((p) => String(p._id || p.id) === String(id))).filter(Boolean));
    setSelectedProductId('');
  };

  const removeProduct = (productId) => {
    const nextIds = sectionData.productIds.filter((id) => id !== productId);
    setSectionData((p) => ({ ...p, productIds: nextIds }));
    setProducts(nextIds.map((id) => allProducts.find((p) => String(p._id || p.id) === String(id))).filter(Boolean));
  };

  const categoryLinkFor = (name) => `/category-products?category=${encodeURIComponent(name)}`;
  const knownLinks = [
    ...PAGE_LINK_PRESETS.map((p) => p.value),
    ...categories.map((c) => categoryLinkFor(c.name)),
  ];
  const linkSelectValue = !sectionData.viewAllLink
    ? ''
    : knownLinks.includes(sectionData.viewAllLink) ? sectionData.viewAllLink : CUSTOM_LINK;
  const [customMode, setCustomMode] = useState(false);
  const linkInvalid = !isValidViewAllLink(sectionData.viewAllLink);

  const handleSave = async () => {
    if (linkInvalid) {
      toast.error('View All link must start with "/" or http(s)://');
      return;
    }
    setSaving(true);
    const payload = {
      title: sectionData.title,
      titleMedia: sanitizeHeadingMedia(sectionData.titleMedia, { allowDefault: true }),
      productIds: sectionData.productIds,
      viewAllLink: sectionData.viewAllLink.trim(),
      isActive: sectionData.isActive,
    };
    const { error } = await sectionsApi.update(sectionKey, payload, { commerceFlow });
    
    // Also sync legacy key alias if applicable
    const aliasMap = {
      'brands-in-spotlight': 'spotlight',
      'spotlight': 'brands-in-spotlight',
      'best-quality-guaranteed': 'best-quality',
      'best-quality': 'best-quality-guaranteed',
    };
    if (aliasMap[sectionKey]) {
      await sectionsApi.update(aliasMap[sectionKey], payload, { commerceFlow }).catch(() => {});
    }

    setSaving(false);
    if (error) {
      toast.error(error);
      return;
    }
    clearPublicCache();
    toast.success('Home section published — visible on user app');
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 uppercase">{SECTION_TITLES[sectionKey] || sectionKey}</h1>
          <p className="text-slate-500 text-sm mt-1">Section key: <code className="bg-slate-100 px-1 rounded">{sectionKey}</code></p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-xl text-xs font-black uppercase disabled:opacity-50"
        >
          {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
          {saving ? 'Saving...' : 'Save & Publish'}
        </button>
      </div>

      <div className="flex gap-2 flex-wrap">
        {COMMERCE_FLOWS.map((flow) => (
          <button
            key={flow.id}
            onClick={() => setCommerceFlow(flow.id)}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase border ${commerceFlow === flow.id ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-slate-500 border-slate-200'}`}
          >
            {flow.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-400 gap-2"><Loader2 className="animate-spin" /> Loading...</div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 p-8 space-y-6">
          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Section Title</label>
              <input
                value={sectionData.title}
                onChange={(e) => setSectionData((p) => ({ ...p, title: e.target.value }))}
                className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold outline-none"
              />
            </div>
            <HeadingMediaPicker
              label="Section title icon / emoji / photo (left or right)"
              value={sectionData.titleMedia}
              onChange={(media) => setSectionData((p) => ({ ...p, titleMedia: media }))}
              previewText={sectionData.title || SECTION_TITLES[sectionKey] || sectionKey}
              showDefault
              defaultHint="Theme's built-in heading icon (if any)"
              compact
              testIdPrefix="home-section-media"
            />
          </div>

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">
              Arrow / "View All" opens
            </label>
            <select
              data-testid="view-all-link-select"
              value={customMode ? CUSTOM_LINK : linkSelectValue}
              onChange={(e) => {
                const v = e.target.value;
                if (v === CUSTOM_LINK) {
                  setCustomMode(true);
                  return;
                }
                setCustomMode(false);
                setSectionData((p) => ({ ...p, viewAllLink: v }));
              }}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold outline-none"
            >
              <option value="">Default (this section's own products page)</option>
              <optgroup label="Pages">
                {PAGE_LINK_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </optgroup>
              {categories.length > 0 && (
                <optgroup label="Categories">
                  {categories.map((c) => (
                    <option key={c._id || c.id || c.name} value={categoryLinkFor(c.name)}>{c.name}</option>
                  ))}
                </optgroup>
              )}
              <option value={CUSTOM_LINK}>Custom link…</option>
            </select>
            {(customMode || linkSelectValue === CUSTOM_LINK) && (
              <input
                data-testid="view-all-link-custom"
                value={sectionData.viewAllLink}
                onChange={(e) => setSectionData((p) => ({ ...p, viewAllLink: e.target.value }))}
                placeholder="/category-products?category=Beauty  or  https://example.com"
                className={`mt-2 w-full border rounded-xl px-4 py-3 text-sm font-mono outline-none ${linkInvalid ? 'border-red-400' : 'border-slate-200'}`}
              />
            )}
            {linkInvalid && <p className="text-xs text-red-500 mt-1">Must start with "/" or http(s)://</p>}
            <p className="text-xs text-slate-400 mt-1">
              Where users land when they tap the arrow on this section. Current: <code className="bg-slate-100 px-1 rounded">{sectionData.viewAllLink || 'default (section products page)'}</code>
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm font-bold">
            <input
              type="checkbox"
              checked={sectionData.isActive}
              onChange={(e) => setSectionData((p) => ({ ...p, isActive: e.target.checked }))}
            />
            Section active on home page
          </label>

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Add Product</label>
            <div className="flex gap-2">
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="flex-1 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold outline-none"
              >
                <option value="">Select approved product...</option>
                {allProducts.map((p) => (
                  <option key={p._id || p.id} value={String(p._id || p.id)}>
                    {p.title || p.name} — ₹{p.price}
                  </option>
                ))}
              </select>
              <button onClick={addProduct} className="px-4 py-3 bg-blue-500 text-white rounded-xl"><Plus size={16} /></button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{products.length} products in section (Top item appears first on homepage)</p>
            {products.map((product, index) => (
              <div key={product._id || product.id} className="flex items-center gap-4 p-3 border border-slate-100 rounded-xl relative">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${index === 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                  #{index + 1} {index === 0 ? '(Newest / First)' : ''}
                </span>
                <img
                  src={product.images?.[0]?.url || product.image || 'https://via.placeholder.com/64'}
                  alt=""
                  className="w-12 h-12 rounded-lg object-cover bg-slate-100"
                />
                <div className="flex-1">
                  <p className="font-bold text-sm">{product.title || product.name}</p>
                  <p className="text-xs text-slate-400">₹{product.price}</p>
                </div>
                <button onClick={() => removeProduct(String(product._id || product.id))} className="p-2 text-red-500 bg-red-50 rounded-lg">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default HomeSectionsManager;
