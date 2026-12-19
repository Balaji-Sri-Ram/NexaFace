import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanFace, Lock, Mail, ArrowRight, ShieldCheck } from 'lucide-react';
import { Lottie } from 'lottie-react';
import faceLoginAnim from '../assets/face-login.json';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden grid lg:grid-cols-12 bg-[#F7F6F2]">
      {/* Left Dark Obsidian Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#14171A] text-white p-10 xl:p-12 flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-[#0F5132] flex items-center justify-center">
              <ScanFace className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">NexaFace</h1>
              <p className="text-xs text-[#A1A1AA] uppercase tracking-widest">Enterprise HRMS</p>
            </div>
          </div>

          <h2 className="text-3xl font-semibold tracking-tight leading-snug max-w-md">
            Precision biometric attendance, built on privacy-first AI.
          </h2>
          <p className="text-sm text-[#A1A1AA] mt-4 max-w-md leading-relaxed">
            Strict 1:1 facial verification powered by open-source YuNet & SFace models. Encrypted
            templates, forward-facing detection, and complete auditability.
          </p>
        </div>

        {/* Clean Floating Biometric Animation */}
        <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center">
          <Lottie
            src={faceLoginAnim}
            loop
            autoplay
            className="w-full max-w-[235px] xl:max-w-[265px] h-44 xl:h-52"
          />
        </div>

        <div className="relative z-10 space-y-3 border-t border-white/10 pt-5">
          <div className="flex items-center gap-2.5 text-xs text-[#D4D4D8]">
            <ShieldCheck className="w-4 h-4 text-[#4ADE80]" />
            <span>AES-256-GCM encrypted biometric embeddings</span>
          </div>
          <p className="text-[11px] text-[#71717A]">
            © {new Date().getFullYear()} NexaFace Attendance Systems. Open-Source Architecture.
          </p>
        </div>
      </div>

      {/* Right Light Formal Login Form */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6E3DC] shadow-sm p-8 sm:p-10 animate-fade-up">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-lg bg-[#0F5132] flex items-center justify-center text-white">
              <ScanFace className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">NexaFace</span>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-[#14171A]">Sign in to your account</h2>
          <p className="text-sm text-[#52525B] mt-1.5">
            Enter your corporate email and password to access attendance.
          </p>

          {error && (
            <div className="mt-5 px-4 py-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-sm text-[#991B1B] font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#3F3F46] mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4D0C7] bg-[#FBFBF9] text-sm text-[#14171A] focus:outline-none focus:border-[#14171A] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#3F3F46] mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4D0C7] bg-[#FBFBF9] text-sm text-[#14171A] focus:outline-none focus:border-[#14171A] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-[#14171A] hover:bg-[#27272A] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <span>Signing in...</span>
              ) : (
                <>
                  <span>Continue to Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#E6E3DC] text-xs text-[#52525B] space-y-1">
            <p className="font-semibold text-[#14171A]">Seeded Demo Accounts</p>
            <p className="font-mono">Admin: admin@nexaface.io / Admin@123</p>
            <p className="font-mono">Employee: arjun@nexaface.io / Employee@123</p>
          </div>
        </div>
      </div>
    </div>
  );
}
