import React, { useEffect, useState } from 'react';
import { 
  ShoppingBag, 
  Heart, 
  Zap, 
  HelpCircle, 
  Mail, 
  ChevronRight, 
  Store, 
  Bell,
  User,
  FileText,
  Copy,
  Check,
  Bookmark
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import useAccountStore from '../../../store/useAccountStore';
import { getUser, isAuthenticated, clearTokens, setUser } from '../../../shared/api/tokenStorage';
import { getProfile } from '../services/userApi';
import { logoutCustomer } from '../services/authApi';
import { useTranslation } from 'react-i18next';
import { getImageUrl } from '../../../shared/utils/imageUtils';
import LoginRequiredCard from '../../../shared/components/LoginRequiredCard';
import toast from 'react-hot-toast';
import { useFlowHome } from '../utils/flowHome';
import PageBanners from '../components/vendor/landing/PageBanners';

const mapStoredUser = (stored) => ({
  customerId: stored?.customerId || '',
  name: stored?.name || '',
  email: stored?.email || '',
  phone: stored?.phone || '',
  countryCode: stored?.countryCode || '+91',
  gender: stored?.gender || '',
  dob: stored?.dob || stored?.dateOfBirth || '',
  avatar: stored?.avatar || stored?.avatarUrl || stored?.profileImage || null,
});

const formatContact = (profile) => {
  if (profile.email) return profile.email;
  if (profile.phone) {
    const code = profile.countryCode || '+91';
    return `${code} ${profile.phone}`;
  }
  return '';
};

const VendorProfile = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const flowHome = useFlowHome(); // the tab's own home, not always Mithilakart's
  const { userProfile, updateProfile } = useAccountStore();
  const [authed, setAuthed] = useState(() => isAuthenticated('customer'));
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [idCopied, setIdCopied] = useState(false);

  useEffect(() => {
    const syncAuth = () => setAuthed(isAuthenticated('customer'));
    window.addEventListener('customer-auth-changed', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('customer-auth-changed', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  useEffect(() => {
    const stored = getUser('customer');
    if (stored) {
      updateProfile(mapStoredUser(stored));
    }

    if (!authed) return undefined;

    let cancelled = false;
    (async () => {
      setLoadingProfile(true);
      try {
        const profile = await getProfile();
        if (cancelled) return;
        const mapped = mapStoredUser(profile);
        updateProfile(mapped);
        const currentStored = getUser('customer') || {};
        const resolvedAvatar = profile?.avatarUrl || currentStored?.avatar || mapped.avatar;
        setUser('customer', { 
          ...currentStored, 
          ...profile,
          avatar: resolvedAvatar,
          avatarUrl: resolvedAvatar,
        });
      } catch {
        // keep stored profile if API fails
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    })();

    return () => { cancelled = true; };
  }, [authed, updateProfile]);

  const handleLogout = async () => {
    await logoutCustomer();
    clearTokens('customer');
    updateProfile({ customerId: '', name: '', email: '', phone: '', gender: '', dob: '', avatar: null });
    localStorage.removeItem('userWishlist');
    navigate(flowHome, { replace: true });
  };

  const handleLogin = () => {
    const isQuickShop = localStorage.getItem('isQuickShopFlow') === 'true';
    const isMithilak = localStorage.getItem('isMithilakFlow') === 'true';
    const isFreshGrocery = localStorage.getItem('isFreshGroceryFlow') === 'true';
    const flow = isQuickShop ? 'quickshop' : (isMithilak ? 'mithilak' : (isFreshGrocery ? 'freshgrocery' : 'mithilakart'));
    navigate('/login', { state: { from: '/profile', flow } });
  };

  const profileOptions = [
    { label: t('profile.myOrders'), icon: <ShoppingBag size={18} />, path: '/profile/orders' },
    { label: t('profile.wishlist'), icon: <Heart size={18} />, path: '/profile/wishlist' },
    { label: t('profile.savedForLater', 'Saved for Later'), icon: <Bookmark size={18} />, path: '/profile/saved-for-later' },
    { label: t('profile.coupons'), icon: <Zap size={18} />, path: '/profile/coupons' },
    { label: t('profile.editProfile'), icon: <Mail size={18} />, path: '/profile/edit' },
    { label: t('profile.myAddresses'), icon: <Store size={18} />, path: '/profile/addresses' },
    { label: t('profile.myNotifications', 'My Notifications'), icon: <Bell size={18} />, path: '/notifications' },
    { label: t('profile.notificationSettings'), icon: <Bell size={18} />, path: '/profile/notifications' },
    { label: t('profile.helpCenter'), icon: <HelpCircle size={18} />, path: '/profile/help-center' }
  ];

  const isQuickShopFlow = localStorage.getItem('isQuickShopFlow') === 'true';
  const isMithilakFlow = localStorage.getItem('isMithilakFlow') === 'true';
  const isFreshGroceryFlow = localStorage.getItem('isFreshGroceryFlow') === 'true';

  const copyCustomerId = async () => {
    try {
      await navigator.clipboard.writeText(userProfile.customerId);
      setIdCopied(true);
      setTimeout(() => setIdCopied(false), 1800);
    } catch {
      toast.error('Could not copy');
    }
  };

  // No guest account page: a logged-out visitor sees only a login prompt.
  if (!authed) {
    return (
      <div className="min-h-screen pb-28 md:pb-16 font-sans text-slate-800 bg-bg-cream">
        <div className="sticky top-0 z-40 border-b px-4 py-4 flex items-center gap-3 bg-[#FCF7EE]/90 border-[#F3E3CD]/60 backdrop-blur-md">
          <button type="button" onClick={() => navigate(flowHome)} className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center" aria-label={t('auto.goBack')}>
            <ChevronRight size={22} className="text-slate-800 rotate-180" />
          </button>
          <span className="text-[17px] font-black tracking-tight text-slate-800">{t('profile.title')}</span>
        </div>
        <LoginRequiredCard
          icon={User}
          title="Login to your account"
          subtitle="Log in to see your orders, wishlist, addresses and offers."
          onLogin={handleLogin}
        />
      </div>
    );
  }

  return (
    <div className={`min-h-screen pb-28 md:pb-16 font-sans text-slate-800 relative transition-colors duration-300 ${
      isFreshGroceryFlow ? 'bg-gradient-to-b from-[color:var(--fg-light,#FFF0A0)]/25 via-[#FFFDF3] to-[#FFF]' : isMithilakFlow ? 'bg-[color:var(--ml-light,#F5F9FA)]' : 'bg-bg-cream'
    }`}>


      {/* Header Sticky */}
      <div className={`sticky top-0 z-45 border-b px-4 py-4 flex items-center gap-3 relative z-10 ${
        isFreshGroceryFlow 
          ? 'bg-[color:var(--fg-primary,#D9A21B)] border-transparent text-white' 
          : isMithilakFlow 
            ? 'bg-[color:var(--ml-primary,#207C8A)] border-transparent text-white' 
            : isQuickShopFlow 
              ? 'bg-[color:var(--qs-primary,#F26522)] border-transparent text-white' 
              : 'bg-[#FCF7EE]/90 border-[#F3E3CD]/60 backdrop-blur-md'
      }`}>
        <motion.button
          onClick={() => navigate(flowHome, { replace: false })}
          whileTap={{ scale: 0.88 }}
          className="p-1 rounded-full hover:bg-white/10 transition-colors"
          aria-label={t('auto.goBack')}
        >
          <ChevronRight size={22} className={`${(isMithilakFlow || isFreshGroceryFlow || isQuickShopFlow) ? 'text-white' : 'text-slate-800'} rotate-180`} />
        </motion.button>
        <span className={`text-[17px] font-black tracking-tight ${(isMithilakFlow || isFreshGroceryFlow || isQuickShopFlow) ? 'text-white' : 'text-slate-800'}`}>{t('profile.title')}</span>
      </div>

      <PageBanners page="profile" className="px-4 pt-4" />
      {/* User Card */}
      <div className="px-4 pt-5 relative z-10">
        <div className={`bg-gradient-to-br rounded-3xl p-6 text-white relative overflow-hidden ${
          isMithilakFlow 
            ? 'from-[color:var(--ml-primary,#207C8A)] to-[color:var(--ml-dark,#1a6874)] shadow-[0_8px_30px_rgba(32,124,138,0.15)] border border-[color:var(--ml-primary,#207C8A)]/25'
            : isFreshGroceryFlow
              ? 'from-[color:var(--fg-primary,#D9A21B)] to-[#916909] shadow-[0_8px_30px_rgba(217,162,27,0.15)] border border-[color:var(--fg-primary,#D9A21B)]/25'
              : isQuickShopFlow
                ? 'from-[color:var(--qs-primary,#F26522)] to-[#B83D07] shadow-[0_8px_30px_rgba(242,101,34,0.15)] border border-[color:var(--qs-primary,#F26522)]/25'
                : 'from-[color:var(--mk-primary,#6FAE4A)] to-[color:var(--mk-dark,#5b953d)] shadow-[0_8px_30px_rgba(62,90,68,0.15)] border border-[color:var(--mk-primary,#6FAE4A)]/30'
        }`}>
          <div className="absolute right-[-20px] bottom-[-20px] w-36 h-36 rounded-full bg-white/5 blur-2xl pointer-events-none" />
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 overflow-hidden shrink-0">
              {userProfile.avatar ? (
                <img 
                  src={getImageUrl(userProfile.avatar)} 
                  alt={userProfile.name || 'User'} 
                  className="w-full h-full object-cover"
                  onLoad={(e) => {
                    e.currentTarget.style.display = 'block';
                  }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    if (e.currentTarget.nextElementSibling) {
                      e.currentTarget.nextElementSibling.style.display = 'flex';
                    }
                  }} loading="lazy" decoding="async" />
              ) : null}
              <div className={`${userProfile.avatar ? 'hidden' : 'flex'} items-center justify-center w-full h-full`}>
                <User size={28} className="text-white" />
              </div>
            </div>
            <div>
              <h1 className="text-[18px] font-black tracking-tight">
                {authed ? (userProfile.name || (loadingProfile ? t('auto.loading2') : t('auto.user'))) : t('auto.welcomeToMithilakart', { defaultValue: 'Welcome to Mithilakart' })}
              </h1>
              <p className="text-[11px] font-medium opacity-90 mt-1 leading-normal">
                {formatContact(userProfile) || 'Add email in Edit Profile'}
              </p>
              {userProfile.customerId && (
                <button type="button" onClick={copyCustomerId} className="mt-1.5 inline-flex items-center gap-1.5 min-h-[28px] px-2.5 rounded-full bg-white/15 text-[11px] font-bold tracking-wider" aria-label="Copy customer ID">
                  ID: {userProfile.customerId} {idCopied ? <Check size={12} /> : <Copy size={12} />}
                </button>
              )}
            </div>
          </div>
          
          <div className="mt-6 pt-5 border-t border-white/15 flex items-center justify-between">
            <div>
              <p className="text-[9px] font-black opacity-80 uppercase tracking-widest leading-none">{t('auto.status')}</p>
              <p className="text-[13px] font-black text-yellow-400 mt-1 flex items-center gap-1.5">
                {authed ? t('x.verifiedMember') : t('auto.notLoggedIn', { defaultValue: 'Not logged in' })}
              </p>
            </div>
            {authed && (
              <button className="bg-white/15 hover:bg-white/20 active:scale-95 transition-all text-white border border-white/10 px-4.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider">
                {t('profile.loyaltyPoints') || t('auto.points')}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Vertical Stack List (Horizontal rows stacked vertically) */}
      <div className="px-4 pt-6 relative z-10">
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] overflow-hidden">
          <div className="divide-y divide-slate-100">
            {profileOptions.map((opt, idx) => (
              <div
                key={idx}
                onClick={() => {
                  navigate(opt.path);
                }}
                className="px-5 py-4.5 flex items-center justify-between hover:bg-slate-50/50 cursor-pointer active:bg-slate-50 transition-colors group"
              >
                <div className="flex items-center gap-4">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                    isMithilakFlow 
                      ? 'bg-[color:var(--ml-light,#e0f2f1)]/40 text-[color:var(--ml-primary,#207C8A)] group-hover:bg-[color:var(--ml-primary,#207C8A)] group-hover:text-white' 
                      : isFreshGroceryFlow
                        ? 'bg-[color:var(--fg-light,#FFF8EE)] text-[color:var(--fg-primary,#D9A21B)] group-hover:bg-[color:var(--fg-primary,#D9A21B)] group-hover:text-white'
                        : isQuickShopFlow
                          ? 'bg-[color:var(--qs-light,#FFF5EE)] text-[color:var(--qs-primary,#F26522)] group-hover:bg-[color:var(--qs-primary,#F26522)] group-hover:text-white'
                          : 'bg-[#EAF5EE] text-[color:var(--mk-primary,#6FAE4A)] group-hover:bg-[color:var(--mk-primary,#6FAE4A)] group-hover:text-white'
                  }`}>
                    {opt.icon}
                  </div>
                  <span className={`text-[13.5px] font-black transition-colors text-slate-800 ${
                    isMithilakFlow 
                      ? 'group-hover:text-[color:var(--ml-primary,#207C8A)]' 
                      : isFreshGroceryFlow
                        ? 'group-hover:text-[color:var(--fg-primary,#D9A21B)]'
                        : isQuickShopFlow
                          ? 'group-hover:text-[color:var(--qs-primary,#F26522)]'
                          : 'group-hover:text-[color:var(--mk-primary,#6FAE4A)]'
                  }`}>
                    {opt.label}
                  </span>
                </div>
                <ChevronRight size={16} className="text-slate-355 transition-transform group-hover:translate-x-1" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Policies & Information */}
      <div className="px-4 pt-6 relative z-10">
        <h2 className="text-[16px] font-bold text-slate-900 mb-3 px-1">{t('auto.policiesInformation')}</h2>
        <div className="space-y-2">
          {[
            { title: t('auto.privacyPolicy'), path: '/privacy' },
            { title: t('auto2.termsOfService'), path: '/terms' },
            { title: t('auto.cancellationsReturns'), path: '/cancellation-returns' },
            { title: t('auto.shippingPolicy'), path: '/shipping' }
          ].map((item, idx) => (
            <motion.div
              key={idx}
              whileTap={{ scale: 0.98 }}
              onClick={() => item.path !== '#' && navigate(item.path)}
              className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-2xl active:bg-gray-50 transition-all cursor-pointer shadow-sm hover:border-gray-300"
            >
              <div className="flex items-center gap-3">
                <FileText size={18} className="text-gray-400" />
                <span className="text-[13px] font-bold text-slate-900">{item.title}</span>
              </div>
              <ChevronRight size={18} className="text-gray-300" />
            </motion.div>
          ))}
        </div>
      </div>

      {/* Log Out / Login Action Button */}
      <div className="px-6 py-6 flex justify-center bg-white border-t border-slate-100 mb-6">
        {authed ? (
          <button
            onClick={handleLogout}
            className={`font-black text-[15px] flex items-center gap-1.5 active:scale-95 transition-transform ${
              isMithilakFlow ? 'text-[color:var(--ml-primary,#207C8A)] hover:text-[color:var(--ml-dark,#1a6874)]' : isFreshGroceryFlow ? 'text-[color:var(--fg-primary,#D9A21B)] hover:text-[color:var(--fg-dark,#c49218)]' : isQuickShopFlow ? 'text-[color:var(--qs-primary,#F26522)] hover:text-[color:var(--qs-dark,#d45014)]' : 'text-[color:var(--mk-primary,#6FAE4A)] hover:text-[color:var(--mk-dark,#5b953d)]'
            }`}
          >
            {t('auto.logOut')}
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </button>
        ) : (
          <button
            onClick={handleLogin}
            className={`font-black text-[15px] flex items-center gap-1.5 active:scale-95 transition-transform ${
              isMithilakFlow ? 'text-[color:var(--ml-primary,#207C8A)] hover:text-[color:var(--ml-dark,#1a6874)]' : isFreshGroceryFlow ? 'text-[color:var(--fg-primary,#D9A21B)] hover:text-[color:var(--fg-dark,#c49218)]' : isQuickShopFlow ? 'text-[color:var(--qs-primary,#F26522)] hover:text-[color:var(--qs-dark,#d45014)]' : 'text-[color:var(--mk-primary,#6FAE4A)] hover:text-[color:var(--mk-dark,#5b953d)]'
            }`}
          >
            {t('auto.login')}
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
              <polyline points="10 17 15 12 10 7"/>
              <line x1="15" y1="12" x2="3" y2="12"/>
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default VendorProfile;
