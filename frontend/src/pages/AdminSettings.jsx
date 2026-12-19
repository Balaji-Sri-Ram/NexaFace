import { useEffect, useState } from 'react';
import { Save, CheckCircle2 } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

export default function AdminSettings() {
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    api.get('/admin/settings').then((res) => setSettings(res.data.settings));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await api.put('/admin/settings', settings);
      setSettings(res.data.settings);
      setSavedMsg('Attendance policy & calibrated threshold saved.');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <DashboardLayout>
        <div className="p-10 text-sm text-[#71717A]">Loading settings...</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Attendance Policy & AI Thresholds</h1>
          <p className="text-sm text-[#52525B] mt-0.5">
            Configure shift windows, grace periods, and the calibrated SFace cosine threshold.
          </p>
        </div>

        {savedMsg && (
          <div className="px-4 py-3 rounded-xl bg-[#DCFCE7] border border-[#BBF7D0] text-[#14532D] text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{savedMsg}</span>
          </div>
        )}

        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-[#E6E3DC] p-6 space-y-5"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                Attendance Start Time
              </label>
              <input
                type="time"
                value={settings.attendanceStartTime}
                onChange={(e) =>
                  setSettings({ ...settings, attendanceStartTime: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C7] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                Attendance End Time
              </label>
              <input
                type="time"
                value={settings.attendanceEndTime}
                onChange={(e) =>
                  setSettings({ ...settings, attendanceEndTime: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C7] text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                SFace Match Threshold
              </label>
              <input
                type="number"
                step="0.001"
                min="0.15"
                max="0.85"
                value={settings.faceMatchThreshold}
                onChange={(e) =>
                  setSettings({ ...settings, faceMatchThreshold: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C7] text-sm font-mono"
              />
              <p className="text-[11px] text-[#71717A] mt-1">Default calibrated: 0.363</p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                Grace Period (mins)
              </label>
              <input
                type="number"
                min="0"
                max="480"
                value={settings.gracePeriodMinutes}
                onChange={(e) =>
                  setSettings({ ...settings, gracePeriodMinutes: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C7] text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                Max Attempts / Session
              </label>
              <input
                type="number"
                min="3"
                max="100"
                value={settings.maximumVerificationAttempts}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    maximumVerificationAttempts: Number(e.target.value),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C7] text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                Organization Timezone
              </label>
              <input
                type="text"
                value={settings.timezone}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C7] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1.5">
                Biometric Retention (Days)
              </label>
              <input
                type="number"
                min="30"
                max="3650"
                value={settings.biometricRetentionDays}
                onChange={(e) =>
                  setSettings({ ...settings, biometricRetentionDays: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C7] text-sm font-mono"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={settings.allowMultipleCheckIns}
              onChange={(e) =>
                setSettings({ ...settings, allowMultipleCheckIns: e.target.checked })
              }
              className="w-4 h-4 accent-[#14171A]"
            />
            <span>Allow multiple check-ins per day</span>
          </label>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#14171A] hover:bg-[#27272A] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Policy'}</span>
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
