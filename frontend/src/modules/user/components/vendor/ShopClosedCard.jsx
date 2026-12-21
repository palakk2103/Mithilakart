import React from 'react';
import { useTranslation } from 'react-i18next';
import OpensInTimer from './OpensInTimer';

/**
 * "Closed for the day!" night-sky card with the opening countdown.
 * `status` is the tab's entry from the server's shopStatus ({ open, opensAt, message }).
 * Used when a tab is outside its shop hours (see ShopClosedGate and the category list page).
 */
const ShopClosedCard = ({ status = {} }) => {
  const { t } = useTranslation();
  return (
      <div data-testid="shop-closed-card" className="relative mx-4 my-3 rounded-[20px] overflow-hidden bg-gradient-to-b from-[#0b0c1e] via-[#151833] to-[#251b45] p-5 text-center shadow-lg border border-white/5 flex flex-col items-center min-h-[440px]">
        {/* Night Sky Background Components */}
        {/* Glowing Radial Moon Backdrop */}
        <div className="absolute top-8 left-1/2 -translate-x-1/2 w-40 h-40 bg-amber-400/10 rounded-full blur-3xl pointer-events-none animate-glow-pulse" />
        
        {/* Clouds Layer - Behind Moon */}
        <div className="absolute inset-0 opacity-15 pointer-events-none overflow-hidden select-none">
          <svg className="absolute -top-5 -left-10 w-48 h-24 text-purple-300/40 animate-cloud-slow" fill="currentColor" viewBox="0 0 100 100">
            <path d="M10 50 C20 40, 40 40, 50 50 C60 40, 80 40, 90 50 C95 55, 95 65, 90 70 C80 80, 20 80, 10 70 C5 65, 5 55, 10 50 Z" />
          </svg>
          <svg className="absolute bottom-5 -right-10 w-56 h-28 text-blue-300/30 animate-cloud-slower" fill="currentColor" viewBox="0 0 100 100">
            <path d="M10 50 C20 40, 40 40, 50 50 C60 40, 80 40, 90 50 C95 55, 95 65, 90 70 C80 80, 20 80, 10 70 C5 65, 5 55, 10 50 Z" />
          </svg>
        </div>

        {/* Twinkling Stars */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {/* Small Stars */}
          <div className="absolute top-6 left-[12%] w-1 bg-white rounded-full animate-twinkle-s1" style={{ height: '4px', width: '4px' }} />
          <div className="absolute top-16 left-[75%] w-1.5 h-1.5 bg-white rounded-full animate-twinkle-s2" />
          <div className="absolute top-32 left-[10%] w-1 h-1 bg-white rounded-full animate-twinkle-s3" />
          <div className="absolute top-12 left-[60%] w-1 h-1 bg-white rounded-full animate-twinkle-s4" />
          <div className="absolute top-26 left-[68%] w-1.5 h-1.5 bg-white rounded-full animate-twinkle-s5" />
          <div className="absolute bottom-28 left-[18%] w-1 h-1 bg-white rounded-full animate-twinkle-s2" />
          <div className="absolute bottom-32 right-[12%] w-1.5 h-1.5 bg-white rounded-full animate-twinkle-s4" />
          
          {/* Larger 4-Point Stars */}
          <svg className="absolute top-10 right-[22%] w-3 h-3 text-amber-100/80 animate-twinkle-s3" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4Z" />
          </svg>
          <svg className="absolute top-28 left-[22%] w-3.5 h-3.5 text-amber-200/90 animate-twinkle-s1" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4Z" />
          </svg>
        </div>

        {/* Floating Clouds Layer - Foreground / Midground */}
        <div className="absolute top-[40%] inset-x-0 h-32 pointer-events-none overflow-hidden select-none z-10 opacity-80">
          <svg className="absolute top-0 -left-8 w-44 h-16 text-purple-900/40 blur-[1px]" fill="currentColor" viewBox="0 0 100 100">
            <path d="M10 60 C20 45, 45 45, 55 60 C65 45, 85 45, 95 60 C100 65, 100 75, 95 85 C85 95, 15 95, 5 85 C0 75, 0 65, 5 60 Z" />
          </svg>
          <svg className="absolute top-2 -right-6 w-52 h-20 text-indigo-900/50 blur-[2px]" fill="currentColor" viewBox="0 0 100 100">
            <path d="M10 60 C20 45, 45 45, 55 60 C65 45, 85 45, 95 60 C100 65, 100 75, 95 85 C85 95, 15 95, 5 85 C0 75, 0 65, 5 60 Z" />
          </svg>
        </div>

        {/* Crescent Moon Container */}
        <div className="relative z-20 flex items-center justify-center pt-2 mb-4">
          <div className="relative">
            {/* Moon Glow effect */}
            <div className="absolute inset-0 bg-yellow-250/20 rounded-full blur-xl scale-150 animate-glow-pulse" />
            {/* Golden Symmetrical Crescent Arc Moon SVG */}
            <svg className="w-20 h-20 relative" viewBox="0 0 100 100" fill="currentColor">
              <defs>
                <linearGradient id="moonArcGradSub" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fffbeb" />
                  <stop offset="35%" stopColor="#fef08a" />
                  <stop offset="70%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
                {/* Intense inner shadow/depth filter */}
                <filter id="moonGlowShadowSub">
                  <feDropShadow dx="-1" dy="1" stdDeviation="3" floodColor="#f59e0b" floodOpacity="0.8" />
                </filter>
              </defs>
              {/* A beautifully thick, clean, tilted crescent arc path */}
              <path 
                d="M 68 18 
                   A 34 34 0 1 0 74 76 
                   A 30 30 0 1 1 68 18 Z" 
                fill="url(#moonArcGradSub)" 
                filter="url(#moonGlowShadowSub)"
                className="drop-shadow-[0_0_12px_rgba(251,191,36,0.6)]"
              />
            </svg>
          </div>
        </div>

        {/* Header text exactly like reference */}
        <div className="relative z-20 space-y-1.5 mb-6">
          <h2 className="text-xl font-bold tracking-tight text-white font-montserrat">
            {t('auto.closedForTheDay')}
          </h2>
          <p className="text-[12px] font-medium text-slate-200/90 px-3">
            {status.message || t('auto.ourQuickShopIsCurrently')}
          </p>
          {status.opensAt && (
            <p className="text-[12px] font-medium text-slate-200/90">
              {t('x.backAt')} <span className="text-yellow-400 font-extrabold text-xs">{status.opensAt}</span>
            </p>
          )}
        </div>

        {/* Separate Premium Dark Alarm Countdown Card at the bottom */}
        <div className="relative z-20 w-full max-w-[300px] bg-[#0c0d21]/80 backdrop-blur-md rounded-2xl border border-white/5 p-4 shadow-xl flex flex-col items-center gap-3 mt-auto">
          <div className="w-full flex items-center justify-center gap-3 py-1.5 px-0.5">
            {/* Sleeping/Alarm Clock Icon on the left */}
            <div className="flex-shrink-0 text-indigo-400">
              <svg className="w-12 h-12 drop-shadow-[0_0_6px_rgba(129,140,248,0.4)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 5.636l1.414-1.414M5.636 18.364l-1.414 1.414M20.5 12h1M2.5 12h1M12 2.5v1M12 20.5v1" />
              </svg>
            </div>

            {/* Digital countdown timer on the right */}
            <div className="flex flex-col items-start gap-0.5">
              <div className="text-[10px] font-bold text-slate-400 tracking-wide">{t('auto.weOpenIn')}</div>
              {status.opensAt
                ? <OpensInTimer opensAt={status.opensAt} />
                : <p className="text-xl font-black text-white">Soon</p>}
            </div>
          </div>

          {/* Thanks for your patience tagline */}
          <div className="w-full border-t border-white/5 pt-2 flex items-center justify-center gap-1 text-[10px] font-semibold text-slate-400/90">
            <span className="text-yellow-400">✦</span>
            <span>{t('auto.thanksForYourPatience')}</span>
          </div>
        </div>
      </div>
  );
};

export default ShopClosedCard;
