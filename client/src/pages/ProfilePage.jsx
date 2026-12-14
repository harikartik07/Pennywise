import { useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=160&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=80',
  'https://images.unsplash.com/photo-1527980965255-d3b416303d12?auto=format&fit=crop&w=160&q=80',
];

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [monthlyTarget, setMonthlyTarget] = useState(String(user?.monthlyTarget || 40000));
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || AVATAR_PRESETS[0]);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({
        name: name.trim(),
        email: email.trim(),
        avatarUrl,
        monthlyTarget: parseFloat(monthlyTarget) || 40000,
      });
      showToast('Profile settings saved');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCycleAvatar = () => {
    const idx = AVATAR_PRESETS.indexOf(avatarUrl);
    const next = AVATAR_PRESETS[(idx + 1) % AVATAR_PRESETS.length];
    setAvatarUrl(next);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwError('');
    if (!currentPassword || !newPassword) {
      setPwError('Please fill in your current and new password.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setSavingPw(true);
    try {
      await apiRequest('/auth/password', {
        method: 'PUT',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated');
    } catch (err) {
      setPwError(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="max-w-4xl w-full flex flex-col gap-gutter-lg">
      {/* Profile Details Card */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-lg">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
          <div className="flex items-center gap-gutter-md">
            <img
              src={avatarUrl}
              alt={name || 'User'}
              className="w-16 h-16 rounded-full object-cover border border-light-outline-variant bg-light-surface-container"
            />
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">{user?.name}</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {user?.email} • {user?.plan || 'Pro Plan'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCycleAvatar}
            className="px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container"
          >
            Change photo
          </button>
        </header>

        <form onSubmit={handleProfileSubmit} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Full name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Email address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Monthly spending target (INR)</span>
              <input
                type="number"
                min="1"
                step="50"
                value={monthlyTarget}
                onChange={(e) => setMonthlyTarget(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface tabular-nums focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:bg-primary-hover disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </section>

      {/* Update Password Card */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="pb-gutter-sm border-b border-light-outline-variant">
          <h2 className="font-title text-title-lg text-light-on-surface">Update password</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Use a strong password with at least 8 characters.
          </p>
        </header>

        <form onSubmit={handlePasswordSubmit} autoComplete="off" className="flex flex-col gap-gutter-md">
          {pwError && (
            <div role="alert" className="px-3.5 py-2.5 rounded-md bg-light-error-container text-light-on-error-container text-body-sm">
              {pwError}
            </div>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Current password</span>
            <input
              type="password"
              name="current-password"
              autoComplete="new-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">New password</span>
              <input
                type="password"
                name="new-password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Confirm new password</span>
              <input
                type="password"
                name="confirm-new-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={savingPw}
              className="px-4 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:bg-primary-hover disabled:opacity-60"
            >
              {savingPw ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
