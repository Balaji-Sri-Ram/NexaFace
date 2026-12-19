import { useEffect, useState } from 'react';
import { Download, Search } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

export default function AdminAttendance() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    date: '',
    department: 'all',
    status: 'all',
    search: '',
  });

  const fetchRecords = async (f = filters) => {
    setLoading(true);
    try {
      const res = await api.get('/admin/attendance', { params: f });
      setRecords(res.data.records);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const handleExportCsv = async () => {
    const res = await api.get('/admin/attendance/export', {
      params: filters,
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `nexaface-attendance-${filters.date || 'all'}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const departments = ['all', 'Engineering', 'Product Design', 'People Operations', 'Operations', 'Finance'];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Attendance History & Logs</h1>
            <p className="text-sm text-[#52525B] mt-0.5">
              Filter organization-wide check-ins by date, department, or employee.
            </p>
          </div>
          <button
            onClick={handleExportCsv}
            className="px-4 py-2.5 rounded-xl bg-[#14171A] hover:bg-[#27272A] text-white text-sm font-semibold flex items-center gap-2 self-start cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl border border-[#E6E3DC] p-4 grid sm:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Name or ID..."
              value={filters.search}
              onChange={(e) => {
                const next = { ...filters, search: e.target.value };
                setFilters(next);
                fetchRecords(next);
              }}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#D4D0C7] text-sm"
            />
          </div>

          <input
            type="date"
            value={filters.date}
            onChange={(e) => {
              const next = { ...filters, date: e.target.value };
              setFilters(next);
              fetchRecords(next);
            }}
            className="px-3 py-2 rounded-lg border border-[#D4D0C7] text-sm font-mono"
          />

          <select
            value={filters.department}
            onChange={(e) => {
              const next = { ...filters, department: e.target.value };
              setFilters(next);
              fetchRecords(next);
            }}
            className="px-3 py-2 rounded-lg border border-[#D4D0C7] text-sm bg-white"
          >
            {departments.map((d) => (
              <option key={d} value={d}>
                {d === 'all' ? 'All Departments' : d}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => {
              const next = { ...filters, status: e.target.value };
              setFilters(next);
              fetchRecords(next);
            }}
            className="px-3 py-2 rounded-lg border border-[#D4D0C7] text-sm bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="Present">Present</option>
            <option value="Late">Late</option>
            <option value="Manual-Pending">Manual-Pending</option>
          </select>
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#71717A]">Loading records...</div>
          ) : !records.length ? (
            <div className="p-10 text-center text-sm text-[#71717A]">
              No matching attendance records found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FBFBF9] border-b border-[#E6E3DC] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                    <th className="py-3 px-6">Employee</th>
                    <th className="py-3 px-6">Department</th>
                    <th className="py-3 px-6">Date</th>
                    <th className="py-3 px-6">Check-In</th>
                    <th className="py-3 px-6">Check-Out</th>
                    <th className="py-3 px-6">Method</th>
                    <th className="py-3 px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E3DC] text-sm">
                  {records.map((r) => (
                    <tr key={r._id} className="hover:bg-[#FBFBF9]">
                      <td className="py-3.5 px-6">
                        <p className="font-medium">{r.employee?.name}</p>
                        <p className="text-xs font-mono text-[#71717A]">{r.employee?.employeeId}</p>
                      </td>
                      <td className="py-3.5 px-6 text-xs text-[#52525B]">{r.employee?.department}</td>
                      <td className="py-3.5 px-6 font-mono text-xs">{r.date}</td>
                      <td className="py-3.5 px-6 font-mono text-xs">
                        {r.checkIn
                          ? new Date(r.checkIn).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                      <td className="py-3.5 px-6 font-mono text-xs">
                        {r.checkOut
                          ? new Date(r.checkOut).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                      <td className="py-3.5 px-6 text-xs capitalize">
                        {r.verificationMethod?.replace('_', ' ')}
                      </td>
                      <td className="py-3.5 px-6">
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                            r.status === 'Present'
                              ? 'bg-[#DCFCE7] text-[#14532D]'
                              : r.status === 'Late'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#F4F4F5] text-[#3F3F46]'
                          }`}
                        >
                          {r.status}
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
    </DashboardLayout>
  );
}
