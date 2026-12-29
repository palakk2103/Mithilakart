import React from 'react';
import { AtSign, Ghost, Globe } from 'lucide-react';
import { useSupportWhatsapp, useSocialLinks, whatsappLink } from '../config/publicConfig';
import { SOCIAL_PLATFORM_NAMES } from '../config/socialPlatforms';

// Round badge and mark of every platform the admin can add.
const PLATFORMS = {
  facebook: {
    bg: 'bg-[#1877F2]',
    icon: (
      <svg className="w-4 h-4 text-white fill-current" viewBox="0 0 24 24">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
  youtube: {
    bg: 'bg-[#FF0000]',
    icon: (
      <svg className="w-4 h-4 text-white fill-current" viewBox="0 0 24 24">
        <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.507a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.507 9.388.507 9.388.507s7.518 0 9.388-.507a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
  instagram: {
    style: { background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)' },
    icon: (
      <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
      </svg>
    ),
  },
  x: {
    bg: 'bg-black',
    icon: (
      <svg className="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 24 24">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  whatsapp: {
    bg: 'bg-[#25D366]',
    icon: (
      <svg className="w-4 h-4 text-white fill-current" viewBox="0 0 24 24">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.458 5.704 1.46h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    ),
  },
  telegram: {
    bg: 'bg-[#229ED9]',
    icon: (
      <svg className="w-4 h-4 text-white fill-current" viewBox="0 0 24 24">
        <path d="M21.94 4.67 18.86 19.2c-.23 1.03-.84 1.28-1.7.8l-4.7-3.46-2.27 2.18c-.25.25-.46.46-.95.46l.34-4.79 8.71-7.87c.38-.34-.08-.52-.59-.19L6.93 13.11l-4.64-1.45c-1.01-.32-1.03-1.01.21-1.5l18.14-6.99c.84-.31 1.58.19 1.3 1.5z" />
      </svg>
    ),
  },
  linkedin: {
    bg: 'bg-[#0A66C2]',
    icon: (
      <svg className="w-4 h-4 text-white fill-current" viewBox="0 0 24 24">
        <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.55V9h3.57v11.45z" />
      </svg>
    ),
  },
  pinterest: {
    bg: 'bg-[#E60023]',
    icon: (
      <svg className="w-4 h-4 text-white fill-current" viewBox="0 0 24 24">
        <path d="M12 0C5.37 0 0 5.37 0 12c0 5.08 3.16 9.43 7.63 11.17-.11-.95-.2-2.4.04-3.44.22-.94 1.41-5.96 1.41-5.96s-.36-.72-.36-1.78c0-1.67.97-2.91 2.17-2.91 1.02 0 1.52.77 1.52 1.69 0 1.03-.66 2.57-.99 3.99-.28 1.2.6 2.17 1.78 2.17 2.13 0 3.77-2.25 3.77-5.49 0-2.87-2.06-4.88-5.01-4.88-3.41 0-5.42 2.56-5.42 5.2 0 1.03.4 2.14.89 2.74.1.12.11.23.08.35l-.33 1.36c-.05.22-.17.27-.4.16-1.5-.7-2.44-2.89-2.44-4.65 0-3.79 2.75-7.26 7.93-7.26 4.16 0 7.4 2.97 7.4 6.93 0 4.14-2.61 7.46-6.23 7.46-1.22 0-2.36-.63-2.75-1.38l-.75 2.85c-.27 1.04-1 2.35-1.49 3.15 1.12.35 2.3.53 3.54.53 6.63 0 12-5.37 12-12S18.63 0 12 0z" />
      </svg>
    ),
  },
  snapchat: { bg: 'bg-[#FFFC00]', icon: <Ghost size={17} strokeWidth={2.4} className="text-black" /> },
  threads: { bg: 'bg-black', icon: <AtSign size={17} strokeWidth={2.4} className="text-white" /> },
  other: { bg: 'bg-slate-600', icon: <Globe size={17} strokeWidth={2.4} className="text-white" /> },
};

/** The icons the admin switched on (Settings > Social Links), in their order. */
const SocialIcons = ({ className = 'gap-3.5', iconClassName = 'w-9 h-9' }) => {
  // Admin's number from Settings; the old number stays until one is set so the icon never goes dead.
  const whatsappUrl = whatsappLink(useSupportWhatsapp('918076109547'));
  const links = useSocialLinks()
    .map((link) => ({ ...link, url: link.platform === 'whatsapp' ? whatsappUrl : link.url }))
    .filter((link) => link.url && PLATFORMS[link.platform]);

  return (
    <div className={`flex flex-wrap items-center justify-center ${className}`} data-testid="social-icons">
      {links.map((link, i) => {
        const { bg = '', style, icon } = PLATFORMS[link.platform];
        const name = link.label || SOCIAL_PLATFORM_NAMES[link.platform];
        return (
          <a
            key={`${link.platform}-${i}`}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={name}
            title={name}
            style={style}
            className={`${iconClassName} rounded-full flex items-center justify-center transition-transform hover:scale-110 active:scale-95 shadow-sm ${bg}`}
          >
            {icon}
          </a>
        );
      })}
    </div>
  );
};

export default SocialIcons;
