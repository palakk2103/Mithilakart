import { usePublicConfig } from '../../../../shared/config/publicConfig';
import { categoryBoxStyle } from '../../../../shared/theme/categoryBox';

/**
 * The box around a category page's "Shop by Category" tiles. `section` is
 * mithilakart | mithilak | quickshop | freshgrocery; extra props go to the element.
 */
const CategoryBox = ({ section, as: Tag = 'section', children, ...rest }) => {
  const saved = usePublicConfig().categoryBox?.[section];
  const style = categoryBoxStyle(section, saved);
  return (
    <Tag {...rest} style={style} data-box={style ? 'on' : 'off'}>
      {children}
    </Tag>
  );
};

export default CategoryBox;
