import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { tName } from '../../../../shared/utils/translateName';
import { useLanguage } from '../../../../shared/context/LanguageContext';
import MithilaProductCard from './MithilaProductCard';

/**
 * Generic product tile for list/search/category pages. It is the shared
 * MithilaProductCard (same size and spacing as Home) plus navigation and
 * language handling — do not restyle it here.
 */
const ProductCard = ({ product, onClick }) => {
  const { currentLanguage } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const handleClick = () => {
    if (onClick) {
      onClick(product);
      return;
    }

    const prefix = location.pathname.startsWith('/vendor') ? '/vendor' : '';
    navigate(`${prefix}/product-detail`, {
      state: { product, productId: product.id },
    });
  };

  const title = (currentLanguage && currentLanguage !== 'en' && product.translations?.[currentLanguage]?.title)
    || product.title
    || product.name
    || '';

  // Only a real, backend-provided delivery promise is shown (never a made-up one).
  const eta = product.deliveryEtaText
    ? tName(product.deliveryEtaText)
    : product.deliveryPromiseMinutes
      ? `${product.deliveryPromiseMinutes} mins`
      : null;

  return (
    <MithilaProductCard
      product={product}
      title={title}
      note={eta ? `Delivery ${eta}` : null}
      onOpen={handleClick}
    />
  );
};

export default ProductCard;
