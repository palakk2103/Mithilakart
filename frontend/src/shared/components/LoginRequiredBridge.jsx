import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useTabTheme from '../hooks/useTabTheme';
import { LOGIN_REQUIRED_EVENT } from '../utils/loginRequired';

/** Sends a logged-out shopper to /login (and back afterwards) when something needs an account. */

const LoginRequiredBridge = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeFlow } = useTabTheme();

  useEffect(() => {
    const onLoginRequired = (event) => {
      if (location.pathname.startsWith('/login') || location.pathname.startsWith('/signup')) return;
      navigate('/login', {
        state: {
          ...(location.state || {}),
          from: `${location.pathname}${location.search}`,
          flow: activeFlow,
          message: event?.detail?.message || 'Please log in to continue',
        },
      });
    };
    window.addEventListener(LOGIN_REQUIRED_EVENT, onLoginRequired);
    return () => window.removeEventListener(LOGIN_REQUIRED_EVENT, onLoginRequired);
  }, [navigate, location.pathname, location.search, location.state, activeFlow]);

  return null;
};

export default LoginRequiredBridge;
