import { useEffect, useState } from 'react';
import { Users, UserCheck, UserX, Clock, ShieldAlert } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  const stats = data?.stats || {};

  const kpis = [
    { label: 'Total Active Staff', value: stats.activeEmployees ?? 0, icon: Users, tone: 'text-[#14171A]' },
    { label: 'Present Today', value: stats.presentToday ?? 0, icon: UserCheck, tone: 'text-[#0F5132]' },
    { label: 'Absent Today', value: stats.absentToday ?? 0, icon: UserX, tone: 'text-[#991B1B]' },
    { label: 'Late Check-Ins', value: stats.lateToday ?? 0, icon: Clock, tone: 'text-[#B45309]' },
    {
      label: 'Verification Failures (24h)',
      value: stats.verificationFailures24h ?? 0,
      icon: ShieldAlert,
      tone: 'text-[#991B1B]',
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Administration Overview</h1>
            <p className="text-sm text-[#52525B] mt-0.5">
              Live attendance summary for <span className="font-mono">{data?.date || '—'}</span> (
              {data?.timezone || 'UTC'})
            </p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className="bg-white rounded-xl border border-[#E6E3DC] p-5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-[#52525B] mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider">{k.label}</span>
                  <Icon className={`w-4 h-4 ${k.tone}`} />
                </div>
                <p className={`text-3xl font-bold font-mono ${k.tone}`}>
                  {loading ? '—' : k.value}
                </p>
              </div>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Today's Check-ins */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E6E3DC] flex items-center justify-between">
              <h2 className="text-base font-semibold">Today&apos;s Verified Check-Ins</h2>
              <span className="text-xs font-mono text-[#71717A]">
                {data?.todayAttendance?.length || 0} records
              </span>
            </div>
            {!data?.todayAttendance?.length ? (
              <div className="p-10 text-center text-sm text-[#71717A]">
                No employees have checked in yet today.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FBFBF9] border-b border-[#E6E3DC] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                      <th className="py-3 px-6">Employee</th>
                      <th className="py-3 px-6">Department</th>
                      <th className="py-3 px-6">Time</th>
                      <th className="py-3 px-6">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E3DC] text-sm">
                    {data.todayAttendance.map((rec) => (
                      <tr key={rec._id}>
                        <td className="py-3 px-6">
                          <p className="font-medium">{rec.employee?.name || rec.employeeId}</p>
                          <p className="text-xs font-mono text-[#71717A]">{rec.employeeId}</p>
                        </td>
                        <td className="py-3 px-6 text-xs text-[#52525B]">
                          {rec.employee?.department || '—'}
                        </td>
                        <td className="py-3 px-6 font-mono text-xs">
                          {new Date(rec.checkIn).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 px-6">
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                              rec.status === 'Present'
                                ? 'bg-[#DCFCE7] text-[#14532D]'
                                : 'bg-[#FEF3C7] text-[#92400E]'
                            }`}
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

          {/* Verification Failure Statistics */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-[#E6E3DC] p-6">
            <h2 className="text-base font-semibold mb-1">Verification Failure Reasons</h2>
            <p className="text-xs text-[#71717A] mb-4">Last 7 days (1:1 AI checks)</p>
            {!data?.failureBreakdown?.length ? (
              <div className="py-8 text-center text-xs text-[#71717A]">
                No verification failures recorded in the past 7 days.
              </div>
            ) : (
              <div className="space-y-3">
                {data.failureBreakdown.map((item, i) => (
                  <div key={i} className="p-3 rounded-xl bg-[#FBFBF9] border border-[#E6E3DC]">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-[#14171A] truncate pr-2">
                        {item._id || 'Unknown reason'}
                      </span>
                      <span className="font-mono font-bold text-[#991B1B]">{item.count}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
