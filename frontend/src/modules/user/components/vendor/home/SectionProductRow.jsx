import React from 'react';
import MithilaProductCard from '../../common/MithilaProductCard';
import ScrollRow from './ScrollRow';
import { sectionProductTarget } from './sectionProductTarget';

/**
 * The home sections (Top Selection, Best Quality, Trending, Brands Spotlight) all show their
 * products the same way as "Today's Special Deals": ONE sliding row of the shared product card
 * (heart + share on the right, name, price, Add button).
 *
 * `item` is the home-section shape: display fields on the item, the real product on item.product.
 */

const SectionProductRow = ({ items = [], getTitle, onOpen, variant, testId = 'section-product-card', className = '' }) => (
  <ScrollRow className={`flex items-stretch gap-3 md:gap-4 snap-x pb-2 pt-1 -mx-1 px-1 ${className}`}>
    {items.map((item, idx) => {
      const p = item.product;
      const title = getTitle ? getTitle(item) : (item.title || item.name);
      return (
        <div key={item.id || idx} className="w-[165px] sm:w-[195px] md:w-[220px] flex-shrink-0 snap-start flex flex-col">
          <MithilaProductCard
            testId={testId}
            product={sectionProductTarget(item, title)}
            title={title}
            image={item.img || item.image || p?.image}
            brand={p?.brand || item.brand}
            price={p?.price ?? item.price}
            mrp={p?.mrp ?? item.mrp}
            discount={p?.discount}
            rating={p?.rating || p?.ratingAvg || undefined}
            variant={variant}
            onOpen={() => onOpen(item)}
          />
        </div>
      );
    })}
  </ScrollRow>
);

export default React.memo(SectionProductRow);
