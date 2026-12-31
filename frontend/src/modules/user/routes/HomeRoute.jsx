import { Navigate, useLocation } from 'react-router-dom';
import useVendorStore from '../../../store/useVendorStore';
import Home from '../pages/Home';
import { flowHomePath } from '../utils/flowHome';

/**
 * "/home" is Mithilakart's home page. "/vendor/home" used to show the same page under whichever section's
 * header the shopper was in; it now goes to that section's own home.
 */
const HomeRoute = () => {
  const { pathname, key } = useLocation();
  const flow = useVendorStore((state) => state.activeFlow);
  if (/^\/home\/?$/.test(pathname)) return <Home />;
  // Opening the app (or reloading) always starts on Mithilakart.
  return <Navigate to={key === 'default' ? '/home' : flowHomePath(flow)} replace />;
};

export default HomeRoute;
