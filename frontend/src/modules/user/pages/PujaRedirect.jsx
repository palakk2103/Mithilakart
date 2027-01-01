import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useVendorStore from '../../../store/useVendorStore';

/**
 * Puja has no cart or checkout of its own: its old addresses open the Mithilak cart / checkout,
 * where puja bookings sit next to products.
 */
const PujaRedirect = ({ to }) => {
  const navigate = useNavigate();
  useEffect(() => {
    useVendorStore.getState().setActiveFlow('mithilak');
    navigate(to, { replace: true });
  }, [navigate, to]);
  return null;
};

export default PujaRedirect;
