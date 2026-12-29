import React, { useState, useEffect } from 'react';
import { settingsApi } from '../services/api';
import {
  Globe, Save, CheckCircle2, ChevronRight, AlertCircle, CreditCard, Receipt, Plus, Trash2,
  Zap, Gift, Clock, ShoppingCart, ClipboardList, UserCog, Share2, Bell
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import CashbackSettings, { DEFAULT_CASHBACK, cashbackForSave } from '../components/CashbackSettings';
import ShopHoursSettings, { DEFAULT_SHOP_HOURS, shopHoursForSave } from '../components/ShopHoursSettings';
import SurgeSettings, { DEFAULT_SURGE, surgeForSave } from '../components/SurgeSettings';
import CheckoutContentSettings, { railsForSave, contentForSave } from '../components/CheckoutContentSettings';
import { Group, TextField, NumberField, Toggle } from '../components/SettingsUi';
import AccountSettings from '../components/AccountSettings';
import SocialLinksSettings from '../components/SocialLinksSettings';

// One tab per kind of setting, so each thing has a single obvious place.
const SECTIONS = [
  { id: 'General', icon: Globe, label: 'Platform Info', about: 'Business name and the contacts shown to customers.' },
  { id: 'Social', icon: Share2, label: 'Social Links', about: 'The social icons at the bottom of the app and on the login page.' },
  { id: 'StockAlert', icon: Bell, label: 'Sold Out & Notify', about: 'The words customers see on a sold-out product and its Notify Me button.' },
  { id: 'Fees', icon: Receipt, label: 'Fees & Charges', about: 'Every charge on a customer bill, the minimum order and the seller commission.' },
  { id: 'Surge', icon: Zap, label: 'Surge Charge', about: 'Extra charge during high demand.' },
  { id: 'Cashback', icon: Gift, label: 'Cashback', about: 'The cashback offer customers get.' },
  { id: 'Hours', icon: Clock, label: 'Shop Hours', about: 'When each tab accepts orders.' },
  { id: 'CartPage', icon: ShoppingCart, label: 'Cart & Checkout Page', about: 'What customers see on the cart, order summary and payment pages.' },
  { id: 'Rules', icon: ClipboardList, label: 'Order Rules', about: 'Quantity limits, login and delivery-area rules.' },
  { id: 'Payments', icon: CreditCard, label: 'Payments & Modes', about: 'Payment methods and the shopping modes that are switched on.' },
  { id: 'Account', icon: UserCog, label: 'My Account', about: 'Your own name, login email and password.' },
];

// Empty / invalid input falls back; a real 0 is kept.
const num = (value, fallback) => {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

// Saved values over the server defaults, one level deep (same rule as the storefront).
const mergeContent = (defaults, saved) => {
  if (!defaults) return saved || null;
  const out = { ...defaults };
  Object.keys(defaults).forEach((k) => {
    if (saved?.[k] === undefined) return;
    out[k] = defaults[k] && typeof defaults[k] === 'object' && !Array.isArray(defaults[k]) ? { ...defaults[k], ...saved[k] } : saved[k];
  });
  return out;
};

const Settings = () => {
  const [activeSection, setActiveSection] = useState('General');
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formValues, setFormValues] = useState({
    platformName: 'Mithilakart',
    supportEmail: 'support@mithilakart.com',
    helpline: '+91 1800 123 4567',
    supportWhatsapp: '',
    socialLinks: null, // the saved list (or the server's default one) once settings load
    stockAlert: null, // same: defaults + saved words
    commission: 10,
    gst: '',
    platformFee: 0,
    packagingFee: 0,
    minOrderAmount: 0,
    maxDeliveryRadiusKm: 25,
    codEnabled: true,
    codHandlingFee: 0,
    expressSurcharge: 0,
    freeShippingThreshold: 150,
    defaultDeliveryCharge: 25,
    handlingFee: 11,
    handlingFeeTiers: [
      { minSubtotal: 99, discountPercent: 30 },
      { minSubtotal: 150, discountPercent: 60 },
      { minSubtotal: 250, discountPercent: 100 },
    ],
    maxQuantityPerItem: 10,
    maxCartItems: 30,
    limitedQuantityMessage: 'Limited quantity due to high demand',
    loginRequired: true,
    surgeConfig: DEFAULT_SURGE,
    shopHours: DEFAULT_SHOP_HOURS,
    cashbackConfig: DEFAULT_CASHBACK,
    walletCheckoutEnabled: false,
    blockUnserviceablePincodes: false,
    // Filled from the server's defaults + saved values once settings load.
    cartRails: null,
    checkoutContent: null,
    packageMinPricePercent: 40,
    razorpayEnabled: true,
    quickCommerceEnabled: true,
    ecommerceEnabled: true,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error: apiError } = await settingsApi.getAll();
      if (cancelled) return;
      if (apiError) {
        setError(apiError);
      } else if (data) {
        setError(null);
        const s = data.settings || {};
        setFormValues((prev) => ({
          ...prev,
          platformName: s.platformName ?? prev.platformName,
          supportEmail: s.supportEmail ?? prev.supportEmail,
          helpline: s.helpline ?? prev.helpline,
          supportWhatsapp: s.supportWhatsapp ?? prev.supportWhatsapp,
          socialLinks: s.socialLinks || data.defaults?.socialLinks || prev.socialLinks,
          stockAlert: data.defaults?.stockAlert ? { ...data.defaults.stockAlert, ...s.stockAlert } : prev.stockAlert,
          gst: s.gst ?? prev.gst,
          platformFee: s.platformFee ?? prev.platformFee,
          packagingFee: s.packagingFee ?? prev.packagingFee,
          minOrderAmount: s.minOrderAmount ?? prev.minOrderAmount,
          maxDeliveryRadiusKm: s.maxDeliveryRadiusKm ?? prev.maxDeliveryRadiusKm,
          codEnabled: s.codEnabled ?? prev.codEnabled,
          codHandlingFee: s.codHandlingFee ?? prev.codHandlingFee,
          expressSurcharge: s.expressSurcharge ?? prev.expressSurcharge,
          freeShippingThreshold: s.freeShippingThreshold ?? prev.freeShippingThreshold,
          defaultDeliveryCharge: s.defaultDeliveryCharge ?? prev.defaultDeliveryCharge,
          handlingFee: s.handlingFee ?? prev.handlingFee,
          handlingFeeTiers: Array.isArray(s.handlingFeeTiers) ? s.handlingFeeTiers : prev.handlingFeeTiers,
          maxQuantityPerItem: s.maxQuantityPerItem ?? prev.maxQuantityPerItem,
          maxCartItems: s.maxCartItems ?? prev.maxCartItems,
          limitedQuantityMessage: s.limitedQuantityMessage ?? prev.limitedQuantityMessage,
          loginRequired: s.loginRequired ?? prev.loginRequired,
          surgeConfig: s.surgeConfig && typeof s.surgeConfig === 'object' ? { ...DEFAULT_SURGE, ...s.surgeConfig } : prev.surgeConfig,
          shopHours: s.shopHours && typeof s.shopHours === 'object' ? { ...DEFAULT_SHOP_HOURS, ...s.shopHours } : prev.shopHours,
          cashbackConfig: s.cashbackConfig && typeof s.cashbackConfig === 'object' ? { ...DEFAULT_CASHBACK, ...s.cashbackConfig } : prev.cashbackConfig,
          walletCheckoutEnabled: s.walletCheckoutEnabled === true,
          blockUnserviceablePincodes: s.blockUnserviceablePincodes === true,
          cartRails: s.cartRails || data.defaults?.cartRails || prev.cartRails,
          checkoutContent: mergeContent(data.defaults?.checkoutContent, s.checkoutContent) || prev.checkoutContent,
          packageMinPricePercent: s.packageMinPricePercent ?? prev.packageMinPricePercent,
          razorpayEnabled: s.razorpayEnabled ?? prev.razorpayEnabled,
          quickCommerceEnabled: s.quickCommerceEnabled ?? prev.quickCommerceEnabled,
          ecommerceEnabled: s.ecommerceEnabled ?? prev.ecommerceEnabled,
          commission: data.commission?.rate != null ? Math.round(data.commission.rate * 100) : prev.commission,
        }));
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const updateField = (key, value) => setFormValues((v) => ({ ...v, [key]: value }));

  const handleSave = async () => {
    const { error: settingsError } = await settingsApi.update({
      platformName: formValues.platformName,
      supportEmail: formValues.supportEmail,
      helpline: formValues.helpline,
      supportWhatsapp: String(formValues.supportWhatsapp || '').trim(),
      ...(formValues.socialLinks ? { socialLinks: formValues.socialLinks } : {}),
      ...(formValues.stockAlert ? { stockAlert: formValues.stockAlert } : {}),
      gst: formValues.gst,
      platformFee: Number(formValues.platformFee) || 0,
      packagingFee: Number(formValues.packagingFee) || 0,
      minOrderAmount: Number(formValues.minOrderAmount) || 0,
      maxDeliveryRadiusKm: Number(formValues.maxDeliveryRadiusKm) || 25,
      codEnabled: formValues.codEnabled,
      codHandlingFee: Number(formValues.codHandlingFee) || 0,
      expressSurcharge: Number(formValues.expressSurcharge) || 0,
      // 0 is a real value here (free delivery for everyone / no handling fee), so no `|| default`.
      freeShippingThreshold: num(formValues.freeShippingThreshold, 150),
      defaultDeliveryCharge: num(formValues.defaultDeliveryCharge, 25),
      handlingFee: num(formValues.handlingFee, 11),
      handlingFeeTiers: formValues.handlingFeeTiers
        .map((t) => ({ minSubtotal: num(t.minSubtotal, 0), discountPercent: num(t.discountPercent, 0) }))
        .sort((a, b) => a.minSubtotal - b.minSubtotal),
      maxQuantityPerItem: Math.floor(num(formValues.maxQuantityPerItem, 0)),
      maxCartItems: Math.floor(num(formValues.maxCartItems, 0)),
      limitedQuantityMessage: String(formValues.limitedQuantityMessage || '').trim() || 'Limited quantity due to high demand',
      loginRequired: formValues.loginRequired,
      surgeConfig: surgeForSave(formValues.surgeConfig),
      shopHours: shopHoursForSave(formValues.shopHours),
      cashbackConfig: cashbackForSave(formValues.cashbackConfig),
      walletCheckoutEnabled: formValues.walletCheckoutEnabled,
      blockUnserviceablePincodes: formValues.blockUnserviceablePincodes,
      ...(formValues.cartRails ? { cartRails: railsForSave(formValues.cartRails) } : {}),
      ...(formValues.checkoutContent ? { checkoutContent: contentForSave(formValues.checkoutContent) } : {}),
      packageMinPricePercent: num(formValues.packageMinPricePercent, 40),
      razorpayEnabled: formValues.razorpayEnabled,
      quickCommerceEnabled: formValues.quickCommerceEnabled,
      ecommerceEnabled: formValues.ecommerceEnabled,
    });

    const { error: commissionError } = await settingsApi.updateCommission({
      rate: Number(formValues.commission) / 100,
    });

    if (settingsError || commissionError) {
      toast.error(settingsError || commissionError);
      return;
    }

    setSaved(true);
    toast.success('Platform settings saved — checkout pricing updates immediately');
    setTimeout(() => setSaved(false), 2500);
  };

  const bind = (field) => ({ value: formValues[field], onChange: (v) => updateField(field, v) });
  const current = SECTIONS.find((s) => s.id === activeSection) || SECTIONS[0];
  const tiers = formValues.handlingFeeTiers;
  const setTier = (i, patch) => updateField('handlingFeeTiers', tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const saveLabel = saved ? 'Settings Updated!' : 'Save Changes';
  const saveColour = saved ? 'bg-green-500 text-white' : 'bg-blue-600 text-white shadow-blue-100';
  const two = 'grid grid-cols-1 md:grid-cols-2 gap-6';
  // My Account saves itself; the page's Save button is for platform settings only.
  const isAccount = activeSection === 'Account';

  return (
    <div className="space-y-6 pb-28 lg:pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-end">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl break-words font-semibold text-slate-900 tracking-tight font-montserrat uppercase">Platform Settings</h1>
          <p className="text-slate-500 font-medium mt-1 font-raleway">Single source of truth for fees, modes, and business rules.</p>
        </div>
        {!isAccount && (
          <button
            onClick={handleSave}
            disabled={loading}
            data-testid="settings-save"
            className={`hidden lg:flex items-center gap-2 px-8 py-3 rounded-xl text-xs font-semibold uppercase tracking-widest transition-all shadow-lg disabled:opacity-50 hover:scale-105 ${saveColour}`}
          >
            {saved ? <CheckCircle2 size={16} /> : <Save size={16} />}
            {saveLabel}
          </button>
        )}
      </div>

      {error && !isAccount && (
        <div className="bg-red-50 border border-red-100 text-red-600 text-sm font-bold px-4 py-3 rounded-xl">{error}</div>
      )}

      <div className="flex flex-col lg:flex-row gap-4 lg:gap-8">
        {/* Phone / tablet: a dropdown, so the chosen settings are visible right below it. */}
        <label className="lg:hidden block">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest block mb-1">Choose what to edit</span>
          <select
            value={activeSection}
            onChange={(e) => setActiveSection(e.target.value)}
            data-testid="settings-tab-select"
            className="w-full h-12 bg-white border border-slate-200 rounded-xl px-4 text-sm font-bold text-slate-900 outline-none"
          >
            {SECTIONS.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}
          </select>
        </label>

        <nav className="hidden lg:block lg:w-72 flex-shrink-0 space-y-2" aria-label="Settings sections">
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              aria-current={activeSection === section.id ? 'page' : undefined}
              onClick={() => setActiveSection(section.id)}
              className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl text-left text-[11px] font-semibold uppercase tracking-widest transition-all ${
                activeSection === section.id
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-100'
                  : 'bg-white text-slate-400 hover:bg-slate-50 border border-transparent hover:border-slate-100'
              }`}
            >
              <section.icon size={18} className="flex-shrink-0" />
              {section.label}
              {activeSection === section.id && <ChevronRight size={14} className="ml-auto flex-shrink-0 opacity-50" />}
            </button>
          ))}
        </nav>

        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
              data-testid="settings-panel"
              data-section={activeSection}
            >
              <div className="px-1">
                <h2 className="text-lg font-black text-slate-900 tracking-tight">{current.label}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{current.about}</p>
              </div>

              {isAccount && <AccountSettings />}

              {activeSection === 'General' && (
                <Group>
                  <div className={two}>
                    <TextField label="Platform Name" {...bind('platformName')} />
                    <TextField label="Support Email" type="email" {...bind('supportEmail')} />
                    <TextField label="Helpline Number" {...bind('helpline')} />
                    <TextField
                      label="Support WhatsApp Number"
                      type="tel"
                      inputMode="tel"
                      placeholder="e.g. 919876500000"
                      data-testid="support-whatsapp-input"
                      hint={'Customers chat with you on this number from "Need Help with this Order" and the footer. Write it with the country code (91 for India). Leave empty to hide the order-page button.'}
                      {...bind('supportWhatsapp')}
                    />
                    <TextField label="GST Registration" {...bind('gst')} />
                  </div>
                </Group>
              )}

              {activeSection === 'StockAlert' && (
                <Group title="Sold out & notify" description="Used in every section, in that section's colour. Leave a box empty to use the original words.">
                  <div className={two}>
                    {[
                      ['soldOutText', 'Sold out text', 20, 'Sold Out', 'On the picture of a product with no stock.'],
                      ['buttonText', 'Button text', 20, 'Notify Me', 'The button that asks for a back-in-stock alert.'],
                      ['alertOnText', 'Button text after tapping', 20, 'Alert On!', 'Shown once the customer has asked.'],
                      ['message', 'Alert message', 90, 'We will notify once stock is available', 'The short message that appears above the button.'],
                    ].map(([key, label, limit, placeholder, hint]) => (
                      <TextField
                        key={key}
                        label={label}
                        hint={hint}
                        maxLength={limit}
                        placeholder={placeholder}
                        data-testid={`stock-alert-${key}`}
                        disabled={!formValues.stockAlert}
                        value={formValues.stockAlert?.[key] ?? ''}
                        onChange={(v) => updateField('stockAlert', { ...formValues.stockAlert, [key]: v })}
                      />
                    ))}
                  </div>
                </Group>
              )}

              {activeSection === 'Social' && (
                <SocialLinksSettings
                  links={formValues.socialLinks}
                  onChange={(links) => updateField('socialLinks', links)}
                  whatsapp={formValues.supportWhatsapp}
                  onWhatsapp={(v) => updateField('supportWhatsapp', v)}
                />
              )}

              {activeSection === 'Fees' && (
                <>
                  <Group title="Handling fee" description="Shown to customers as a crossed-out base fee with a discount that grows with the order value.">
                    <div className={two}>
                      <NumberField label="Base handling fee" suffix="₹" {...bind('handlingFee')} />
                    </div>
                    <div className="mt-5 space-y-3">
                      {tiers.map((tier, i) => (
                        <div key={i} className="flex flex-wrap items-center gap-3 bg-slate-50 border border-slate-100 rounded-xl px-4 py-3">
                          <span className="text-[10px] font-black text-slate-400 uppercase">Orders from ₹</span>
                          <input
                            type="number" min="0" value={tier.minSubtotal}
                            aria-label={`Tier ${i + 1} minimum order value`}
                            onChange={(e) => setTier(i, { minSubtotal: e.target.value })}
                            className="w-24 bg-white border border-slate-200 rounded-lg py-2 px-3 text-sm font-bold outline-none"
                          />
                          <span className="text-[10px] font-black text-slate-400 uppercase">get</span>
                          <input
                            type="number" min="0" max="100" value={tier.discountPercent}
                            aria-label={`Tier ${i + 1} discount percent`}
                            onChange={(e) => setTier(i, { discountPercent: e.target.value })}
                            className="w-20 bg-white border border-slate-200 rounded-lg py-2 px-3 text-sm font-bold outline-none"
                          />
                          <span className="text-[10px] font-black text-slate-400 uppercase">% off (100 = free)</span>
                          <button
                            type="button" aria-label={`Remove tier ${i + 1}`}
                            onClick={() => updateField('handlingFeeTiers', tiers.filter((_, j) => j !== i))}
                            className="ml-auto p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                          ><Trash2 size={16} /></button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => updateField('handlingFeeTiers', [...tiers, { minSubtotal: '', discountPercent: '' }])}
                        className="flex items-center gap-2 text-xs font-black text-blue-600 uppercase tracking-wider"
                      ><Plus size={14} /> Add tier</button>
                    </div>
                  </Group>

                  <Group title="Delivery" description="The delivery fee is charged below the free-delivery value; it shows crossed out once the customer qualifies.">
                    <div className={two}>
                      <NumberField label="Delivery fee" suffix="₹" {...bind('defaultDeliveryCharge')} />
                      <NumberField label="Free delivery on orders above" suffix="₹" {...bind('freeShippingThreshold')} />
                      <NumberField label="Express delivery surcharge" suffix="₹" {...bind('expressSurcharge')} />
                    </div>
                  </Group>

                  <Group title="Other charges on an order">
                    <div className={two}>
                      <NumberField label="Platform fee (per order)" suffix="₹" {...bind('platformFee')} />
                      <NumberField label="Packaging fee (per order)" suffix="₹" {...bind('packagingFee')} />
                      <NumberField label="COD handling fee" suffix="₹" {...bind('codHandlingFee')} />
                    </div>
                  </Group>

                  <Group title="Minimum order">
                    <div className={two}>
                      <NumberField label="Minimum order value" suffix="₹" {...bind('minOrderAmount')} />
                    </div>
                  </Group>

                  <Group title="Seller commission">
                    <div className={two}>
                      <NumberField label="Platform commission (%)" suffix="%" {...bind('commission')} />
                    </div>
                    <div className="mt-5 p-5 bg-slate-50 rounded-2xl border border-slate-100 flex items-start gap-4">
                      <AlertCircle size={20} className="text-amber-500 flex-shrink-0" />
                      <p className="text-xs text-slate-500 font-medium leading-relaxed">
                        Commission, platform fee, and packaging fee are snapshotted at order placement. Category-specific commission rules can be managed under Finance → Commission Policy.
                      </p>
                    </div>
                  </Group>
                </>
              )}

              {activeSection === 'Surge' && (
                <Group>
                  <SurgeSettings
                    value={formValues.surgeConfig}
                    onChange={(v) => updateField('surgeConfig', v)}
                    fees={{
                      handlingFee: num(formValues.handlingFee, 0),
                      handlingFeeTiers: tiers.map((t) => ({ minSubtotal: num(t.minSubtotal, 0), discountPercent: num(t.discountPercent, 0) })),
                      defaultDeliveryCharge: num(formValues.defaultDeliveryCharge, 0),
                      freeShippingThreshold: num(formValues.freeShippingThreshold, 0),
                      platformFee: num(formValues.platformFee, 0),
                      packagingFee: num(formValues.packagingFee, 0),
                    }}
                  />
                </Group>
              )}

              {activeSection === 'Cashback' && (
                <Group>
                  <CashbackSettings value={formValues.cashbackConfig} onChange={(v) => updateField('cashbackConfig', v)} />
                </Group>
              )}

              {activeSection === 'Hours' && (
                <Group>
                  <ShopHoursSettings value={formValues.shopHours} onChange={(v) => updateField('shopHours', v)} />
                </Group>
              )}

              {activeSection === 'CartPage' && (
                formValues.cartRails && formValues.checkoutContent ? (
                  <CheckoutContentSettings
                    rails={formValues.cartRails}
                    content={formValues.checkoutContent}
                    onRails={(v) => updateField('cartRails', v)}
                    onContent={(v) => setFormValues((prev) => ({ ...prev, checkoutContent: typeof v === 'function' ? v(prev.checkoutContent) : v }))}
                  />
                ) : (
                  <Group><p className="text-sm text-slate-500">{loading ? 'Loading…' : 'These settings could not be loaded. Refresh the page to try again.'}</p></Group>
                )
              )}

              {activeSection === 'Rules' && (
                <>
                  <Group title="Purchase limits (per customer)" description={'A product\'s own "max order quantity" can only tighten these. 0 means no limit.'}>
                    <div className={two}>
                      <NumberField label="Max quantity of one item" {...bind('maxQuantityPerItem')} />
                      <NumberField label="Max different items in a cart" {...bind('maxCartItems')} />
                    </div>
                    <div className="mt-6">
                      <TextField label="Message shown at the limit" maxLength={160} {...bind('limitedQuantityMessage')} />
                    </div>
                  </Group>

                  <Group title="Delivery area">
                    <div className="space-y-4">
                      <Toggle
                        label="Stop checkout when the courier does not deliver to the pincode"
                        hint="Off: the order is accepted even when the courier says no."
                        checked={formValues.blockUnserviceablePincodes}
                        onChange={(v) => updateField('blockUnserviceablePincodes', v)}
                      />
                      <div className={two}>
                        <NumberField label="Max quick-commerce delivery radius" suffix="km" {...bind('maxDeliveryRadiusKm')} />
                      </div>
                    </div>
                  </Group>

                  <Group title="Accounts & packages">
                    <div className="space-y-4">
                      <Toggle
                        label="Login required to shop"
                        hint="On: no guest carts — visitors are asked to log in before adding to cart"
                        checked={formValues.loginRequired}
                        onChange={(v) => updateField('loginRequired', v)}
                      />
                      <NumberField label="Default minimum value of a customised package (% of full price)" suffix="%" {...bind('packageMinPricePercent')} />
                    </div>
                  </Group>
                </>
              )}

              {activeSection === 'Payments' && (
                <>
                  <Group title="Payment methods">
                    <div className="space-y-4">
                      <Toggle
                        label="Razorpay Online Payments"
                        hint="Toggle online payment availability (keys configured in backend .env)"
                        checked={formValues.razorpayEnabled}
                        onChange={(v) => updateField('razorpayEnabled', v)}
                      />
                      <Toggle
                        label="Cash on Delivery (COD)"
                        hint="Disable to hide COD at checkout"
                        checked={formValues.codEnabled}
                        onChange={(v) => updateField('codEnabled', v)}
                      />
                      <Toggle
                        label="Pay with wallet balance at checkout"
                        hint="Customers can spend their wallet balance on an order"
                        checked={formValues.walletCheckoutEnabled}
                        onChange={(v) => updateField('walletCheckoutEnabled', v)}
                      />
                    </div>
                    <div className="mt-5 p-5 bg-amber-50 rounded-2xl border border-amber-100 flex items-start gap-4">
                      <AlertCircle size={20} className="text-amber-600 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-black text-amber-900 uppercase tracking-widest">Razorpay API Keys</p>
                        <p className="text-xs text-amber-700 mt-2 leading-relaxed break-words">
                          Production Razorpay Key ID and Secret must be set in <code className="bg-white px-1 rounded">backend/.env</code> (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET). This toggle controls whether users see the online payment option.
                        </p>
                      </div>
                    </div>
                  </Group>

                  <Group title="Shopping modes">
                    <div className="space-y-4">
                      <Toggle
                        label="Quick Commerce"
                        hint="15–45 min delivery, nearby sellers & delivery partners"
                        checked={formValues.quickCommerceEnabled}
                        onChange={(v) => updateField('quickCommerceEnabled', v)}
                      />
                      <Toggle
                        label="E-commerce (Pan-India)"
                        hint="Standard shipping flow for all-India products"
                        checked={formValues.ecommerceEnabled}
                        onChange={(v) => updateField('ecommerceEnabled', v)}
                      />
                    </div>
                  </Group>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Phone / tablet: Save stays in reach however far the admin has scrolled. */}
      {!isAccount && <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-slate-200 p-3 pb-[calc(12px+var(--safe-bottom))] shadow-[0_-6px_20px_rgba(15,23,42,0.08)]">
        <button
          onClick={handleSave}
          disabled={loading}
          data-testid="settings-save-mobile"
          className={`w-full h-12 flex items-center justify-center gap-2 rounded-xl text-xs font-semibold uppercase tracking-widest disabled:opacity-50 ${saveColour}`}
        >
          {saved ? <CheckCircle2 size={16} /> : <Save size={16} />}
          {saveLabel}
        </button>
      </div>}
    </div>
  );
};

export default Settings;
