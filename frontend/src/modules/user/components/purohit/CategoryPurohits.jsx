import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PanditPosterCard } from './PanditPoster';
import { usePurohitCatalog, buildListings } from '../../../../features/purohit/selectors';
import { panditCardPath } from '../../../../features/purohit/navigation';

/**
 * The purohits of the puja rituals the admin linked to this category (or to a category under it).
 * Shown inside the Mithilak category listing, so opening e.g. Pooja Purohit › Griha Pravesh Pooja
 * lists that ritual's pandits. Renders nothing when no ritual is linked here.
 * `categoryIds`: the open category and every category below it. `onCount` reports how many purohits show.
 * `pageHasTitle`: the page already shows the category's name above. With a single ritual that name
 * would be a second heading for the same list, so it is left out (several rituals keep their headings).
 */
const CategoryPurohits = ({ categoryIds = [], className = '', onCount, pageHasTitle = false }) => {
  const navigate = useNavigate();
  const catalog = usePurohitCatalog();
  const idKey = categoryIds.join('|');

  const groups = useMemo(() => {
    const ids = new Set(idKey ? idKey.split('|') : []);
    const live = buildListings(catalog).filter((l) => l.ritual.categoryId && ids.has(String(l.ritual.categoryId)));
    const byRitual = new Map();
    live.forEach((l) => {
      if (!byRitual.has(l.ritual.id)) byRitual.set(l.ritual.id, { ritual: l.ritual, listings: [] });
      byRitual.get(l.ritual.id).listings.push(l);
    });
    return [...byRitual.values()]
      .sort((a, b) => (a.ritual.order ?? 0) - (b.ritual.order ?? 0))
      .map((g) => ({
        ...g,
        listings: g.listings.sort((a, b) => Number(b.service.featured) - Number(a.service.featured)
          || Number(b.pandit.verified) - Number(a.pandit.verified)
          || a.service.price - b.service.price),
      }));
  }, [catalog, idKey]);

  const count = groups.reduce((n, g) => n + g.listings.length, 0);
  useEffect(() => { onCount?.(count); }, [count, onCount]);
  if (!count) return null;
  const showHeadings = !(pageHasTitle && groups.length === 1);

  return (
    <section className={className} data-testid="category-purohits" aria-label="Purohit services">
      {groups.map(({ ritual, listings }) => (
        <div key={ritual.id} className="mb-4" data-testid="category-purohit-group" data-ritual={ritual.name}>
          {showHeadings && (
            <div className="flex items-baseline justify-between gap-2 mb-2 px-0.5">
              <h3 className="text-[14px] font-black text-gray-900 tracking-tight">{ritual.name}</h3>
              <span className="text-[10.5px] font-bold text-gray-500">{listings.length} purohit{listings.length === 1 ? '' : 's'}</span>
            </div>
          )}
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-2.5 md:gap-3">
            {listings.map((listing) => (
              <PanditPosterCard
                key={listing.service.id}
                listing={listing}
                settings={catalog.settings}
                onOpen={(l) => navigate(panditCardPath(l.service))}
                testId={`cat-purohit-card-${listing.service.id}`}
                compact
              />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
};

export default CategoryPurohits;
