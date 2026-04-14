import { useState, useEffect } from 'react';
import { Users, Calendar, CheckCircle2, LogOut, GraduationCap, Briefcase } from 'lucide-react';
import { getAttendanceStats } from '@/lib/supabaseStore';
import { supabase } from '@/integrations/supabase/client';

export function DashboardStats() {
  const [stats, setStats] = useState({
    totalStudents: 0,
    todayPresent: 0,
    totalRecords: 0,
    uniqueDays: 0,
    todayCheckedOut: 0,
    totalTeachers: 0,
    totalStaff: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [attendanceData, teacherResult, staffResult] = await Promise.all([
          getAttendanceStats(),
          supabase.from('teachers').select('*', { count: 'exact', head: true }),
          supabase.from('staff').select('*', { count: 'exact', head: true }),
        ]);
        setStats({
          ...attendanceData,
          totalTeachers: teacherResult.count || 0,
          totalStaff: staffResult.count || 0,
        });
      } catch (error) {
        console.error('Error loading stats:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadStats();
    const interval = setInterval(loadStats, 5000);
    return () => clearInterval(interval);
  }, []);

  const statCards = [
    { title: 'Total Students', value: stats.totalStudents, icon: Users, accent: 'bg-blue-50 text-blue-600' },
    { title: 'Checked In Today', value: stats.todayPresent, icon: CheckCircle2, accent: 'bg-emerald-50 text-emerald-600' },
    { title: 'Checked Out Today', value: stats.todayCheckedOut, icon: LogOut, accent: 'bg-orange-50 text-orange-600' },
    { title: 'Total Faculty', value: stats.totalTeachers, icon: GraduationCap, accent: 'bg-purple-50 text-purple-600' },
    { title: 'Total Staff', value: stats.totalStaff, icon: Briefcase, accent: 'bg-amber-50 text-amber-600' },
    { title: 'Total Records', value: stats.totalRecords, icon: Calendar, accent: 'bg-foreground/5 text-foreground/70' },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {statCards.map((stat) => (
        <div key={stat.title} className="stat-card">
          <div className="flex items-center justify-between mb-3">
            <div className={`w-10 h-10 rounded-xl ${stat.accent} flex items-center justify-center`}>
              <stat.icon className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-semibold tracking-tight">
            {isLoading ? '—' : stat.value}
          </p>
          <p className="text-sm text-muted-foreground mt-1">{stat.title}</p>
        </div>
      ))}
    </div>
  );
}
