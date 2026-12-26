import { useTranslation } from 'react-i18next';
import SnakeGame from './SnakeGame';
import { usePublicConfig } from '../../../../shared/config/publicConfig';
import { resolvedTabColours, useActiveTabThemes } from '../../../../shared/theme/tabThemes';

const TAB_TO_FLOW = { mithilakart: 'mithilakart', mithilak: 'mithilak', quick_shop: 'quickshop', groceries_fresh: 'freshgrocery' };

/**
 * The snake game for an order of one storefront section: shown only where the admin switched it on
 * (Admin > Order Waiting Game), in that section's theme colour.
 */
const OrderGame = ({ marketplaceTab }) => {
  const { t } = useTranslation();
  const { orderGame } = usePublicConfig();
  const themes = useActiveTabThemes();
  if (!orderGame?.[marketplaceTab]) return null;
  return (
    <div data-testid="order-game" data-tab={marketplaceTab} className="w-full flex justify-center">
      <SnakeGame color={resolvedTabColours(TAB_TO_FLOW[marketplaceTab], themes).primary} title={t('orders.playWhileYouWait', 'Play a quick game while you wait')} />
    </div>
  );
};

export default OrderGame;
