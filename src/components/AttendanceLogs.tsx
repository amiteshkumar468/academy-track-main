import { useState, useMemo, useEffect, useCallback } from 'react';
import { Search, Image as ImageIcon, Trash2, Loader2, Download, LogIn, LogOut, Users, GraduationCap, Briefcase } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { getAttendanceRecords, deleteAttendance, AttendanceRecord, getTodayDateKey } from '@/lib/supabaseStore';
import { downloadAttendanceExcel } from '@/lib/exportAttendance';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

function getDuration(checkIn: string, checkOut: string): string {
  const ms = new Date(checkOut).getTime() - new Date(checkIn).getTime();
  if (ms < 0) return '—';
  const hours = Math.floor(ms / 3600000);
  const mins = Math.floor((ms % 3600000) / 60000);
  return `${hours}h ${mins}m`;
}

const ROLE_TABS = [
  { key: 'student', label: 'Students', icon: Users },
  { key: 'teacher', label: 'Teachers', icon: GraduationCap },
  { key: 'staff', label: 'Staff', icon: Briefcase },
] as const;

type RoleTab = typeof ROLE_TABS[number]['key'];

export function AttendanceLogs() {
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [activeTab, setActiveTab] = useState<RoleTab>('student');
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingIds, setDeletingIds] = useState<string[]>([]);
  const today = getTodayDateKey();

  const handleDelete = async (id: string) => {
    if (!id || !window.confirm('Delete this attendance record permanently?')) return;
    setDeletingIds((s) => [...s, id]);
    try {
      const success = await deleteAttendance(id);
      if (!success) throw new Error('Delete failed');
      setRecords((prev) => prev.filter((r) => r.id !== id));
      toast.success('Record deleted');
    } catch {
      toast.error('Failed to delete record');
    } finally {
      setDeletingIds((s) => s.filter((x) => x !== id));
    }
  };

  const loadRecords = useCallback(async () => {
    try {
      const data = await getAttendanceRecords(undefined, activeTab);
      setRecords(data);
    } catch (error) {
      console.error('Error loading records:', error);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    setIsLoading(true);
    void loadRecords();

    const interval = window.setInterval(() => {
      void loadRecords();
    }, 2000);

    const handleFocus = () => {
      void loadRecords();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadRecords();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return records.filter((r) => {
      const matchesSearch = !q || r.studentName.toLowerCase().includes(q) || r.course.toLowerCase().includes(q) || r.studentId.toLowerCase().includes(q);
      const matchesDate = !dateFilter || r.date === dateFilter;
      return matchesSearch && matchesDate;
    });
  }, [records, searchQuery, dateFilter]);

  const formatTime = (ts: string | null | undefined) => {
    if (!ts) return '—';
    return new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  const handleDownload = () => {
    if (filteredRecords.length === 0) {
      toast.error('No records to export');
      return;
    }
    downloadAttendanceExcel(filteredRecords, dateFilter || today);
    toast.success('Excel file downloaded');
  };

  const roleCounts = useMemo(() => {
    // We only have the current tab's records; show count for active tab
    return { [activeTab]: filteredRecords.length };
  }, [filteredRecords, activeTab]);

  return (
    <div className="w-full space-y-5">
      {/* Role Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-2xl bg-muted/50 border border-border w-fit">
        {ROLE_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-150',
              activeTab === tab.key
                ? 'bg-foreground text-background shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent'
            )}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            {ROLE_TABS.find((t) => t.key === activeTab)?.label} Attendance
          </h2>
          <p className="text-sm text-muted-foreground">
            {isLoading ? 'Loading...' : `${filteredRecords.length} records`}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleDownload} className="gap-2">
          <Download className="w-4 h-4" />
          Export Excel
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, course, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-10 rounded-xl"
          />
        </div>
        <Input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="h-10 w-full sm:w-auto rounded-xl"
        />
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-hidden overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Name</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider hidden sm:table-cell">
                {activeTab === 'student' ? 'Course' : activeTab === 'teacher' ? 'Subject' : 'Dept / Role'}
              </th>
              {activeTab === 'student' && (
                <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Roll</th>
              )}
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Date</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Check In</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Check Out</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Status</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Duration</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Photo</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={10} className="text-center py-12 text-muted-foreground">
                  {isLoading ? 'Loading records...' : 'No records found'}
                </td>
              </tr>
            ) : (
              filteredRecords.map((record) => (
                <tr key={record.id} className="border-b border-border last:border-0 hover:bg-muted/40 transition-colors">
                  <td className="py-3 px-4 font-medium">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
                        {record.studentName.charAt(0)}
                      </div>
                      <span>{record.studentName}</span>
                    </div>
                    {record.date === today && (
                      <Badge variant="secondary" className="ml-11 mt-0.5 text-[10px] px-1.5 py-0 rounded-md">Today</Badge>
                    )}
                  </td>
                  <td className="py-3 px-4 text-muted-foreground hidden sm:table-cell">{record.course}</td>
                  {activeTab === 'student' && (
                    <td className="py-3 px-4 font-mono text-xs">{record.rollNumber}</td>
                  )}
                  <td className="py-3 px-4 text-muted-foreground">{formatDate(record.date)}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5 text-emerald-600">
                      <LogIn className="w-3.5 h-3.5" />
                      <span className="text-xs font-medium">{formatTime(record.timestamp)}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    {record.checkOutTime ? (
                      <div className="flex items-center gap-1.5 text-orange-600">
                        <LogOut className="w-3.5 h-3.5" />
                        <span className="text-xs font-medium">{formatTime(record.checkOutTime)}</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <Badge
                      variant={record.status === 'checked_out' ? 'outline' : 'default'}
                      className={`text-[10px] px-2 py-0.5 ${
                        record.status === 'checked_out'
                          ? 'border-orange-300 text-orange-700 bg-orange-50'
                          : 'bg-emerald-100 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {record.status === 'checked_out' ? 'Checked Out' : 'Checked In'}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-xs font-mono text-muted-foreground">
                    {record.checkOutTime && record.timestamp
                      ? getDuration(record.timestamp, record.checkOutTime)
                      : record.status === 'checked_in'
                        ? <span className="text-amber-600 font-sans">In progress</span>
                        : '—'}
                  </td>
                  <td className="py-3 px-4">
                    {record.faceImageUrl ? (
                      <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center">
                        <ImageIcon className="w-3.5 h-3.5 text-foreground" />
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                      disabled={deletingIds.includes(record.id)}
                      onClick={() => handleDelete(record.id)}
                    >
                      {deletingIds.includes(record.id) ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
