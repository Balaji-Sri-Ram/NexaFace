import { useEffect, useState } from 'react';
import {
  ScanFace,
  CheckCircle2,
  Clock,
  CalendarDays,
  LogOut,
  AlertCircle,
  FileText,
  X,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import FaceScannerModal from '../components/FaceScannerModal';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanMode, setScanMode] = useState('checkin');
  const [manualOpen, setManualOpen] = useState(false);
  const [manualReason, setManualReason] = useState('');
  const [toast, setToast] = useState(null);

  const fetchAttendance = async () => {
    try {
      const res = await api.get('/attendance/me');
      setData(res.data);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to load attendance data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance();
  }, []);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const openCheckInScanner = () => {
    setScanMode('checkin');
    setScannerOpen(true);
  };

  const openCheckOutScanner = () => {
    setScanMode('checkout');
    setScannerOpen(true);
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/attendance/manual', { reason: manualReason });
      setManualOpen(false);
      setManualReason('');
      showToast('success', 'Manual attendance submitted for supervisor review.');
      fetchAttendance();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Unable to submit manual attendance.');
    }
  };

  const todayRec = data?.todayRecord;

  const formatTime = (iso) =>
    iso
      ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '—';

  const statusBadge = (status) => {
    const map = {
      Present: 'bg-[#DCFCE7] text-[#14532D] border-[#BBF7D0]',
      Late: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
      'Manual-Pending': 'bg-[#F4F4F5] text-[#3F3F46] border-[#E4E4E7]',
    };
    return map[status] || 'bg-[#F4F4F5] text-[#3F3F46] border-[#E4E4E7]';
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Toast notification */}
        {toast && (
          <div
            className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between animate-fade-up ${
              toast.type === 'success'
                ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#14532D]'
                : 'bg-[#FEE2E2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            <span>{toast.text}</span>
            <button onClick={() => setToast(null)} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Hero Dark Action Card */}
        <div className="bg-[#14171A] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6 shadow-sm">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-[#A1A1AA]">
              {data?.todayDate || 'Today'} · {data?.settingsSummary?.timezone || 'UTC'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
              Welcome back, {user?.name}
            </h1>
            <p className="text-sm text-[#A1A1AA] mt-1.5">
              {user?.designation} · <span className="font-mono text-white">{user?.employeeId}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!todayRec ? (
              <button
                onClick={openCheckInScanner}
                className="px-6 py-3.5 rounded-xl bg-[#0F5132] hover:bg-[#15803D] text-white text-sm font-semibold flex items-center gap-2.5 transition-all shadow-sm cursor-pointer"
              >
                <ScanFace className="w-5 h-5" />
                <span>Mark Attendance</span>
              </button>
            ) : !todayRec.checkOut ? (
              <button
                onClick={openCheckOutScanner}
                className="px-5 py-3 rounded-xl bg-white text-[#14171A] hover:bg-[#E4E4E7] text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer"
              >
                <ScanFace className="w-4 h-4" />
                <span>Check Out (Face Scan)</span>
              </button>
            ) : (
              <div className="px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm font-medium text-[#4ADE80] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>Completed for Today</span>
              </div>
            )}
          </div>
        </div>

        {/* Enrollment Warning if not enrolled */}
        {user?.faceTemplateCount === 0 && (
          <div className="px-5 py-4 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold">Face template not enrolled yet</p>
                <p className="text-xs mt-0.5">
                  Ask your HR Administrator to enroll your face samples, or use Non-Biometric Check-In.
                </p>
              </div>
            </div>
            {!todayRec && (
              <button
                onClick={() => setManualOpen(true)}
                className="px-4 py-2 rounded-lg bg-[#14171A] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Manual Check-In
              </button>
            )}
          </div>
        )}

        {/* Today's Stats Grid */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-[#E6E3DC] p-5">
            <div className="flex items-center justify-between text-[#52525B] mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Today&apos;s Status</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className="text-xl font-bold text-[#14171A]">
              {todayRec ? todayRec.status : 'Not Marked'}
            </p>
            <p className="text-xs text-[#71717A] mt-1">
              Window: {data?.settingsSummary?.attendanceStartTime || '08:00'} –{' '}
              {data?.settingsSummary?.attendanceEndTime || '23:59'}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-[#E6E3DC] p-5">
            <div className="flex items-center justify-between text-[#52525B] mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Check-In Time</span>
              <Clock className="w-4 h-4" />
            </div>
            <p className="text-xl font-bold font-mono text-[#14171A]">
              {formatTime(todayRec?.checkIn)}
            </p>
            <p className="text-xs text-[#71717A] mt-1">
              Method: {todayRec?.verificationMethod?.replace('_', ' ') || '—'}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-[#E6E3DC] p-5">
            <div className="flex items-center justify-between text-[#52525B] mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Check-Out Time</span>
              <CalendarDays className="w-4 h-4" />
            </div>
            <p className="text-xl font-bold font-mono text-[#14171A]">
              {formatTime(todayRec?.checkOut)}
            </p>
            <p className="text-xs text-[#71717A] mt-1">
              Enrolled Templates: {user?.faceTemplateCount || 0}
            </p>
          </div>
        </div>

        {/* Attendance History Table */}
        <div className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6E3DC] flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#14171A]">Recent Attendance History</h2>
            <span className="text-xs font-mono text-[#71717A]">Last 30 entries</span>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-[#71717A]">Loading attendance history...</div>
          ) : !data?.history?.length ? (
            <div className="p-12 text-center">
              <FileText className="w-8 h-8 text-[#A1A1AA] mx-auto mb-2" />
              <p className="text-sm font-medium text-[#14171A]">No attendance records yet</p>
              <p className="text-xs text-[#71717A] mt-1">
                Click &ldquo;Mark Attendance&rdquo; above to record your first check-in.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FBFBF9] border-b border-[#E6E3DC] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                    <th className="py-3 px-6">Date</th>
                    <th className="py-3 px-6">Check-In</th>
                    <th className="py-3 px-6">Check-Out</th>
                    <th className="py-3 px-6">Method</th>
                    <th className="py-3 px-6">Similarity</th>
                    <th className="py-3 px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E3DC] text-sm">
                  {data.history.map((rec) => (
                    <tr key={rec._id} className="hover:bg-[#FBFBF9] transition-colors">
                      <td className="py-3.5 px-6 font-mono font-medium">{rec.date}</td>
                      <td className="py-3.5 px-6 font-mono">{formatTime(rec.checkIn)}</td>
                      <td className="py-3.5 px-6 font-mono">{formatTime(rec.checkOut)}</td>
                      <td className="py-3.5 px-6 text-xs text-[#52525B] capitalize">
                        {rec.verificationMethod?.replace('_', ' ')}
                      </td>
                      <td className="py-3.5 px-6 font-mono text-xs">
                        {rec.similarityScore != null ? `${(rec.similarityScore * 100).toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-3.5 px-6">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-md text-xs font-semibold border ${statusBadge(
                            rec.status
                          )}`}
                        >
                          {rec.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Face Scanner Modal */}
      <FaceScannerModal
        isOpen={scannerOpen}
        mode={scanMode}
        onClose={() => setScannerOpen(false)}
        onSuccess={() => {
          setTimeout(() => {
            setScannerOpen(false);
            showToast(
              'success',
              scanMode === 'checkout'
                ? 'Checked out successfully!'
                : 'Attendance marked successfully!'
            );
            fetchAttendance();
          }, 1200);
        }}
        onManualFallback={scanMode === 'checkin' ? () => setManualOpen(true) : undefined}
      />

      {/* Non-Biometric Fallback Modal */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6E3DC] p-6 shadow-xl animate-modal-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">Non-Biometric Check-In</h3>
              <button onClick={() => setManualOpen(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#52525B] mb-4">
              If you prefer not to use facial recognition or your camera is unavailable, submit a
              manual check-in request for supervisor verification.
            </p>
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-[#3F3F46] mb-1.5">
                  Reason / Note
                </label>
                <textarea
                  required
                  rows={3}
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  placeholder="e.g., Webcam hardware unavailable today"
                  className="w-full px-3 py-2 rounded-xl border border-[#D4D0C7] text-sm focus:outline-none focus:border-[#14171A]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setManualOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#D4D0C7] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#14171A] text-white text-xs font-semibold cursor-pointer"
                >
                  Submit Check-In
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
