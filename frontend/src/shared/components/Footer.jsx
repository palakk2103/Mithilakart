import React from 'react';
import { Link } from 'react-router-dom';
import footerBorder from '../../assets/footer-border.png';
import { useSupportContact } from '../config/publicConfig';
import SocialIcons from './SocialIcons';

const Footer = () => {
  const contact = useSupportContact();
  return (
    <footer className="w-full bg-white pb-20 mt-auto border-t border-gray-100 flex flex-col items-center">
      {/* Decorative Mithila painting border with opacity */}
      <div className="w-full h-10 md:h-14 mb-8 opacity-75 overflow-hidden border-b border-gray-100">
        <img
          src={footerBorder}
          alt="Mithila Art Footer Border"
          className="w-full h-full object-cover"
        />
      </div>
      {/* Responsive Footer Link Grid (Hidden on mobile, 2 columns on tablet, 4 columns on desktop) */}
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-12 w-full max-w-[1200px] px-5 sm:px-6 mb-8 pb-8 border-b border-gray-100">
        {/* Column 1: About */}
        <div className="col-span-2 md:col-span-1 space-y-3 md:space-y-4">
          <h3 className="text-xs md:text-sm font-black text-slate-900 uppercase tracking-wider">About Mithilakart</h3>
          <p className="text-[11px] md:text-xs text-gray-500 leading-relaxed font-semibold">
            Discover unique, high-quality handcrafted items and fresh goods directly from local artisans. We bridge the gap between traditional craftsmanship and modern convenience.
          </p>
        </div>

        {/* Column 2: Customer Care */}
        <div className="space-y-3 md:space-y-4">
          <h3 className="text-xs md:text-sm font-black text-slate-900 uppercase tracking-wider">Customer Care</h3>
          <ul className="space-y-2 text-[11px] md:text-xs font-bold text-gray-500">
            <li>
              <Link to="/profile/help-center" className="hover:text-primary-green transition-colors">Help Center</Link>
            </li>
            <li>
              <Link to="/profile/orders" className="hover:text-primary-green transition-colors">Track Order</Link>
            </li>
            <li>
              <Link to="/cancellation-returns" className="hover:text-primary-green transition-colors">Cancellations & Returns</Link>
            </li>
            <li>
              <Link to="/shipping" className="hover:text-primary-green transition-colors">Shipping Policy</Link>
            </li>
          </ul>
        </div>

        {/* Column 3: Useful Links */}
        <div className="space-y-3 md:space-y-4">
          <h3 className="text-xs md:text-sm font-black text-slate-900 uppercase tracking-wider">Useful Links</h3>
          <ul className="space-y-2 text-[11px] md:text-xs font-bold text-gray-500">
            <li>
              <Link to="/terms" className="hover:text-primary-green transition-colors">Terms of Use</Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:text-primary-green transition-colors">Privacy Policy</Link>
            </li>
            <li>
              <Link to="/home" className="hover:text-primary-green transition-colors">Home Page</Link>
            </li>
            <li>
              <Link to="/categories" className="hover:text-primary-green transition-colors">Shop by Categories</Link>
            </li>
          </ul>
        </div>

        {/* Column 4: Contact Us */}
        <div className="col-span-2 md:col-span-1 space-y-3 md:space-y-4">
          <h3 className="text-xs md:text-sm font-black text-slate-900 uppercase tracking-wider">Contact Us</h3>
          <ul className="space-y-2 text-[11px] md:text-xs font-semibold text-gray-500">
            <li><strong>Email:</strong> {contact.email}</li>
            <li><strong>Phone:</strong> {contact.phone}</li>
            <li><strong>Address:</strong> Mithilakart Pvt Ltd, Mumbai, India</li>
          </ul>
        </div>
      </div>

      {/* Social Media Icons (Centered for both Desktop & Mobile) */}
      <SocialIcons className="gap-4 mb-5 px-2" iconClassName="w-8 h-8" />

      {/* Centered Logo & Stacked Brand Name */}
      <div className="flex flex-col items-center justify-center gap-1">
        <img
          src="/mthibg.png"
          alt="Mithilakart Logo"
          className="h-16 w-auto object-contain hover:scale-105 transition-transform duration-300"
        />
        <div className="flex items-center text-[14px] font-bold text-black tracking-wide italic mt-1">
          Mithilakart<span className="text-[10px] align-super ml-0.5">™</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
