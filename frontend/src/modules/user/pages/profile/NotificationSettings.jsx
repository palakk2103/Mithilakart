import React, { useState, useEffect } from 'react';
import { isAuthenticated } from '../../../../shared/api/tokenStorage';
import LoginRequiredCard from '../../../../shared/components/LoginRequiredCard';
import { ArrowLeft, Bell, Smartphone, Mail, Zap, ChevronRight, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { updateNotificationPreferences, getProfile } from '../../services/userApi';
import { registerPushToken, sendTestPush, detectPlatform } from '../../../../shared/services/pushNotifications';
import { useTranslation } from 'react-i18next';
import PageBanners from '../../components/vendor/landing/PageBanners';

const NotificationSettings = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const loggedIn = isAuthenticated('customer');
  // Keys are the server's notificationPreferences fields.
  const [settings, setSettings] = useState({
    pushEnabled: true,
    promotions: true,
    orderUpdates: true,
    systemUpdates: true,
    securityAlerts: true,
    newsletter: false,
  });
  const [savingKey, setSavingKey] = useState(null);
  const [testingPush, setTestingPush] = useState(false);
  const [registeringDevice, setRegisteringDevice] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // Show what is actually saved on the account instead of hard-coded defaults.
  useEffect(() => {
    if (!loggedIn) return undefined;
    let cancelled = false;
    getProfile()
      .then((profile) => {
        const saved = (profile?.data ?? profile)?.notificationPreferences;
        if (!cancelled && saved) setSettings((prev) => ({ ...prev, ...saved }));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [loggedIn]);

  const toggleSetting = async (key) => {
    if (savingKey) return;
    const previous = settings[key];
    const nextValue = !previous;
    setSettings((s) => ({ ...s, [key]: nextValue }));
    setSavingKey(key);
    try {
      // Turning push on must also register this device, or "on" would do nothing.
      if (key === 'pushEnabled' && nextValue) {
        if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
          throw new Error('Notifications are blocked in your browser settings. Allow them for this site, then try again.');
        }
        await registerPushToken('customer', detectPlatform());
      }
      // Only the changed key is sent; the server merges it into the saved preferences.
      await updateNotificationPreferences({ [key]: nextValue });
    } catch (err) {
      setSettings((s) => ({ ...s, [key]: previous }));
      toast.error(err?.message || 'Could not update notification setting');
    } finally {
      setSavingKey(null);
    }
  };

  const handleRegisterDevice = async (overridePlatform = null) => {
    setRegisteringDevice(true);
    try {
      const platformToUse = overridePlatform || detectPlatform();
      const res = await registerPushToken('customer', platformToUse);
      toast.success(`Device token registered with platform: ${platformToUse}`);
      setTestResult({ success: true, message: `Device registered on platform "${platformToUse}"` });
    } catch (err) {
      toast.error('Failed to register device: ' + (err.message || t('auto.unknownError')));
      setTestResult({ success: false, message: err.message });
    } finally {
      setRegisteringDevice(false);
    }
  };

  const handleSendTestPush = async () => {
    setTestingPush(true);
    try {
      const res = await sendTestPush('customer', {
        title: 'Mithilakart Push Test',
        body: 'Push notification is active and working properly!',
      });
      const data = res.data?.data || res.data || {};
      toast.success('Test push dispatched via ' + (data.provider || 'FCM') + '!');
      setTestResult({ success: true, ...data });
    } catch (err) {
      toast.error('Test push error: ' + (err.response?.data?.error?.message || err.message));
      setTestResult({ success: false, message: err.message });
    } finally {
      setTestingPush(false);
    }
  };

  const isQuickShopFlow = localStorage.getItem('isQuickShopFlow') === 'true';
  const isMithilakFlow = localStorage.getItem('isMithilakFlow') === 'true';
  const isFreshGroceryFlow = localStorage.getItem('isFreshGroceryFlow') === 'true';

  const pageBg = isMithilakFlow ? 'bg-gradient-to-b from-[color:var(--ml-light,#e0f2f1)]/60 via-[color:var(--ml-light,#f2faf9)] to-[#ffffff]' : isFreshGroceryFlow ? 'bg-gradient-to-b from-[color:var(--fg-light,#FFF0A0)]/25 via-[#FFFDF3] to-[#FFF]' : (isQuickShopFlow ? 'bg-[color:var(--qs-light,#fff5f7)]' : 'bg-bg-cream');
  const headerBg = isMithilakFlow ? 'bg-gradient-to-r from-[color:var(--ml-primary,#207C8A)] to-[color:var(--ml-dark,#144f58)]' : isFreshGroceryFlow ? 'bg-[color:var(--fg-light,#FFF0A0)]' : (isQuickShopFlow ? 'bg-gradient-to-r from-[color:var(--qs-primary,#F26522)] to-[color:var(--qs-accent,#FF8C00)]' : 'bg-[#FCF7EE] border-b border-[#F3E3CD]/60');
  const headerTextColor = (isMithilakFlow || isQuickShopFlow) ? 'text-white' : (isFreshGroceryFlow ? 'text-black' : 'text-[#3C2415]');

  const primaryText = isMithilakFlow ? 'text-[color:var(--ml-primary,#207C8A)]' : isFreshGroceryFlow ? 'text-[color:var(--fg-primary,#D9A21B)]' : (isQuickShopFlow ? 'text-[color:var(--qs-primary,#F26522)]' : 'text-[color:var(--mk-primary,#6FAE4A)]');
  const primaryBg = isMithilakFlow ? 'bg-[color:var(--ml-primary,#207C8A)]' : isFreshGroceryFlow ? 'bg-[color:var(--fg-primary,#D9A21B)]' : (isQuickShopFlow ? 'bg-[color:var(--qs-primary,#F26522)]' : 'bg-[color:var(--mk-primary,#6FAE4A)]');
  const primaryLightBg = isMithilakFlow ? 'bg-[color:var(--ml-primary,#207C8A)]/10 text-[color:var(--ml-primary,#207C8A)]' : isFreshGroceryFlow ? 'bg-[color:var(--fg-primary,#D9A21B)]/10 text-[color:var(--fg-primary,#D9A21B)]' : (isQuickShopFlow ? 'bg-[color:var(--qs-primary,#F26522)]/10 text-[color:var(--qs-primary,#F26522)]' : 'bg-emerald-50 text-[color:var(--mk-primary,#6FAE4A)]');

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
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

      {/* Header */}
      <div className={`sticky top-0 z-50 p-4 flex items-center gap-4 relative z-10 transition-colors duration-300 border-b ${headerBg}`}>
        <button onClick={() => navigate(-1)} className={`p-1 rounded-full hover:bg-slate-50 transition-colors ${headerTextColor}`} aria-label={t('auto.goBack')}>
          <ArrowLeft size={22} />
        </button>
        <h1 className={`text-[17px] font-black uppercase tracking-widest ${headerTextColor}`}>{t('auto.notifications')}</h1>
      </div>

      <PageBanners page="notification_settings" className="px-4 pt-4" />
      {!loggedIn ? (
        <LoginRequiredCard title="Login to manage notifications" subtitle="Log in to choose which alerts you receive." icon={Bell} />
      ) : (
      <div className="container mx-auto px-4 py-8 w-full space-y-8 relative z-10">
        <div className="bg-white border border-slate-100 shadow-sm rounded-3xl p-5 flex items-center gap-4 mb-8">
           <div className={`p-3 ${primaryLightBg} rounded-2xl`}>
              <Bell size={24} className="animate-bounce" />
           </div>
           <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-800">{t('auto.stayUpdated')}</h3>
              <p className="text-[11px] text-slate-500 font-medium mt-1 leading-normal uppercase">{t('auto.controlHowYouReceiveAlerts')}</p>
           </div>
        </div>

        <div className="space-y-4">
          <h2 className={`text-[10px] font-black ${primaryText} uppercase tracking-[3px] ml-1`}>{t('auto.pushNotifications')}</h2>
          
          <div className="bg-white border border-slate-100 shadow-sm rounded-3xl overflow-hidden divide-y divide-slate-100">
             {[
               { id: 'pushEnabled', title: 'Push notifications', icon: Bell, iconColor: 'text-sky-600', bgColor: 'bg-sky-50' },
               { id: 'promotions', title: t('common.promotionsOffers'), icon: Zap, iconColor: 'text-amber-600', bgColor: 'bg-amber-50' },
               { id: 'orderUpdates', title: t('common.orderUpdates'), icon: Smartphone, iconColor: 'text-emerald-600', bgColor: 'bg-emerald-50' },
               { id: 'systemUpdates', title: t('common.systemUpdates'), icon: Bell, iconColor: 'text-purple-600', bgColor: 'bg-purple-50' },
               { id: 'securityAlerts', title: t('auto.accountSecurity'), icon: Bell, iconColor: 'text-red-600', bgColor: 'bg-red-50' }
             ].map((item) => (
               <div key={item.id} className="p-5 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                  <div className="flex items-center gap-4">
                     <div className={`p-2.5 rounded-xl ${item.iconColor} ${item.bgColor}`}>
                        <item.icon size={18} />
                     </div>
                     <span className="text-xs font-black tracking-tight text-slate-800">{item.title}</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(settings[item.id])}
                    aria-label={item.title}
                    disabled={savingKey === item.id}
                    onClick={() => toggleSetting(item.id)}
                    className={`w-12 h-7 rounded-full transition-colors relative flex-shrink-0 disabled:opacity-60 ${settings[item.id] ? primaryBg : 'bg-slate-300'}`}
                  >
                    <span className={`absolute top-1 left-1 w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${settings[item.id] ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
               </div>
             ))}
          </div>
        </div>

        <div className="space-y-4">
           <h2 className={`text-[10px] font-black ${primaryText} uppercase tracking-[3px] ml-1`}>{t('auto.emailPreferences')}</h2>
           <div className="bg-white border border-slate-100 shadow-sm rounded-3xl p-5 flex items-center justify-between">
              <div className="flex items-center gap-4">
                 <div className="p-2.5 rounded-xl text-green-600 bg-green-50">
                    <Mail size={18} />
                 </div>
                 <span className="text-xs font-black tracking-tight text-slate-800">{t('auto.weeklyNewsletter')}</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(settings.newsletter)}
                aria-label={t('auto.weeklyNewsletter')}
                disabled={savingKey === 'newsletter'}
                onClick={() => toggleSetting('newsletter')}
                className={`w-12 h-7 rounded-full transition-colors relative flex-shrink-0 disabled:opacity-60 ${settings.newsletter ? primaryBg : 'bg-slate-300'}`}
              >
                <span className={`absolute top-1 left-1 w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${settings.newsletter ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
           </div>
        </div>

        {/* Live Push Notification & FCM Diagnostics Card */}
        <div className="space-y-4">
           <h2 className={`text-[10px] font-black ${primaryText} uppercase tracking-[3px] ml-1`}>{t('auto.fcmPushNotificationTest')}</h2>
           <div className="bg-white border border-slate-100 shadow-sm rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                 <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">{t('auto.devicePushStatus')}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">{t('auto.testFcmTokenGenerationAnd')}</p>
                 </div>
                 <span className="text-[10px] font-bold px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100 uppercase tracking-wider">
                    {t('common.fcmLive')}
                 </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                 <button
                    onClick={() => handleRegisterDevice('app')}
                    disabled={registeringDevice}
                    className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold transition-all disabled:opacity-50"
                 >
                    <Smartphone size={16} />
                    {registeringDevice ? t('auto.registering') : t('auto.registerAsPlatformApp')}
                 </button>

                 <button
                    onClick={handleSendTestPush}
                    disabled={testingPush}
                    className={`flex items-center justify-center gap-2 py-3 px-4 rounded-2xl ${primaryBg} text-white hover:opacity-90 text-xs font-bold transition-all disabled:opacity-50 shadow-sm`}
                 >
                    <Send size={16} />
                    {testingPush ? t('auto.sendingTestPush') : t('auto.sendLiveTestNotification')}
                 </button>
              </div>

              {testResult && (
                 <div className={`mt-3 p-3.5 rounded-2xl text-xs font-medium flex items-start gap-2.5 ${testResult.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' : 'bg-red-50 text-red-800 border border-red-100'}`}>
                    {testResult.success ? <CheckCircle2 size={16} className="text-emerald-600 mt-0.5 shrink-0" /> : <AlertCircle size={16} className="text-red-600 mt-0.5 shrink-0" />}
                    <div>
                       <p className="font-bold">{testResult.success ? 'Push Notification System Active' : 'Push Notification Notice'}</p>
                       <p className="text-[11px] mt-0.5 opacity-90">{testResult.message || `Provider: ${testResult.provider || 'FCM'} | Devices Found: ${testResult.devicesFound ?? 1}`}</p>
                    </div>
                 </div>
              )}
           </div>
        </div>
      </div>
      )}
    </motion.div>
  );
};

export default NotificationSettings;

