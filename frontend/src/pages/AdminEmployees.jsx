import { useEffect, useRef, useState } from 'react';
import {
  UserPlus,
  Search,
  Camera,
  Trash2,
  Power,
  X,
  Upload,
  CheckCircle2,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

export default function AdminEmployees() {
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [enrollTarget, setEnrollTarget] = useState(null);
  const [toast, setToast] = useState(null);

  // Create form state
  const [form, setForm] = useState({
    employeeId: '',
    name: '',
    email: '',
    password: '',
    department: 'Engineering',
    designation: '',
    role: 'employee',
  });

  // Face enrollment state
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [capturedFrames, setCapturedFrames] = useState([]);
  const [enrolling, setEnrolling] = useState(false);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const fetchEmployees = async (q = search) => {
    setLoading(true);
    try {
      const res = await api.get('/employees', { params: { search: q } });
      setEmployees(res.data.employees);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees('');
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/employees', form);
      setCreateOpen(false);
      setForm({
        employeeId: '',
        name: '',
        email: '',
        password: '',
        department: 'Engineering',
        designation: '',
        role: 'employee',
      });
      showToast('success', 'Employee registered successfully.');
      fetchEmployees();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Registration failed.');
    }
  };

  const toggleActive = async (emp) => {
    try {
      await api.put(`/employees/${emp._id}`, { isActive: !emp.isActive });
      showToast('success', `${emp.name} ${!emp.isActive ? 'activated' : 'deactivated'}.`);
      fetchEmployees();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Update failed.');
    }
  };

  const deleteFaceTemplates = async (emp) => {
    try {
      await api.delete(`/employees/${emp._id}/face`);
      showToast('success', `Biometric templates deleted for ${emp.name}.`);
      fetchEmployees();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Delete failed.');
    }
  };

  // Enrollment Camera Controls
  const openEnrollModal = async (emp) => {
    setEnrollTarget(emp);
    setCapturedFrames([]);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }, 100);
    } catch {
      // Admin can still upload images if no webcam is attached
    }
  };

  const closeEnrollModal = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setEnrollTarget(null);
    setCapturedFrames([]);
  };

  const captureSample = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedFrames((prev) => [...prev.slice(-4), dataUrl]);
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCapturedFrames((prev) => [...prev.slice(-4), reader.result]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const submitEnrollment = async () => {
    if (!enrollTarget || capturedFrames.length === 0) return;
    setEnrolling(true);
    try {
      const res = await api.post(`/employees/${enrollTarget._id}/enroll-face`, {
        frames: capturedFrames,
        biometricConsent: true,
      });
      showToast('success', res.data.message);
      closeEnrollModal();
      fetchEmployees();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Face enrollment failed.');
    } finally {
      setEnrolling(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {toast && (
          <div
            className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between ${
              toast.type === 'success'
                ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#14532D]'
                : 'bg-[#FEE2E2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            <span>{toast.text}</span>
            <button onClick={() => setToast(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Employees & Face Enrollment</h1>
            <p className="text-sm text-[#52525B] mt-0.5">
              Register staff, manage account status, and enroll encrypted SFace templates.
            </p>
          </div>
          <button
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#14171A] hover:bg-[#27272A] text-white text-sm font-semibold flex items-center gap-2 self-start cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Register Employee</span>
          </button>
        </div>

        {/* Search */}
        <div className="bg-white rounded-xl border border-[#E6E3DC] p-3 flex items-center gap-3">
          <Search className="w-4 h-4 text-[#71717A] ml-2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              fetchEmployees(e.target.value);
            }}
            placeholder="Search by employee name, ID, or email..."
            className="flex-1 text-sm bg-transparent focus:outline-none"
          />
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#71717A]">Loading employees...</div>
          ) : !employees.length ? (
            <div className="p-10 text-center text-sm text-[#71717A]">No employees found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FBFBF9] border-b border-[#E6E3DC] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                    <th className="py-3 px-6">Employee</th>
                    <th className="py-3 px-6">Department</th>
                    <th className="py-3 px-6">Face Templates</th>
                    <th className="py-3 px-6">Status</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E3DC] text-sm">
                  {employees.map((emp) => (
                    <tr key={emp._id} className="hover:bg-[#FBFBF9]">
                      <td className="py-3.5 px-6">
                        <p className="font-semibold text-[#14171A]">{emp.name}</p>
                        <p className="text-xs font-mono text-[#71717A]">
                          {emp.employeeId} · {emp.email}
                        </p>
                      </td>
                      <td className="py-3.5 px-6">
                        <p className="text-sm">{emp.department}</p>
                        <p className="text-xs text-[#71717A]">{emp.designation}</p>
                      </td>
                      <td className="py-3.5 px-6">
                        {emp.faceTemplateCount > 0 ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#DCFCE7] text-[#14532D] text-xs font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {emp.faceTemplateCount} Enrolled
                          </span>
                        ) : (
                          <span className="inline-flex px-2.5 py-1 rounded-md bg-[#FEF3C7] text-[#92400E] text-xs font-semibold">
                            Not Enrolled
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-6">
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                            emp.isActive
                              ? 'bg-[#F4F4F5] text-[#14171A]'
                              : 'bg-[#FEE2E2] text-[#991B1B]'
                          }`}
                        >
                          {emp.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openEnrollModal(emp)}
                            className="px-3 py-1.5 rounded-lg bg-[#14171A] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#27272A] cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>{emp.faceTemplateCount > 0 ? 'Re-Enroll' : 'Enroll Face'}</span>
                          </button>
                          {emp.faceTemplateCount > 0 && (
                            <button
                              onClick={() => deleteFaceTemplates(emp)}
                              title="Delete biometric templates"
                              className="p-1.5 rounded-lg border border-[#E6E3DC] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => toggleActive(emp)}
                            title={emp.isActive ? 'Deactivate' : 'Activate'}
                            className="p-1.5 rounded-lg border border-[#E6E3DC] text-[#52525B] hover:bg-[#F7F6F2] cursor-pointer"
                          >
                            <Power className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Register Employee Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-[#E6E3DC] p-6 shadow-xl animate-modal-in">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Register New Employee</h2>
              <button onClick={() => setCreateOpen(false)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1">
                    Employee ID
                  </label>
                  <input
                    required
                    value={form.employeeId}
                    onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                    placeholder="NF-ENG-105"
                    className="w-full px-3 py-2 rounded-xl border border-[#D4D0C7] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1">
                    Full Name
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Priya Sharma"
                    className="w-full px-3 py-2 rounded-xl border border-[#D4D0C7] text-sm"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="priya@nexaface.io"
                    className="w-full px-3 py-2 rounded-xl border border-[#D4D0C7] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1">
                    Temporary Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Min 6 chars"
                    className="w-full px-3 py-2 rounded-xl border border-[#D4D0C7] text-sm"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1">
                    Department
                  </label>
                  <input
                    required
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#D4D0C7] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1">
                    Designation
                  </label>
                  <input
                    required
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                    placeholder="Software Engineer"
                    className="w-full px-3 py-2 rounded-xl border border-[#D4D0C7] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#52525B] mb-1">
                    Role
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#D4D0C7] text-sm bg-white"
                  >
                    <option value="employee">Employee</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#D4D0C7] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#14171A] text-white text-xs font-semibold cursor-pointer"
                >
                  Create Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Face Enrollment Modal */}
      {enrollTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden shadow-2xl animate-modal-in">
            <div className="px-6 py-4 bg-[#14171A] text-white flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold">
                  Enroll Face Templates — {enrollTarget.name}
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  Capture 3–5 clear samples (frontal, slight left, slight right) for reliable 1:1 matching.
                </p>
              </div>
              <button onClick={closeEnrollModal} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="aspect-[16/10] bg-[#0D1013] rounded-xl overflow-hidden relative">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                <canvas ref={canvasRef} className="hidden" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={captureSample}
                    className="px-4 py-2 rounded-xl bg-[#14171A] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Capture Sample ({capturedFrames.length}/5)
                  </button>
                  <label className="px-4 py-2 rounded-xl border border-[#D4D0C7] text-xs font-semibold flex items-center gap-2 cursor-pointer hover:bg-[#F7F6F2]">
                    <Upload className="w-4 h-4" />
                    Upload Photos
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={capturedFrames.length === 0 || enrolling}
                  onClick={submitEnrollment}
                  className="px-5 py-2 rounded-xl bg-[#0F5132] hover:bg-[#15803D] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {enrolling ? 'Extracting SFace Embeddings...' : 'Save Encrypted Templates'}
                </button>
              </div>

              {capturedFrames.length > 0 && (
                <div className="flex items-center gap-2 pt-1 overflow-x-auto">
                  {capturedFrames.map((src, i) => (
                    <div key={i} className="relative w-20 h-16 rounded-lg overflow-hidden border border-[#E6E3DC] shrink-0">
                      <img src={src} alt={`Sample ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setCapturedFrames((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
