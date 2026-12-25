import ScrollRow from '../vendor/home/ScrollRow';

/**
 * Sub-category tiles as one swipeable row, or all of them in a grid. The tiles themselves
 * need a fixed width in a row and `min-w-0` in a grid.
 */
const SubcategoryRow = ({ layout, gridClassName, scrollClassName, children, testId = 'subcategory-items' }) => (
  <div data-testid={testId} data-layout={layout}>
    {layout === 'grid'
      ? <div className={`grid ${gridClassName}`}>{children}</div>
      : <ScrollRow className={`flex ${scrollClassName}`}>{children}</ScrollRow>}
  </div>
);

export default SubcategoryRow;
