import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import useTabTheme from '../hooks/useTabTheme';
import { setBaseStatusBarColor } from '../hooks/useStatusBarColor';

const OTHER_PORTALS = /^\/(admin|seller|delivery)(\/|$)/;

/** Keeps the phone's status bar the colour of the section (Mithilakart, Mithilak, Quick Shop…) being browsed. */
const StatusBarTheme = () => {
  const { pathname } = useLocation();
  const { primaryHex } = useTabTheme();
  const customerArea = !OTHER_PORTALS.test(pathname);
  useEffect(() => {
    setBaseStatusBarColor(customerArea ? primaryHex : null);
  }, [customerArea, primaryHex]);
  return null;
};

export default StatusBarTheme;
