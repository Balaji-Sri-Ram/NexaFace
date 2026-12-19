import { useState } from 'react';
import { ShieldCheck, Trash2, KeyRound, CheckCircle2 } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await api.put('/auth/me', {
        name,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      setMessage({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Update failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleConsentToggle = async (grant) => {
    setSaving(true);
    setMessage(null);
    try {
      await api.put('/auth/me', { biometricConsent: grant });
      await refreshUser();
      setMessage({
        type: 'success',
        text: grant
          ? 'Biometric consent granted.'
          : 'Biometric consent revoked and stored face templates permanently deleted.',
      });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Action failed.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Profile & Biometric Privacy</h1>
          <p className="text-sm text-[#52525B] mt-1">
            Manage your account credentials and informed biometric processing consent.
          </p>
        </div>

        {message && (
          <div
            className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center gap-2 ${
              message.type === 'success'
                ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#14532D]'
                : 'bg-[#FEE2E2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{message.text}</span>
          </div>
        )}

        {/* Account Details */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-2xl border border-[#E6E3DC] p-6 space-y-5"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-[#E6E3DC]">
            <KeyRound className="w-4 h-4 text-[#14171A]" />
            <h2 className="text-base font-semibold">Account Details & Password</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                Employee ID
              </label>
              <input
                disabled
                value={user?.employeeId || ''}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E3DC] bg-[#F7F6F2] font-mono text-sm text-[#52525B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                Email
              </label>
              <input
                disabled
                value={user?.email || ''}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E3DC] bg-[#F7F6F2] text-sm text-[#52525B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
              Full Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C7] text-sm focus:outline-none focus:border-[#14171A]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required only to change password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C7] text-sm focus:outline-none focus:border-[#14171A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C7] text-sm focus:outline-none focus:border-[#14171A]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#14171A] hover:bg-[#27272A] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              Save Changes
            </button>
          </div>
        </form>

        {/* Biometric Consent & Retention */}
        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E6E3DC]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0F5132]" />
              <h2 className="text-base font-semibold">Biometric Consent & Template Retention</h2>
            </div>
            <span
              className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                user?.biometricConsent
                  ? 'bg-[#DCFCE7] text-[#14532D]'
                  : 'bg-[#FEE2E2] text-[#991B1B]'
              }`}
            >
              {user?.biometricConsent ? 'Consent Active' : 'Consent Revoked'}
            </span>
          </div>

          <p className="text-xs text-[#52525B] leading-relaxed">
            NexaFace stores only encrypted 128-dimensional mathematical face embeddings (AES-256-GCM)
            used strictly for 1:1 attendance verification. Raw camera frames are never persisted. You
            may revoke consent at any time to permanently erase your stored biometric templates and
            use the non-biometric check-in option instead.
          </p>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-mono text-[#52525B]">
              Stored Templates: {user?.faceTemplateCount || 0}
            </span>

            {user?.biometricConsent ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleConsentToggle(false)}
                className="px-4 py-2 rounded-xl border border-[#FECACA] bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FECACA] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Revoke Consent & Delete Templates
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleConsentToggle(true)}
                className="px-4 py-2 rounded-xl bg-[#0F5132] text-white text-xs font-semibold cursor-pointer"
              >
                Grant Biometric Consent
              </button>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
