const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const { YOU_POPUP_SETTING_KEY, YOU_POPUP_LABEL_MAX, YOU_POPUP_MAX_ITEMS, YOU_POPUP_ITEMS, YOU_POPUP_EXTRA_ITEMS } = require('../../constants/youPopup');
const { mergeYouPopupItems } = require('../platform/youPopupMerge');
const { HELP_CENTER_SETTING_KEY } = require('../../constants/helpCenter');
const { validateHelpCenter, resolveHelpCenter } = require('../platform/helpCenterContent');
const { normalizeWhatsappNumber } = require('../../utils/whatsappNumber');
const { DEFAULT_SOCIAL_LINKS, socialLinksError, cleanSocialLinks, readSocialLinks } = require('../../constants/socialLinks');
const { DEFAULT_STOCK_ALERT, STOCK_ALERT_LIMITS } = require('../../constants/stockAlert');
const { normalizeFlashScreens, flashScreensError } = require('../../constants/flashScreens');

class AdminPlatformSettingsService extends BaseService {
  constructor({ platformSettingRepository, commissionRuleRepository, platformConfigService = null }) {
    super();
    this.platformSettingRepository = platformSettingRepository;
    this.commissionRuleRepository = commissionRuleRepository;
    this.platformConfigService = platformConfigService;
  }

  async getSettings() {
    const settings = await this.platformSettingRepository.find({ deletedAt: null });
    const map = {};
    for (const s of settings) map[s.key] = s.value;
    // An older save was one address per platform; the settings page edits a list.
    if (map.socialLinks !== undefined) map.socialLinks = readSocialLinks(map.socialLinks);

    const defaultCommission = await this.commissionRuleRepository.findDefault();
    const { DEFAULT_CART_RAILS, DEFAULT_CHECKOUT_CONTENT } = require('../../constants/checkoutContent');
    const { DEFAULT_CART_DESIGN } = require('../../constants/cartDesign');
    const { DEFAULT_SHOPPING_LIST_PDF } = require('../../constants/shoppingListPdf');
    const { DEFAULT_CART_MENU } = require('../../constants/cartMenu');
    const { DEFAULT_PUROHIT_CARD } = require('../../constants/purohitCard');
    const { DEFAULT_PRODUCT_CARD_FRAMES } = require('../../constants/productCardFrames');
    const { DEFAULT_CATEGORY_BOX } = require('../../constants/categoryBox');
    const { DEFAULT_ORDER_GAME } = require('../../constants/orderGame');
    return {
      settings: map,
      // What the storefront uses until an admin saves their own (single source of truth).
      defaults: { cartRails: DEFAULT_CART_RAILS, checkoutContent: DEFAULT_CHECKOUT_CONTENT, cartDesign: DEFAULT_CART_DESIGN, shoppingListPdf: DEFAULT_SHOPPING_LIST_PDF, cartMenu: DEFAULT_CART_MENU, purohitCard: DEFAULT_PUROHIT_CARD, productCardFrames: DEFAULT_PRODUCT_CARD_FRAMES, categoryBox: DEFAULT_CATEGORY_BOX, orderGame: DEFAULT_ORDER_GAME, socialLinks: DEFAULT_SOCIAL_LINKS, stockAlert: DEFAULT_STOCK_ALERT },
      commission: defaultCommission ? { rate: defaultCommission.rate, name: defaultCommission.name } : null,
    };
  }

  /**
   * Checkout fees, purchase limits and package rules are read straight into customers'
   * bills, so a malformed value must never reach the store (a string fee would turn every
   * total into NaN). Only the keys below are checked; all other settings keep their
   * existing behaviour.
   */
  _validateCheckoutSettings(updates) {
    const num = (key, { min = 0, max = 10000000, integer = false } = {}) => {
      if (updates[key] === undefined) return;
      const v = updates[key];
      if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v))) {
        throw AppError.validation(`${key} must be ${integer ? 'a whole ' : 'a '}number between ${min} and ${max}`);
      }
    };
    ['handlingFee', 'defaultDeliveryCharge', 'freeShippingThreshold', 'platformFee', 'packagingFee', 'minOrderAmount', 'codHandlingFee'].forEach((k) => num(k));
    num('maxQuantityPerItem', { max: 1000, integer: true });
    num('maxCartItems', { max: 1000, integer: true });
    num('packageMinPricePercent', { max: 100 });

    if (updates.loginRequired !== undefined && typeof updates.loginRequired !== 'boolean') {
      throw AppError.validation('loginRequired must be true or false');
    }
    if (updates.limitedQuantityMessage !== undefined) {
      const m = updates.limitedQuantityMessage;
      if (typeof m !== 'string' || !m.trim() || m.length > 160 || /[<>]/.test(m)) {
        throw AppError.validation('limitedQuantityMessage must be 1-160 characters without < or >');
      }
    }
    if (updates.supportWhatsapp !== undefined && normalizeWhatsappNumber(updates.supportWhatsapp) === null) {
      throw AppError.validation('Support WhatsApp Number must be a phone number with the country code, for example 919876500000');
    }
    if (updates.socialLinks !== undefined) {
      const problem = socialLinksError(updates.socialLinks);
      if (problem) throw AppError.validation(problem);
    }
    if (updates.flashScreens !== undefined) {
      const problem = flashScreensError(updates.flashScreens);
      if (problem) throw AppError.validation(problem);
    }
    if (updates.stockAlert !== undefined) {
      const words = updates.stockAlert;
      if (!words || typeof words !== 'object' || Array.isArray(words)) throw AppError.validation('stockAlert must be an object');
      Object.entries(words).forEach(([name, text]) => {
        if (!(name in STOCK_ALERT_LIMITS)) throw AppError.validation(`Unknown sold-out text: ${name}`);
        if (typeof text !== 'string' || text.trim().length > STOCK_ALERT_LIMITS[name] || /[<>]/.test(text)) {
          throw AppError.validation(`Sold Out & Notify: ${name} must be up to ${STOCK_ALERT_LIMITS[name]} characters without < or >`);
        }
      });
    }
    if (updates.surgeConfig !== undefined) this._validateSurgeConfig(updates.surgeConfig);
    if (updates.shopHours !== undefined) this._validateShopHours(updates.shopHours);
    if (updates.cashbackConfig !== undefined) this._validateCashback(updates.cashbackConfig);
    ['walletCheckoutEnabled', 'blockUnserviceablePincodes'].forEach((k) => {
      if (updates[k] !== undefined && typeof updates[k] !== 'boolean') throw AppError.validation(`${k} must be true or false`);
    });
    if (updates.cartRails !== undefined) this._validateCartRails(updates.cartRails);
    if (updates.checkoutContent !== undefined) this._validateCheckoutContent(updates.checkoutContent);
    if (updates.cartDesign !== undefined) this._validateCartDesign(updates.cartDesign);
    if (updates.shoppingListPdf !== undefined) this._validateShoppingListPdf(updates.shoppingListPdf);
    if (updates.cartMenu !== undefined) this._validateCartMenu(updates.cartMenu);
    if (updates.purohitCard !== undefined) this._validatePurohitCard(updates.purohitCard);
    if (updates.productCardFrames !== undefined) this._validateProductCardFrames(updates.productCardFrames);
    if (updates.categoryBox !== undefined) this._validateCategoryBox(updates.categoryBox);
    if (updates.orderGame !== undefined) this._validateOrderGame(updates.orderGame);
    if (updates.handlingFeeTiers !== undefined) {
      const tiers = updates.handlingFeeTiers;
      if (!Array.isArray(tiers) || tiers.length > 10) throw AppError.validation('handlingFeeTiers must be a list of at most 10 tiers');
      const seen = new Set();
      tiers.forEach((t) => {
        const ok = t && Number.isFinite(t.minSubtotal) && t.minSubtotal >= 0
          && Number.isFinite(t.discountPercent) && t.discountPercent >= 0 && t.discountPercent <= 100;
        if (!ok) throw AppError.validation('Each handling-fee tier needs minSubtotal >= 0 and discountPercent between 0 and 100');
        if (seen.has(t.minSubtotal)) throw AppError.validation('Two handling-fee tiers cannot start at the same order value');
        seen.add(t.minSubtotal);
      });
    }
  }

  /** Cart page design: colours must be #hex, numbers inside their range, sections known. */
  _validateCartDesign(d) {
    const { TABS, PAGE_SECTIONS, COLOR_TOKENS, NUMBER_TOKENS, SECTION_NUMBERS } = require('../../constants/cartDesign');
    const COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw AppError.validation('cartDesign must be an object');
    const tokens = (t, where) => {
      if (t === undefined) return;
      if (!t || typeof t !== 'object' || Array.isArray(t)) throw AppError.validation(`${where} must be an object`);
      COLOR_TOKENS.forEach((k) => {
        if (t[k] !== undefined && t[k] !== '' && t[k] !== null && !(typeof t[k] === 'string' && COLOR_RE.test(t[k]))) {
          throw AppError.validation(`${where}.${k} must be a colour like #1a7f37 (or empty to follow the tab theme)`);
        }
      });
      Object.entries(NUMBER_TOKENS).forEach(([k, [min, max]]) => {
        if (t[k] !== undefined && t[k] !== '' && t[k] !== null && (typeof t[k] !== 'number' || !Number.isFinite(t[k]) || t[k] < min || t[k] > max)) {
          throw AppError.validation(`${where}.${k} must be a number between ${min} and ${max}`);
        }
      });
      if (t.cardShadow !== undefined && typeof t.cardShadow !== 'boolean') throw AppError.validation(`${where}.cardShadow must be true or false`);
    };
    tokens(d.global, 'cartDesign.global');
    if (d.tabs !== undefined) {
      if (!d.tabs || typeof d.tabs !== 'object' || Array.isArray(d.tabs)) throw AppError.validation('cartDesign.tabs must be an object');
      Object.keys(d.tabs).forEach((tab) => {
        if (!TABS.includes(tab)) throw AppError.validation(`cartDesign.tabs has an unknown tab: ${tab}`);
        tokens(d.tabs[tab], `cartDesign.tabs.${tab}`);
      });
    }
    if (d.pages !== undefined) {
      if (!d.pages || typeof d.pages !== 'object' || Array.isArray(d.pages)) throw AppError.validation('cartDesign.pages must be an object');
      Object.entries(d.pages).forEach(([page, def]) => {
        if (!PAGE_SECTIONS[page]) throw AppError.validation(`cartDesign.pages has an unknown page: ${page}`);
        if (!def || !Array.isArray(def.sections) || def.sections.length > 20) throw AppError.validation(`cartDesign.pages.${page}.sections must be a list`);
        def.sections.forEach((s, i) => {
          const where = `cartDesign.pages.${page}.sections[${i}]`;
          if (!s || !PAGE_SECTIONS[page].includes(s.key)) throw AppError.validation(`${where}.key is not a section of the ${page} page`);
          if (s.enabled !== undefined && typeof s.enabled !== 'boolean') throw AppError.validation(`${where}.enabled must be true or false`);
          const st = s.style || {};
          ['bg', 'border'].forEach((k) => {
            if (st[k] !== undefined && st[k] !== '' && !(typeof st[k] === 'string' && COLOR_RE.test(st[k]))) throw AppError.validation(`${where}.style.${k} must be a colour like #ffffff`);
          });
          Object.entries(SECTION_NUMBERS).forEach(([k, [min, max]]) => {
            if (st[k] !== undefined && st[k] !== '' && st[k] !== null && (typeof st[k] !== 'number' || st[k] < min || st[k] > max)) throw AppError.validation(`${where}.style.${k} must be a number between ${min} and ${max}`);
          });
          if (st.title !== undefined && (typeof st.title !== 'string' || st.title.length > 60 || /[<>]/.test(st.title))) throw AppError.validation(`${where}.style.title must be up to 60 characters without < or >`);
        });
      });
    }
  }

  /** 3-dots cart menu: known groups / rows only, plain bounded text, icons from the allowed list. */
  _validateCartMenu(d) {
    const C = require('../../constants/cartMenu');
    const bad = (m) => { throw AppError.validation(m); };
    const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    const text = (v, max, where, { allowEmpty = false } = {}) => {
      if (typeof v !== 'string' || v.length > max || /[<>]/.test(v) || (!allowEmpty && !v.trim())) {
        bad(`${where} must be ${allowEmpty ? '' : '1-'}${max} characters without < or >`);
      }
    };
    const menu = (m, where) => {
      if (!isObj(m)) bad(`${where} must be an object`);
      if (m.enabled !== undefined && typeof m.enabled !== 'boolean') bad(`${where}.enabled must be true or false`);
      if (m.title !== undefined) text(m.title, C.MAX_TITLE, `${where}.title`);
      if (m.groups === undefined) return;
      if (!Array.isArray(m.groups) || m.groups.length > C.GROUP_KEYS.length) bad(`${where}.groups must be a list`);
      const seenGroups = new Set();
      m.groups.forEach((g, gi) => {
        const gw = `${where}.groups[${gi}]`;
        if (!isObj(g) || !C.GROUP_KEYS.includes(g.key) || seenGroups.has(g.key)) bad(`${gw}.key is not a menu group`);
        seenGroups.add(g.key);
        if (g.title !== undefined) text(g.title, C.MAX_TITLE, `${gw}.title`, { allowEmpty: true });
        if (g.items === undefined) return;
        if (!Array.isArray(g.items) || g.items.length > C.ITEM_KEYS_OF[g.key].length) bad(`${gw}.items must be a list`);
        const seenItems = new Set();
        g.items.forEach((it, ii) => {
          const iw = `${gw}.items[${ii}]`;
          if (!isObj(it) || !C.ITEM_KEYS_OF[g.key].includes(it.key) || seenItems.has(it.key)) bad(`${iw}.key is not a row of this group`);
          seenItems.add(it.key);
          if (it.enabled !== undefined && typeof it.enabled !== 'boolean') bad(`${iw}.enabled must be true or false`);
          if (it.label !== undefined) text(it.label, C.MAX_LABEL, `${iw}.label`);
          if (it.sub !== undefined) text(it.sub, C.MAX_SUB, `${iw}.sub`, { allowEmpty: true });
          if (it.icon !== undefined && !C.ICON_KEYS.includes(it.icon)) bad(`${iw}.icon is not one of the available icons`);
        });
      });
    };
    menu(d, 'cartMenu');
    if (d.tabs !== undefined) {
      if (!isObj(d.tabs)) bad('cartMenu.tabs must be an object');
      Object.entries(d.tabs).forEach(([tab, m]) => {
        if (!C.TABS.includes(tab)) bad(`cartMenu.tabs has an unknown tab: ${tab}`);
        menu(m, `cartMenu.tabs.${tab}`);
      });
    }
  }

  /** Order game: an on/off per storefront section, nothing else. */
  _validateOrderGame(d) {
    const { DEFAULT_ORDER_GAME } = require('../../constants/orderGame');
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw AppError.validation('orderGame must be an object');
    Object.entries(d).forEach(([tab, on]) => {
      if (!Object.prototype.hasOwnProperty.call(DEFAULT_ORDER_GAME, tab)) throw AppError.validation(`orderGame has an unknown section: ${tab}`);
      if (typeof on !== 'boolean') throw AppError.validation(`orderGame.${tab} must be true or false`);
    });
  }

  /** Category box: only the four known sections, a #hex (or empty) colour and whole pixel sizes in range. */
  _validateCategoryBox(d) {
    const C = require('../../constants/categoryBox');
    const bad = (m) => { throw AppError.validation(m); };
    const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    if (!isObj(d)) bad('categoryBox must be an object');
    Object.entries(d).forEach(([section, b]) => {
      if (!C.BOX_SECTIONS.includes(section)) bad(`categoryBox has an unknown section: ${section}`);
      if (!isObj(b)) bad(`categoryBox.${section} must be an object`);
      Object.keys(b).forEach((k) => { if (k !== 'categories' && !Object.keys(C.BOX_DEFAULTS).includes(k)) bad(`categoryBox.${section} has an unknown field: ${k}`); });
      if (b.categories !== undefined) {
        if (!isObj(b.categories)) bad(`categoryBox.${section}.categories must be an object`);
        const entries = Object.entries(b.categories);
        if (entries.length > C.MAX_CATEGORY_OVERRIDES) bad(`categoryBox.${section}.categories can hold at most ${C.MAX_CATEGORY_OVERRIDES} categories`);
        entries.forEach(([id, o]) => {
          const at = `categoryBox.${section}.categories.${id}`;
          if (!C.CATEGORY_ID_RE.test(id)) bad(`${at} is not a category id`);
          if (!isObj(o)) bad(`${at} must be an object`);
          Object.entries(o).forEach(([k, v]) => {
            if (!C.OVERRIDE_FIELDS.includes(k)) bad(`${at} has an unknown field: ${k}`);
            if (!C.BOX_LAYOUTS.includes(v)) bad(`${at}.${k} must be 'scroll', 'grid' or empty`);
          });
        });
      }
      if (b.enabled !== undefined && typeof b.enabled !== 'boolean') bad(`categoryBox.${section}.enabled must be true or false`);
      if (b.bgColor !== undefined && !(b.bgColor === '' || (typeof b.bgColor === 'string' && C.COLOR_RE.test(b.bgColor)))) bad(`categoryBox.${section}.bgColor must be a colour like #FFF8EE or empty`);
      ['layout', 'childLayout'].forEach((k) => { if (b[k] !== undefined && !C.BOX_LAYOUTS.includes(b[k])) bad(`categoryBox.${section}.${k} must be 'scroll', 'grid' or empty`); });
      Object.entries(C.BOX_LIMITS).forEach(([key, [min, max]]) => {
        if (b[key] !== undefined && !(typeof b[key] === 'number' && Number.isFinite(b[key]) && b[key] >= min && b[key] <= max)) {
          bad(`categoryBox.${section}.${key} must be a number between ${min} and ${max}`);
        }
      });
    });
  }

  /** Product card frames: only the four known sections, each { enabled, imageUrl } with an uploaded or https image. */
  _validateProductCardFrames(d) {
    const C = require('../../constants/productCardFrames');
    const { IMAGE_URL_RE } = require('../../constants/shoppingListPdf');
    const bad = (m) => { throw AppError.validation(m); };
    const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    if (!isObj(d)) bad('productCardFrames must be an object');
    Object.entries(d).forEach(([section, f]) => {
      if (!C.FRAME_SECTIONS.includes(section)) bad(`productCardFrames has an unknown section: ${section}`);
      if (!isObj(f)) bad(`productCardFrames.${section} must be an object`);
      Object.keys(f).forEach((k) => { if (!['enabled', 'imageUrl', 'fit', ...Object.keys(C.PAD_LIMITS)].includes(k)) bad(`productCardFrames.${section} has an unknown field: ${k}`); });
      if (f.enabled !== undefined && typeof f.enabled !== 'boolean') bad(`productCardFrames.${section}.enabled must be true or false`);
      if (f.fit !== undefined && !C.FITS.includes(f.fit)) bad(`productCardFrames.${section}.fit must be one of ${C.FITS.join(', ')}`);
      Object.entries(C.PAD_LIMITS).forEach(([key, [min, max]]) => {
        if (f[key] !== undefined && !(typeof f[key] === 'number' && Number.isFinite(f[key]) && f[key] >= min && f[key] <= max)) {
          bad(`productCardFrames.${section}.${key} must be a number between ${min} and ${max}`);
        }
      });
      if (f.imageUrl !== undefined && !(f.imageUrl === '' || (typeof f.imageUrl === 'string' && f.imageUrl.length <= C.MAX_IMAGE_URL && IMAGE_URL_RE.test(f.imageUrl)))) {
        bad(`productCardFrames.${section}.imageUrl must be an uploaded image (/uploads/…) or an https:// link`);
      }
    });
  }

  /** Purohit card look: plain bounded text, #hex colours, known sizes, an uploaded or https image. */
  _validatePurohitCard(d) {
    const C = require('../../constants/purohitCard');
    const { IMAGE_URL_RE } = require('../../constants/shoppingListPdf');
    const bad = (m) => { throw AppError.validation(m); };
    const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    const obj = (v, where) => { if (!isObj(v)) bad(`${where} must be an object`); return v; };
    const known = (o, allowed, where) => Object.keys(o).forEach((k) => { if (!allowed.includes(k)) bad(`${where} has an unknown field: ${k}`); });
    const colour = (v, where) => { if (v !== undefined && !(typeof v === 'string' && C.COLOR_RE.test(v))) bad(`${where} must be a colour like #1B5E20`); };
    const flag = (v, where) => { if (v !== undefined && typeof v !== 'boolean') bad(`${where} must be true or false`); };
    const sz = (v, where) => { if (v !== undefined && !C.SIZES.includes(v)) bad(`${where} must be one of ${C.SIZES.join(', ')}`); };
    obj(d, 'purohitCard');
    known(d, ['texts', 'templateImage', 'verified', 'badge', 'name', 'designation'], 'purohitCard');
    if (d.texts !== undefined) {
      obj(d.texts, 'purohitCard.texts');
      known(d.texts, Object.keys(C.TEXT_MAX), 'purohitCard.texts');
      Object.entries(d.texts).forEach(([k, v]) => {
        if (typeof v !== 'string' || !v.trim() || v.length > C.TEXT_MAX[k] || /[<>]/.test(v)) bad(`purohitCard.texts.${k} must be 1-${C.TEXT_MAX[k]} characters without < or >`);
      });
    }
    if (d.templateImage !== undefined && d.templateImage !== '') {
      if (typeof d.templateImage !== 'string' || d.templateImage.length > C.MAX_IMAGE_URL || !IMAGE_URL_RE.test(d.templateImage.trim())) bad('purohitCard.templateImage must be an uploaded image (/uploads/…) or an https:// image link');
    }
    if (d.verified !== undefined) {
      obj(d.verified, 'purohitCard.verified');
      known(d.verified, ['show', 'tick', 'bg', 'border', 'text', 'tickBg'], 'purohitCard.verified');
      flag(d.verified.show, 'purohitCard.verified.show'); flag(d.verified.tick, 'purohitCard.verified.tick');
      ['bg', 'border', 'text', 'tickBg'].forEach((k) => colour(d.verified[k], `purohitCard.verified.${k}`));
    }
    if (d.badge !== undefined) {
      obj(d.badge, 'purohitCard.badge');
      known(d.badge, ['line1Color', 'line2Color', 'size'], 'purohitCard.badge');
      colour(d.badge.line1Color, 'purohitCard.badge.line1Color'); colour(d.badge.line2Color, 'purohitCard.badge.line2Color'); sz(d.badge.size, 'purohitCard.badge.size');
    }
    if (d.name !== undefined) {
      obj(d.name, 'purohitCard.name');
      known(d.name, ['color', 'size'], 'purohitCard.name');
      colour(d.name.color, 'purohitCard.name.color'); sz(d.name.size, 'purohitCard.name.size');
    }
    if (d.designation !== undefined) {
      obj(d.designation, 'purohitCard.designation');
      known(d.designation, ['color'], 'purohitCard.designation');
      colour(d.designation.color, 'purohitCard.designation.color');
    }
  }

  /** Shopping-list PDF text: lines are plain text of bounded length, colours #hex, switches booleans. */
  _validateShoppingListPdf(d) {
    const C = require('../../constants/shoppingListPdf');
    const COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
    const bad = (m) => { throw AppError.validation(m); };
    if (!d || typeof d !== 'object' || Array.isArray(d)) bad('shoppingListPdf must be an object');
    const text = (v, max, where) => {
      if (typeof v !== 'string' || v.length > max || /[<>]/.test(v)) bad(`${where} must be text up to ${max} characters without < or >`);
    };
    const lines = (list, where) => {
      if (!Array.isArray(list) || list.length > C.MAX_LINES) bad(`${where} must be a list of at most ${C.MAX_LINES} lines`);
      list.forEach((l, i) => {
        const at = `${where}[${i}]`;
        if (!l || typeof l !== 'object') bad(`${at} must be an object`);
        if (l.type !== undefined && l.type !== 'text' && l.type !== 'image') bad(`${at}.type must be text or image`);
        if (l.type === 'image') {
          if (typeof l.url !== 'string' || l.url.length > C.MAX_IMAGE_URL_LENGTH || !C.IMAGE_URL_RE.test(l.url.trim())) bad(`${at}.url must be an uploaded image (/uploads/…) or an https:// image link`);
          if (l.size !== undefined && !C.IMAGE_SIZES.includes(l.size)) bad(`${at}.size must be one of ${C.IMAGE_SIZES.join(', ')}`);
          if (l.align !== undefined && !C.ALIGNS.includes(l.align)) bad(`${at}.align must be one of ${C.ALIGNS.join(', ')}`);
          return;
        }
        text(l.text, C.MAX_LINE_LENGTH, `${at}.text`);
        if (l.size !== undefined && !C.SIZES.includes(l.size)) bad(`${at}.size must be one of ${C.SIZES.join(', ')}`);
        if (l.align !== undefined && !C.ALIGNS.includes(l.align)) bad(`${at}.align must be one of ${C.ALIGNS.join(', ')}`);
        if (l.bold !== undefined && typeof l.bold !== 'boolean') bad(`${at}.bold must be true or false`);
        if (l.color !== undefined && l.color !== '' && !(typeof l.color === 'string' && COLOR_RE.test(l.color))) bad(`${at}.color must be a colour like #15803d`);
      });
    };
    const disclaimer = (x, where) => {
      if (!x || typeof x !== 'object') bad(`${where} must be an object`);
      if (x.enabled !== undefined && typeof x.enabled !== 'boolean') bad(`${where}.enabled must be true or false`);
      text(x.text ?? '', C.MAX_DISCLAIMER_LENGTH, `${where}.text`);
    };
    const banner = (b, where) => {
      if (b === null) return;
      if (!b || typeof b !== 'object' || Array.isArray(b) || typeof b.url !== 'string' || b.url.length > C.MAX_IMAGE_URL_LENGTH || !C.IMAGE_URL_RE.test(b.url.trim())) bad(`${where} must be empty or an uploaded image (/uploads/…) or an https:// image link`);
    };
    const showFlags = (sh, where) => {
      if (!sh || typeof sh !== 'object' || Array.isArray(sh)) bad(`${where} must be an object`);
      Object.entries(sh).forEach(([k, v]) => {
        if (!C.SHOW_FLAGS.includes(k)) bad(`${where} has an unknown switch: ${k}`);
        if (typeof v !== 'boolean') bad(`${where}.${k} must be true or false`);
      });
    };
    if (d.title !== undefined) text(d.title, C.MAX_TITLE_LENGTH, 'shoppingListPdf.title');
    if (d.headerBanner !== undefined) banner(d.headerBanner, 'shoppingListPdf.headerBanner');
    if (d.footerBanner !== undefined) banner(d.footerBanner, 'shoppingListPdf.footerBanner');
    if (d.headerLines !== undefined) lines(d.headerLines, 'shoppingListPdf.headerLines');
    if (d.footerLines !== undefined) lines(d.footerLines, 'shoppingListPdf.footerLines');
    if (d.disclaimer !== undefined) disclaimer(d.disclaimer, 'shoppingListPdf.disclaimer');
    if (d.show !== undefined) {
      if (!d.show || typeof d.show !== 'object' || Array.isArray(d.show)) bad('shoppingListPdf.show must be an object');
      Object.entries(d.show).forEach(([k, v]) => {
        if (!C.SHOW_FLAGS.includes(k)) bad(`shoppingListPdf.show has an unknown switch: ${k}`);
        if (typeof v !== 'boolean') bad(`shoppingListPdf.show.${k} must be true or false`);
      });
    }
    if (d.tabs !== undefined) {
      if (!d.tabs || typeof d.tabs !== 'object' || Array.isArray(d.tabs)) bad('shoppingListPdf.tabs must be an object');
      Object.entries(d.tabs).forEach(([tab, o]) => {
        if (!C.TABS.includes(tab)) bad(`shoppingListPdf.tabs has an unknown tab: ${tab}`);
        if (!o || typeof o !== 'object' || Array.isArray(o)) bad(`shoppingListPdf.tabs.${tab} must be an object`);
        if (o.title !== undefined) text(o.title, C.MAX_TITLE_LENGTH, `shoppingListPdf.tabs.${tab}.title`);
        if (o.headerBanner !== undefined) banner(o.headerBanner, `shoppingListPdf.tabs.${tab}.headerBanner`);
        if (o.footerBanner !== undefined) banner(o.footerBanner, `shoppingListPdf.tabs.${tab}.footerBanner`);
        if (o.show !== undefined) showFlags(o.show, `shoppingListPdf.tabs.${tab}.show`);
        if (o.headerLines !== undefined) lines(o.headerLines, `shoppingListPdf.tabs.${tab}.headerLines`);
        if (o.footerLines !== undefined) lines(o.footerLines, `shoppingListPdf.tabs.${tab}.footerLines`);
        if (o.disclaimer !== undefined) disclaimer(o.disclaimer, `shoppingListPdf.tabs.${tab}.disclaimer`);
      });
    }
  }

  /** CART-1 rails: titles, order, on/off, sources and hand-picked products. */
  _validateCartRails(c) {
    const { CART_RAIL_SOURCES } = require('../../constants/checkoutContent');
    const { railWindow, toMinutes } = require('../cart/railHours');
    const text = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 60 && !/[<>]/.test(v);
    const rail = (r, where) => {
      if (!r || typeof r !== 'object') throw AppError.validation(`${where} must be an object`);
      if (!/^[a-z0-9_]{1,40}$/.test(String(r.key))) throw AppError.validation(`${where}.key must be lowercase letters, digits or _`);
      if (!text(r.title)) throw AppError.validation(`${where}.title must be 1-60 characters without < or >`);
      if (r.enabled !== undefined && typeof r.enabled !== 'boolean') throw AppError.validation(`${where}.enabled must be true or false`);
      if (r.source !== undefined && !CART_RAIL_SOURCES.includes(r.source)) throw AppError.validation(`${where}.source is not a known source`);
      if (r.fallbackSource !== undefined && r.fallbackSource !== null && !CART_RAIL_SOURCES.includes(r.fallbackSource)) throw AppError.validation(`${where}.fallbackSource is not a known source`);
      if (r.productIds !== undefined && (!Array.isArray(r.productIds) || r.productIds.length > 50 || r.productIds.some((id) => !/^[a-f0-9]{24}$/i.test(String(id))))) {
        throw AppError.validation(`${where}.productIds must be up to 50 product ids`);
      }
      if (r.maxPrice !== undefined && (typeof r.maxPrice !== 'number' || r.maxPrice < 0 || r.maxPrice > 100000)) throw AppError.validation(`${where}.maxPrice must be a number`);
      if ([r.showFrom, r.showTo].some((v) => v != null && v !== '' && toMinutes(v) == null)) throw AppError.validation(`${where}: show time must be HH:MM`);
      const hours = railWindow(r);
      if (Boolean(hours.from) !== Boolean(hours.to)) throw AppError.validation(`${r.title}: set both show times, or clear both to show all day`);
    };
    if (!c || typeof c !== 'object' || !Array.isArray(c.rails) || c.rails.length > 20) throw AppError.validation('cartRails.rails must be a list of at most 20 rails');
    if (c.itemsPerRail !== undefined && (!Number.isInteger(c.itemsPerRail) || c.itemsPerRail < 3 || c.itemsPerRail > 20)) throw AppError.validation('cartRails.itemsPerRail must be 3-20');
    c.rails.forEach((r, i) => {
      rail(r, `cartRails.rails[${i}]`);
      if (r.subTabs !== undefined) {
        if (!Array.isArray(r.subTabs) || r.subTabs.length > 10) throw AppError.validation(`cartRails.rails[${i}].subTabs must be at most 10 tabs`);
        r.subTabs.forEach((t, j) => rail(t, `cartRails.rails[${i}].subTabs[${j}]`));
      }
    });
  }

  /** CART-1/2/3 texts: cashback banner, offers, trust block, tip card, policy. */
  _validateCheckoutContent(c) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) throw AppError.validation('checkoutContent must be an object');
    const strings = [];
    const walk = (v, path) => {
      if (typeof v === 'string') strings.push([v, path]);
      else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
      else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, `${path}.${k}`));
    };
    walk(c, 'checkoutContent');
    strings.forEach(([s, path]) => {
      if (s.length > 300 || /[<>]/.test(s)) throw AppError.validation(`${path} must be up to 300 characters without < or >`);
    });
    if (c.policyPoints !== undefined && (!Array.isArray(c.policyPoints) || c.policyPoints.length > 10)) {
      throw AppError.validation('checkoutContent.policyPoints must be a list of at most 10 lines');
    }
    const rating = c.trust?.rating;
    if (rating !== undefined && rating !== null && (typeof rating !== 'number' || rating < 0 || rating > 5)) {
      throw AppError.validation('checkoutContent.trust.rating must be between 0 and 5');
    }
    const { showPhotos, photos } = c.trust || {};
    if (showPhotos !== undefined && typeof showPhotos !== 'boolean') throw AppError.validation('checkoutContent.trust.showPhotos must be true or false');
    if (photos !== undefined && (!Array.isArray(photos) || photos.length > 4 || !photos.every((p) => typeof p === 'string' && /^(https?:\/\/|\/uploads\/)/.test(p)))) {
      throw AppError.validation('checkoutContent.trust.photos must be a list of at most 4 uploaded pictures');
    }
  }

  /** FEE-3 surge settings: amounts, tabs, IST time windows and customer texts. */
  _validateSurgeConfig(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw AppError.validation('surgeConfig must be an object');
    const TABS = ['mithilakart', 'mithilak', 'quick_shop', 'groceries_fresh'];
    if (s.enabled !== undefined && typeof s.enabled !== 'boolean') throw AppError.validation('surgeConfig.enabled must be true or false');
    ['amount', 'threshold'].forEach((k) => {
      if (s[k] !== undefined && (typeof s[k] !== 'number' || !Number.isFinite(s[k]) || s[k] < 0 || s[k] > 100000)) {
        throw AppError.validation(`surgeConfig.${k} must be a number between 0 and 100000`);
      }
    });
    if (s.tabs !== undefined && (!Array.isArray(s.tabs) || s.tabs.some((t) => !TABS.includes(t)))) {
      throw AppError.validation(`surgeConfig.tabs must list tabs from: ${TABS.join(', ')}`);
    }
    if (s.windows !== undefined) {
      const hhmm = /^([01]?\d|2[0-3]):[0-5]\d$/;
      if (!Array.isArray(s.windows) || s.windows.length > 20) throw AppError.validation('surgeConfig.windows must be a list of at most 20 time windows');
      s.windows.forEach((w) => {
        const daysOk = w && (w.days === undefined || (Array.isArray(w.days) && w.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)));
        if (!daysOk || !hhmm.test(String(w.start)) || !hhmm.test(String(w.end))) {
          throw AppError.validation('Each surge window needs start and end as HH:MM and days as numbers 0 (Sun) to 6 (Sat)');
        }
      });
    }
    if (s.trigger !== undefined && !['always', 'demand'].includes(s.trigger)) {
      throw AppError.validation("surgeConfig.trigger must be 'always' or 'demand'");
    }
    [['demandOrders', 1, 100000], ['demandMinutes', 1, 240]].forEach(([k, min, max]) => {
      if (s[k] !== undefined && (!Number.isInteger(s[k]) || s[k] < min || s[k] > max)) {
        throw AppError.validation(`surgeConfig.${k} must be a whole number between ${min} and ${max}`);
      }
    });
    ['bannerTitle', 'bannerText', 'billLabel', 'billNote'].forEach((k) => {
      if (s[k] !== undefined && (typeof s[k] !== 'string' || s[k].length > 200 || /[<>]/.test(s[k]))) {
        throw AppError.validation(`surgeConfig.${k} must be up to 200 characters without < or >`);
      }
    });
  }

  /** Cashback rules: what it is worth, for whom, and how it is paid. */
  _validateCashback(c) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) throw AppError.validation('cashbackConfig must be an object');
    if (c.enabled !== undefined && typeof c.enabled !== 'boolean') throw AppError.validation('cashbackConfig.enabled must be true or false');
    if (c.mode !== undefined && !['instant', 'wallet'].includes(c.mode)) throw AppError.validation("cashbackConfig.mode must be 'instant' or 'wallet'");
    if (c.type !== undefined && !['percent', 'flat'].includes(c.type)) throw AppError.validation("cashbackConfig.type must be 'percent' or 'flat'");
    [['value', 0, 100000], ['maxAmount', 0, 100000], ['minOrder', 0, 1000000], ['perCustomer', 0, 1000]].forEach(([k, min, max]) => {
      if (c[k] !== undefined && (typeof c[k] !== 'number' || !Number.isFinite(c[k]) || c[k] < min || c[k] > max)) {
        throw AppError.validation(`cashbackConfig.${k} must be a number between ${min} and ${max}`);
      }
    });
    if (c.perCustomer !== undefined && !Number.isInteger(c.perCustomer)) throw AppError.validation('cashbackConfig.perCustomer must be a whole number');
    if (c.type === 'percent' && c.value > 100) throw AppError.validation('cashbackConfig.value cannot be more than 100%');
    if (c.enabled && !(c.value > 0)) throw AppError.validation('Enter what the cashback is worth before switching it on');
    const lists = { methods: ['upi', 'card', 'cod'], tabs: ['mithilakart', 'mithilak', 'quick_shop', 'groceries_fresh'] };
    Object.entries(lists).forEach(([k, allowed]) => {
      if (c[k] !== undefined && (!Array.isArray(c[k]) || c[k].some((x) => !allowed.includes(x)))) {
        throw AppError.validation(`cashbackConfig.${k} must list: ${allowed.join(', ')}`);
      }
    });
    if (c.enabled && Array.isArray(c.methods) && !c.methods.length) throw AppError.validation('Choose at least one payment method for the cashback');
    ['startsAt', 'endsAt'].forEach((k) => {
      if (c[k] && Number.isNaN(new Date(c[k]).getTime())) throw AppError.validation(`cashbackConfig.${k} must be a date`);
    });
    if (c.startsAt && c.endsAt && new Date(c.endsAt) <= new Date(c.startsAt)) throw AppError.validation('The cashback must end after it starts');
    [['title', 120], ['linkText', 40], ['terms', 1000], ['campaign', 40]].forEach(([k, max]) => {
      if (c[k] !== undefined && (typeof c[k] !== 'string' || c[k].length > max || /[<>]/.test(c[k]))) {
        throw AppError.validation(`cashbackConfig.${k} must be up to ${max} characters without < or >`);
      }
    });
    if (c.campaign !== undefined && !/^[\w-]{1,40}$/.test(c.campaign)) throw AppError.validation('cashbackConfig.campaign must use letters, numbers, - or _');
  }

  /** Opening hours of the quick-commerce tabs (IST). */
  _validateShopHours(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw AppError.validation('shopHours must be an object');
    ['enabled', 'forceClosed'].forEach((k) => {
      if (s[k] !== undefined && typeof s[k] !== 'boolean') throw AppError.validation(`shopHours.${k} must be true or false`);
    });
    ['open', 'close'].forEach((k) => {
      if (s[k] !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(s[k]))) throw AppError.validation(`shopHours.${k} must be a time as HH:MM`);
    });
    const TABS = ['mithilakart', 'mithilak', 'quick_shop', 'groceries_fresh'];
    if (s.tabs !== undefined && (!Array.isArray(s.tabs) || s.tabs.some((t) => !TABS.includes(t)))) {
      throw AppError.validation(`shopHours.tabs must list tabs from: ${TABS.join(', ')}`);
    }
    if (s.message !== undefined && (typeof s.message !== 'string' || s.message.length > 200 || /[<>]/.test(s.message))) {
      throw AppError.validation('shopHours.message must be up to 200 characters without < or >');
    }
  }

  async updateSettings(updates, adminId) {
    this._validateCheckoutSettings(updates || {});
    const results = [];
    // Saved complete and clean, so a section left out keeps a known value.
    if (updates.flashScreens !== undefined) updates = { ...updates, flashScreens: normalizeFlashScreens(updates.flashScreens) };
    // Stored as plain digits so the storefront can drop it straight into a wa.me link.
    if (updates.supportWhatsapp !== undefined) updates = { ...updates, supportWhatsapp: normalizeWhatsappNumber(updates.supportWhatsapp) };
    // Saved as full addresses ("facebook.com/x" becomes "https://facebook.com/x").
    if (updates.socialLinks !== undefined) updates = { ...updates, socialLinks: cleanSocialLinks(updates.socialLinks) };
    for (const [key, value] of Object.entries(updates)) {
      const existing = await this.platformSettingRepository.findByKey(key);
      if (existing) {
        results.push(await this.platformSettingRepository.updateById(existing._id, { value, updatedBy: adminId }));
      } else {
        results.push(await this.platformSettingRepository.create({ key, value, updatedBy: adminId }));
      }
    }
    if (this.platformConfigService) {
      await this.platformConfigService.invalidateCache();
    }
    return results;
  }

  async getFlashScreens() {
    const setting = await this.platformSettingRepository.findByKey('flashScreens');
    return normalizeFlashScreens(setting?.value);
  }

  async updateFlashScreens(flashScreens, adminId) {
    // A request without the screens at all must not count as a save.
    const problem = flashScreensError(flashScreens);
    if (problem) throw AppError.validation(problem);
    await this.updateSettings({ flashScreens }, adminId);
    return this.getFlashScreens();
  }

  async updateCommission(rate, adminId) {
    if (rate < 0 || rate > 1) throw AppError.validation('Commission rate must be between 0 and 1');

    let rule = await this.commissionRuleRepository.findDefault();
    if (rule) {
      const updated = await this.commissionRuleRepository.updateById(rule._id, { rate, updatedBy: adminId });
      if (this.platformConfigService) await this.platformConfigService.invalidateCache();
      return updated;
    }

    const created = await this.commissionRuleRepository.create({
      name: 'Default Platform Commission',
      rate,
      isDefault: true,
      isActive: true,
    });
    if (this.platformConfigService) await this.platformConfigService.invalidateCache();
    return created;
  }

  async getTabThemes() {
    const setting = await this.platformSettingRepository.findByKey('tabThemes');
    return setting?.value || null;
  }

  /** null restores the app's built-in colours. Shape is validated by the route. */
  async updateTabThemes(themes, adminId) {
    const existing = await this.platformSettingRepository.findByKey('tabThemes');
    const result = existing
      ? await this.platformSettingRepository.updateById(existing._id, { value: themes, updatedBy: adminId })
      : await this.platformSettingRepository.create({ key: 'tabThemes', value: themes, updatedBy: adminId });
    if (this.platformConfigService) await this.platformConfigService.invalidateCache();
    return result?.value ?? null;
  }

  async getHeaderTabs() {
    const setting = await this.platformSettingRepository.findByKey('headerTabsConfig');
    return setting?.value || null;
  }

  async updateHeaderTabs(tabs, adminId) {
    if (!Array.isArray(tabs)) {
      throw AppError.validation('Header tabs must be an array');
    }
    const existing = await this.platformSettingRepository.findByKey('headerTabsConfig');
    let result;
    if (existing) {
      result = await this.platformSettingRepository.updateById(existing._id, { value: tabs, updatedBy: adminId });
    } else {
      result = await this.platformSettingRepository.create({ key: 'headerTabsConfig', value: tabs, updatedBy: adminId });
    }
    if (this.platformConfigService) {
      await this.platformConfigService.invalidateCache();
    }
    return result;
  }

  async getHelpCenter() {
    const setting = await this.platformSettingRepository.findByKey(HELP_CENTER_SETTING_KEY);
    return resolveHelpCenter(setting?.value);
  }

  /** `content === null` resets the page to the built-in defaults. */
  async updateHelpCenter(content, adminId) {
    const value = content === null ? null : validateHelpCenter(content);
    const existing = await this.platformSettingRepository.findByKey(HELP_CENTER_SETTING_KEY);
    if (existing) {
      await this.platformSettingRepository.updateById(existing._id, { value, updatedBy: adminId });
    } else {
      await this.platformSettingRepository.create({ key: HELP_CENTER_SETTING_KEY, value, updatedBy: adminId });
    }
    if (this.platformConfigService) await this.platformConfigService.invalidateCache();
    return resolveHelpCenter(value);
  }

  async getYouPopup() {
    const setting = await this.platformSettingRepository.findByKey(YOU_POPUP_SETTING_KEY);
    return this._youPopupForAdmin(setting?.value);
  }

  /** The menu plus the pages that can still be added to it (never their routes' editing). */
  _youPopupForAdmin(stored) {
    return {
      key: 'customer_you_popup',
      items: mergeYouPopupItems(stored),
      addable: YOU_POPUP_EXTRA_ITEMS.map(({ id, label }) => ({ id, label })),
      fixed: YOU_POPUP_ITEMS.map((i) => i.id),
      max: YOU_POPUP_MAX_ITEMS,
    };
  }

  /**
   * Strictly validates the payload: every fixed ID exactly once, added IDs from the
   * registry up to the maximum, no unknown IDs, trimmed bounded labels, boolean enabled and unique integer orders.
   * Routes are never accepted from the client.
   */
  async updateYouPopup(items, adminId) {
    if (!Array.isArray(items)) throw AppError.validation('items must be an array');
    const allowed = new Set([...YOU_POPUP_ITEMS, ...YOU_POPUP_EXTRA_ITEMS].map((i) => i.id));
    if (items.length > YOU_POPUP_MAX_ITEMS) {
      throw AppError.validation(`The menu can hold at most ${YOU_POPUP_MAX_ITEMS} buttons`);
    }
    const seen = new Set();
    const orders = new Set();
    const clean = items.map((raw) => {
      if (!raw || typeof raw !== 'object') throw AppError.validation('Invalid item');
      const { id } = raw;
      if (typeof id !== 'string' || !allowed.has(id)) {
        throw AppError.validation(`Unknown menu item id: ${String(id).slice(0, 40)}`);
      }
      if (seen.has(id)) throw AppError.validation(`Duplicate menu item: ${id}`);
      seen.add(id);
      if (typeof raw.enabled !== 'boolean') throw AppError.validation(`enabled must be boolean for ${id}`);
      const label = typeof raw.label === 'string' ? raw.label.trim().replace(/\s+/g, ' ') : '';
      if (!label || label.length > YOU_POPUP_LABEL_MAX) {
        throw AppError.validation(`label for ${id} must be 1-${YOU_POPUP_LABEL_MAX} characters`);
      }
      if (/[<>]/.test(label)) throw AppError.validation(`label for ${id} contains invalid characters`);
      const { order } = raw;
      if (!Number.isInteger(order) || order < 1 || order > 100) {
        throw AppError.validation(`order for ${id} must be an integer 1-100`);
      }
      if (orders.has(order)) throw AppError.validation('Display order values must be unique');
      orders.add(order);
      return { id, label, enabled: raw.enabled, order };
    });
    const missing = YOU_POPUP_ITEMS.find((i) => !seen.has(i.id));
    if (missing) throw AppError.validation(`Menu item missing: ${missing.id}`);

    const existing = await this.platformSettingRepository.findByKey(YOU_POPUP_SETTING_KEY);
    if (existing) {
      await this.platformSettingRepository.updateById(existing._id, { value: clean, updatedBy: adminId });
    } else {
      await this.platformSettingRepository.create({ key: YOU_POPUP_SETTING_KEY, value: clean, updatedBy: adminId });
    }
    if (this.platformConfigService) await this.platformConfigService.invalidateCache();
    return this._youPopupForAdmin(clean);
  }
}

module.exports = { AdminPlatformSettingsService };
