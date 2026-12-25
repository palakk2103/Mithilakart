import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Save, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { authApi } from '../services/api';
import { clearTokens, setUser } from '../../../shared/api/tokenStorage';
import { Group, TextField } from './SettingsUi';

const MIN_PASSWORD = 8;
const EMPTY_PASSWORDS = { current: '', next: '', confirm: '' };
const button = 'h-12 px-8 flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-xs font-semibold uppercase tracking-widest disabled:opacity-40 w-full sm:w-auto';

/** Settings → My Account: the signed-in admin's own name, login email and password. */
const AccountSettings = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(''); // 'profile' | 'password' | ''

  const fill = (admin) => {
    setProfile(admin);
    setName(admin.name || '');
    setEmail(admin.email || '');
  };

  useEffect(() => {
    let cancelled = false;
    authApi.getProfile().then(({ data, error }) => {
      if (cancelled) return;
      if (error) setLoadError(error);
      else fill(data);
    });
    return () => { cancelled = true; };
  }, []);

  if (loadError) return <Group><p className="text-sm font-bold text-rose-600">Your account could not be loaded: {loadError}</p></Group>;
  if (!profile) return <Group><p className="text-sm text-slate-500">Loading…</p></Group>;

  const emailChanged = email.trim().toLowerCase() !== profile.email;
  const profileDirty = emailChanged || name.trim() !== profile.name;
  const secret = show ? 'text' : 'password';
  const setPassword = (key) => (value) => setPasswords((p) => ({ ...p, [key]: value }));

  const saveProfile = async (event) => {
    event.preventDefault();
    if (name.trim().length < 2) return toast.error('Enter your name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return toast.error('Enter a valid email address');
    if (emailChanged && !emailPassword) return toast.error('Enter your current password to change the login email');

    setSaving('profile');
    const { data, error } = await authApi.updateProfile({
      name: name.trim(),
      email: email.trim(),
      ...(emailChanged ? { currentPassword: emailPassword } : {}),
    });
    setSaving('');
    if (error) return toast.error(error);
    fill(data);
    setEmailPassword('');
    setUser('admin', data);
    return toast.success(emailChanged ? `Saved. Log in with ${data.email} from now on.` : 'Saved');
  };

  const savePassword = async (event) => {
    event.preventDefault();
    if (!passwords.current) return toast.error('Enter your current password');
    if (passwords.next.length < MIN_PASSWORD) return toast.error(`The new password needs at least ${MIN_PASSWORD} characters`);
    if (passwords.next !== passwords.confirm) return toast.error('The two new passwords do not match');

    setSaving('password');
    const { error } = await authApi.changePassword({ currentPassword: passwords.current, newPassword: passwords.next });
    setSaving('');
    if (error) return toast.error(error);
    // The server ends every session on a password change, so sign in again with the new one.
    toast.success('Password changed. Please log in again.');
    clearTokens('admin');
    return navigate('/admin/auth', { replace: true });
  };

  return (
    <>
      <Group title="Name and login email" description="The email is what you type to log in to this panel.">
        <form onSubmit={saveProfile} noValidate className="space-y-5" data-testid="account-profile-form">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <TextField label="Your name" value={name} onChange={setName} autoComplete="name" data-testid="account-name" />
            <TextField label="Login email" type="email" value={email} onChange={setEmail} autoComplete="username" data-testid="account-email" />
            {emailChanged && (
              <TextField label="Current password" type={secret} value={emailPassword} onChange={setEmailPassword} autoComplete="current-password" data-testid="account-email-password" hint="Needed because you are changing the login email." />
            )}
          </div>
          <button type="submit" disabled={!profileDirty || saving !== ''} className={button} data-testid="account-profile-save">
            {saving === 'profile' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save details
          </button>
        </form>
      </Group>

      <Group title="Password" description={`At least ${MIN_PASSWORD} characters. You will be asked to log in again after changing it.`}>
        <form onSubmit={savePassword} noValidate className="space-y-5" data-testid="account-password-form">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <TextField label="Current password" type={secret} value={passwords.current} onChange={setPassword('current')} autoComplete="current-password" data-testid="account-current-password" />
            <div className="hidden md:block" />
            <TextField label="New password" type={secret} value={passwords.next} onChange={setPassword('next')} autoComplete="new-password" data-testid="account-new-password" />
            <TextField label="Type the new password again" type={secret} value={passwords.confirm} onChange={setPassword('confirm')} autoComplete="new-password" data-testid="account-confirm-password" />
          </div>
          <label className="flex items-center gap-2 text-sm font-bold text-slate-600">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} data-testid="account-show-passwords" /> Show passwords
          </label>
          <button type="submit" disabled={!passwords.current || !passwords.next || saving !== ''} className={button} data-testid="account-password-save">
            {saving === 'password' ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />} Change password
          </button>
        </form>
      </Group>
    </>
  );
};

export default AccountSettings;
