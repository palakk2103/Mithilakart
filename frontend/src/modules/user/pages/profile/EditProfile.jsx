import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Camera, User, Mail, Phone, MapPin, Calendar, Users, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getProfile, updateProfile as updateProfileApi } from '../../services/userApi';
import { getUser, setUser } from '../../../../shared/api/tokenStorage';
import { uploadAvatar } from '../../../../shared/services/uploadService';
import { getImageUrl } from '../../../../shared/utils/imageUtils';
import useAccountStore from '../../../../store/useAccountStore';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import i18n from '../../../../i18n';
import PageBanners from '../../components/vendor/landing/PageBanners';

const mapProfileToForm = (profile) => ({
  name: profile?.name || '',
  email: profile?.email || '',
  phone: profile?.phone || '',
  gender: profile?.gender
    ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1).toLowerCase()
    : 'Male',
  dob: profile?.dob ? String(profile.dob).split('T')[0] : '',
  avatar: profile?.avatar || profile?.avatarUrl || profile?.profileImage || null,
});

const EditProfile = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const updateAccountProfile = useAccountStore((state) => state.updateProfile);
  const [selectedFile, setSelectedFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState(() => {
    const stored = getUser('customer');
    return stored ? mapProfileToForm(stored) : {
      name: '',
      email: '',
      phone: '',
      gender: 'Male',
      dob: '',
      avatar: null,
    };
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profile = await getProfile();
        if (cancelled) return;
        const mapped = mapProfileToForm(profile);
        setFormData(mapped);
      } catch (err) {
        if (!cancelled) {
          const stored = getUser('customer');
          if (stored) setFormData(mapProfileToForm(stored));
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const validate = () => {
    let newErrors = {};
    if (!formData.name?.trim()) newErrors.name = i18n.t('auto.nameRequired');

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (formData.email?.trim() && !emailRegex.test(formData.email.trim())) {
      newErrors.email = i18n.t('auto.invalidEmailFormat');
    }

    if (formData.phone?.trim() && formData.phone.trim().length < 10) {
      newErrors.phone = i18n.t('auto.invalidPhoneNumber');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      toast.error(t('auto.pleaseFixTheErrors'));
      return;
    }

    setSaving(true);
    try {
      let finalAvatarUrl = formData.avatar;

      if (selectedFile) {
        try {
          const uploadedUrl = await uploadAvatar(selectedFile);
          if (uploadedUrl) {
            finalAvatarUrl = uploadedUrl;
          }
        } catch (uploadErr) {
          console.warn('Avatar upload to storage failed, falling back to data URL', uploadErr);
        }
      }

      let updated = null;
      try {
        updated = await updateProfileApi({
          name: formData.name.trim(),
          ...(formData.email?.trim() ? { email: formData.email.trim() } : {}),
          gender: formData.gender ? formData.gender.toLowerCase() : 'male',
          dob: formData.dob || null,
          avatarUrl: finalAvatarUrl || null,
        });
      } catch (apiErr) {
        console.warn('Backend profile update failed, persisting locally', apiErr);
      }

      const resolvedAvatar = updated?.avatarUrl || finalAvatarUrl || formData.avatar;
      const stored = getUser('customer') || {};
      const newUserData = {
        ...stored,
        ...(updated || {}),
        name: updated?.name || formData.name.trim(),
        email: updated?.email !== undefined ? updated.email : (formData.email?.trim() || stored.email || ''),
        phone: formData.phone || stored.phone || '',
        avatar: resolvedAvatar,
        avatarUrl: resolvedAvatar,
      };

      setUser('customer', newUserData);

      if (typeof updateAccountProfile === 'function') {
        updateAccountProfile({
          name: newUserData.name,
          email: newUserData.email,
          gender: updated?.gender || (formData.gender ? formData.gender.toLowerCase() : 'male'),
          dob: updated?.dob || formData.dob || null,
          avatar: resolvedAvatar,
          avatarUrl: resolvedAvatar,
        });
      }

      window.dispatchEvent(new Event('customer-auth-changed'));

      toast.success(t('auto.profileUpdatedSuccessfully'));
      setTimeout(() => navigate(-1), 1200);
    } catch (err) {
      toast.error(err?.message || t('auto.failedToUpdateProfile'));
    } finally {
      setSaving(false);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error(t('auto.imageSizeShouldBeLess'));
        return;
      }

      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, avatar: reader.result }));
        toast.success(t('auto.photoSelected'));
      };
      reader.readAsDataURL(file);
    }
  };

  const isQuickShopFlow = localStorage.getItem('isQuickShopFlow') === 'true';
  const isMithilakFlow = localStorage.getItem('isMithilakFlow') === 'true';
  const isFreshGroceryFlow = localStorage.getItem('isFreshGroceryFlow') === 'true';

  const pageBg = isMithilakFlow ? 'bg-gradient-to-b from-[color:var(--ml-light,#e0f2f1)]/60 via-[color:var(--ml-light,#f2faf9)] to-[#ffffff]' : isFreshGroceryFlow ? 'bg-gradient-to-b from-[color:var(--fg-light,#FFF0A0)]/25 via-[#FFFDF3] to-[#FFF]' : (isQuickShopFlow ? 'bg-[color:var(--qs-light,#fff5f7)]' : 'bg-bg-cream');
  const headerBg = isMithilakFlow ? 'bg-gradient-to-r from-[color:var(--ml-primary,#207C8A)] to-[color:var(--ml-dark,#144f58)]' : isFreshGroceryFlow ? 'bg-[color:var(--fg-light,#FFF0A0)]' : (isQuickShopFlow ? 'bg-gradient-to-r from-[color:var(--qs-primary,#F26522)] to-[color:var(--qs-accent,#FF8C00)]' : 'bg-[#FCF7EE] border-b border-[#F3E3CD]/60');
  const headerTextColor = (isMithilakFlow || isQuickShopFlow) ? 'text-white' : (isFreshGroceryFlow ? 'text-black' : 'text-[#3C2415]');

  const primaryBg = isMithilakFlow 
    ? 'bg-[color:var(--ml-primary,#207C8A)] hover:bg-[color:var(--ml-dark,#1a6874)]' 
    : isFreshGroceryFlow 
      ? 'bg-[color:var(--fg-primary,#D9A21B)] hover:bg-[#c08f16]' 
      : isQuickShopFlow 
        ? 'bg-[color:var(--qs-primary,#F26522)] hover:bg-[#d64f19]' 
        : 'bg-[color:var(--mk-primary,#6FAE4A)] hover:bg-[color:var(--mk-dark,#5b953d)]';

  const primaryText = isMithilakFlow 
    ? 'text-[color:var(--ml-primary,#207C8A)]' 
    : isFreshGroceryFlow 
      ? 'text-[color:var(--fg-primary,#D9A21B)]' 
      : isQuickShopFlow 
        ? 'text-[color:var(--qs-primary,#F26522)]' 
        : 'text-[color:var(--mk-primary,#6FAE4A)]';

  const primaryFocusBorder = isMithilakFlow 
    ? 'focus:border-[color:var(--ml-primary,#207C8A)]/50' 
    : isFreshGroceryFlow 
      ? 'focus:border-[color:var(--fg-primary,#D9A21B)]/50' 
      : isQuickShopFlow 
        ? 'focus:border-[color:var(--qs-primary,#F26522)]/50' 
        : 'focus:border-[color:var(--mk-primary,#6FAE4A)]/50';

  const avatarBg = isMithilakFlow 
    ? 'bg-[color:var(--ml-primary,#207C8A)]/10 text-[color:var(--ml-primary,#207C8A)]' 
    : isFreshGroceryFlow 
      ? 'bg-[color:var(--fg-primary,#D9A21B)]/10 text-[color:var(--fg-primary,#D9A21B)]' 
      : isQuickShopFlow 
        ? 'bg-[color:var(--qs-primary,#F26522)]/10 text-[color:var(--qs-primary,#F26522)]' 
        : 'bg-emerald-50 text-[color:var(--mk-primary,#6FAE4A)]';

  const primaryShadow = isMithilakFlow
    ? 'shadow-teal-100'
    : isFreshGroceryFlow
      ? 'shadow-yellow-100'
      : isQuickShopFlow
        ? 'shadow-orange-100'
        : 'shadow-emerald-100';

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className={`${pageBg} min-h-screen text-slate-800 font-sans relative transition-colors duration-300`}
    >
      {/* Global Repeating Mithila Art Page Background Texture */}
      {!(isMithilakFlow || isQuickShopFlow || isFreshGroceryFlow) && (
        <div 
          className="fixed inset-0 pointer-events-none z-0 bg-repeat opacity-[0.018] select-none"
          style={{
            backgroundImage: "url('/Screenshot 2026-07-17 130906.png')",
            backgroundSize: '360px',
          }}
        />
      )}

      {/* Hidden File Input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleImageChange} 
        accept="image/*" 
        className="hidden" 
      />

      {/* Header */}
      <div className={`sticky top-0 z-50 p-4 flex items-center justify-between relative z-10 transition-colors duration-300 ${headerBg}`}>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className={`p-1 rounded-full hover:bg-slate-50 transition-colors ${headerTextColor}`} aria-label={t('auto.goBack')}>
            <ArrowLeft size={22} />
          </button>
          <h1 className={`text-[17px] font-black uppercase tracking-widest ${headerTextColor}`}>{t('auto.editProfile')}</h1>
        </div>
        <button 
          onClick={handleSave} 
          disabled={saving}
          className={`${primaryBg} text-white font-black text-xs uppercase tracking-widest px-5 py-2 rounded-xl shadow-sm active:scale-95 transition-all ${saving ? 'opacity-70 cursor-not-allowed' : ''}`}
        >
          {saving ? t('auto.saving') : t('auto.save')}
        </button>
      </div>

      <div className="container mx-auto px-4 py-4 md:py-8 w-full space-y-4 md:space-y-8 relative z-10">
        <PageBanners page="edit_profile" className="" />
        {/* Profile Picture */}
        <div className="flex flex-col items-center">
          <div className="relative group">
            <div 
              onClick={() => fileInputRef.current?.click()}
              className={`w-20 h-20 md:w-32 md:h-32 ${avatarBg} rounded-full flex items-center justify-center font-black text-3xl md:text-5xl shadow-md border-2 md:border-4 border-white overflow-hidden cursor-pointer active:scale-95 transition-transform`}
            >
              {formData.avatar ? (
                <img 
                  src={getImageUrl(formData.avatar)} 
                  alt="Profile" 
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  onLoad={(e) => {
                    e.currentTarget.style.display = 'block';
                  }} loading="lazy" decoding="async" />
              ) : (
                formData.name ? formData.name.charAt(0).toUpperCase() : 'H'
              )}
            </div>
            <button 
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`absolute bottom-0 right-0 ${primaryBg} border-2 border-white p-1.5 md:p-2.5 rounded-full text-white shadow-md transition-all active:scale-90`}
            >
              <Camera size={14} className="md:w-[18px] md:h-[18px]" />
            </button>
          </div>
          <button 
            onClick={() => fileInputRef.current.click()}
            className={`mt-2 md:mt-4 text-[9px] md:text-[10px] font-black ${primaryText} uppercase tracking-[2px] md:tracking-[3px] hover:opacity-70 transition-opacity`}
          >
            {t('auto.changePhoto')}
          </button>
        </div>

        {/* Form Fields */}
        <div className="space-y-3.5 md:space-y-6">
          {/* Full Name */}
          <div className="space-y-1 md:space-y-2">
            <label className={`text-[9px] md:text-[10px] font-black ${primaryText} uppercase tracking-[2px] md:tracking-[3px] ml-1`}>{t('auto.fullName')}</label>
            <div className={`relative ${errors.name ? 'animate-shake' : ''}`}>
              <User size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 md:w-[18px] md:h-[18px] ${errors.name ? 'text-red-500' : 'text-slate-400'}`} />
              <input 
                type="text" 
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className={`w-full bg-white border ${errors.name ? 'border-red-500' : 'border-slate-200'} rounded-xl md:rounded-2xl py-2.5 md:py-4 pl-10 md:pl-12 pr-4 text-xs md:text-sm font-semibold text-slate-800 focus:outline-none ${primaryFocusBorder} transition-all shadow-xs md:shadow-sm`}
              />
            </div>
            {errors.name && <p className="text-[9px] text-red-500 font-black uppercase tracking-wider ml-1">{errors.name}</p>}
          </div>

          {/* Email */}
          <div className="space-y-1 md:space-y-2">
            <label className={`text-[9px] md:text-[10px] font-black ${primaryText} uppercase tracking-[2px] md:tracking-[3px] ml-1`}>{t('auto.emailAddress')}</label>
            <div className={`relative ${errors.email ? 'animate-shake' : ''}`}>
              <Mail size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 md:w-[18px] md:h-[18px] ${errors.email ? 'text-red-500' : 'text-slate-400'}`} />
              <input 
                type="email" 
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
                className={`w-full bg-white border ${errors.email ? 'border-red-500' : 'border-slate-200'} rounded-xl md:rounded-2xl py-2.5 md:py-4 pl-10 md:pl-12 pr-4 text-xs md:text-sm font-semibold text-slate-800 focus:outline-none ${primaryFocusBorder} transition-all shadow-xs md:shadow-sm`}
              />
            </div>
            {errors.email && <p className="text-[9px] text-red-500 font-black uppercase tracking-wider ml-1">{errors.email}</p>}
          </div>

          {/* Phone */}
          <div className="space-y-1 md:space-y-2">
            <label className={`text-[9px] md:text-[10px] font-black ${primaryText} uppercase tracking-[2px] md:tracking-[3px] ml-1`}>{t('auto.phoneNumber')}</label>
            <div className={`relative ${errors.phone ? 'animate-shake' : ''}`}>
              <Phone size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 md:w-[18px] md:h-[18px] ${errors.phone ? 'text-red-500' : 'text-slate-400'}`} />
              <input 
                type="tel" 
                value={formData.phone}
                onChange={(e) => setFormData({...formData, phone: e.target.value})}
                className={`w-full bg-white border ${errors.phone ? 'border-red-500' : 'border-slate-200'} rounded-xl md:rounded-2xl py-2.5 md:py-4 pl-10 md:pl-12 pr-4 text-xs md:text-sm font-semibold text-slate-800 focus:outline-none ${primaryFocusBorder} transition-all shadow-xs md:shadow-sm`}
              />
            </div>
            {errors.phone && <p className="text-[9px] text-red-500 font-black uppercase tracking-wider ml-1">{errors.phone}</p>}
          </div>

          {/* Gender & DOB Row */}
          <div className="grid grid-cols-2 gap-3 md:gap-4">
            <div className="space-y-1 md:space-y-2">
              <label className={`text-[9px] md:text-[10px] font-black ${primaryText} uppercase tracking-[2px] md:tracking-[3px] ml-1`}>{t('auto.gender')}</label>
              <div className="relative">
                <Users size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 md:w-[18px] md:h-[18px]" />
                <select 
                  value={formData.gender}
                  onChange={(e) => setFormData({...formData, gender: e.target.value})}
                  className={`w-full bg-white border border-slate-200 rounded-xl md:rounded-2xl py-2.5 md:py-4 pl-10 md:pl-12 pr-2 md:pr-4 text-xs md:text-sm font-semibold text-slate-800 focus:outline-none ${primaryFocusBorder} transition-all appearance-none shadow-xs md:shadow-sm`}
                >
                  <option value="Male">{t('auto.male')}</option>
                  <option value="Female">{t('auto.female')}</option>
                  <option value="Other">{t('auto.other')}</option>
                </select>
              </div>
            </div>

            <div className="space-y-1 md:space-y-2">
              <label className={`text-[9px] md:text-[10px] font-black ${primaryText} uppercase tracking-[2px] md:tracking-[3px] ml-1`}>{t('auto.dateOfBirth')}</label>
              <div className="relative">
                <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 md:w-[18px] md:h-[18px]" />
                <input 
                  type="date" 
                  value={formData.dob}
                  onChange={(e) => setFormData({...formData, dob: e.target.value})}
                  className={`w-full bg-white border border-slate-200 rounded-xl md:rounded-2xl py-2.5 md:py-4 pl-10 md:pl-12 pr-2 md:pr-4 text-[11px] md:text-xs font-semibold text-slate-800 focus:outline-none ${primaryFocusBorder} transition-all shadow-xs md:shadow-sm`}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 md:pt-8 pb-8 md:pb-12">
          <button 
            onClick={handleSave}
            className={`w-full ${primaryBg} text-white py-3 md:py-4 rounded-xl md:rounded-2xl font-black text-xs md:text-base uppercase tracking-[2px] md:tracking-[3px] shadow-md ${primaryShadow} hover:scale-[1.02] transition-all active:scale-95 group relative overflow-hidden`}
          >
            <span className="relative z-10">{t('auto.saveChanges')}</span>
            <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-500"></div>
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default EditProfile;
