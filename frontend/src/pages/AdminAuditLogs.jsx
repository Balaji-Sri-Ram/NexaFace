import { useEffect, useState } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/audit-logs')
      .then((res) => setLogs(res.data.logs))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Security & Verification Audit Logs</h1>
          <p className="text-sm text-[#52525B] mt-0.5">
            Immutable trail of authentication, biometric enrollment, and 1:1 verification attempts.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#71717A]">Loading audit trail...</div>
          ) : !logs.length ? (
            <div className="p-10 text-center text-sm text-[#71717A]">No audit events recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FBFBF9] border-b border-[#E6E3DC] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                    <th className="py-3 px-6">Timestamp</th>
                    <th className="py-3 px-6">Action</th>
                    <th className="py-3 px-6">Actor</th>
                    <th className="py-3 px-6">Outcome</th>
                    <th className="py-3 px-6">Similarity</th>
                    <th className="py-3 px-6">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E3DC] text-xs">
                  {logs.map((log) => (
                    <tr key={log._id} className="hover:bg-[#FBFBF9]">
                      <td className="py-3 px-6 font-mono text-[#52525B]">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-6 font-mono font-semibold">{log.action}</td>
                      <td className="py-3 px-6 font-mono">{log.employeeId || log.email || '—'}</td>
                      <td className="py-3 px-6">
                        <span
                          className={`px-2 py-0.5 rounded font-semibold ${
                            log.status === 'SUCCESS'
                              ? 'bg-[#DCFCE7] text-[#14532D]'
                              : 'bg-[#FEE2E2] text-[#991B1B]'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="py-3 px-6 font-mono">
                        {log.similarity != null ? `${(log.similarity * 100).toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-3 px-6 text-[#3F3F46]">{log.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
