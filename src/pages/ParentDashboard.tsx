import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from '@/hooks/use-toast';
import {
  LogOut, Bell, ChevronRight, CheckCircle2, XCircle, Clock,
  Calendar, MapPin, Shield, Download, Share2, Info, Home, User,
} from 'lucide-react';

interface LinkedStudent {
  id: string;
  name: string;
  classId: string;
  rollNumber: number;
  course: string;
}

interface ParentAttendanceRecord {
  id: string;
  date: string;
  timestamp: string;
  faceImageUrl?: string | null;
  studentName: string;
  rollNumber: number;
}

export default function ParentDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<LinkedStudent | null>(null);
  const [records, setRecords] = useState<ParentAttendanceRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'home' | 'profile'>('home');
  const [sheetRecord, setSheetRecord] = useState<ParentAttendanceRecord | null>(null);
  const [userEmail, setUserEmail] = useState('');

  // Fetch linked student and attendance
  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { navigate('/parent'); return; }
    setUserEmail(user.email || '');

    // Find student linked to parent email
    const { data: students } = await supabase
      .from('students')
      .select('*')
      .eq('parent_email', user.email)
      .limit(1);

    if (!students || students.length === 0) {
      setLoading(false);
      return;
    }

    const s = students[0];
    setStudent({
      id: s.id,
      name: s.name,
      classId: s.class_id,
      rollNumber: s.roll_number,
      course: s.course,
    });

    // Fetch attendance records
    const { data: attendance } = await supabase
      .from('attendance_records')
      .select('*')
      .eq('student_id', s.id)
      .order('date', { ascending: false })
      .limit(30);

    setRecords(
      (attendance || []).map((r) => ({
        id: r.id,
        date: r.date,
        timestamp: r.timestamp,
        faceImageUrl: r.face_image_url,
        studentName: r.student_name,
        rollNumber: r.roll_number,
      }))
    );
    setLoading(false);
  }, [navigate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Real-time subscription
  useEffect(() => {
    if (!student) return;

    const channel = supabase
      .channel('parent-attendance-live')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'attendance_records',
          filter: `student_id=eq.${student.id}`,
        },
        (payload) => {
          const r = payload.new as any;
          const newRecord: ParentAttendanceRecord = {
            id: r.id,
            date: r.date,
            timestamp: r.timestamp,
            faceImageUrl: r.face_image_url,
            studentName: r.student_name,
            rollNumber: r.roll_number,
          };
          setRecords((prev) => [newRecord, ...prev]);
          toast({
            title: '✅ Attendance Marked!',
            description: `${r.student_name} marked present at ${new Date(r.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`,
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'attendance_records',
          filter: `student_id=eq.${student.id}`,
        },
        (payload) => {
          const r = payload.new as any;
          // Update the record in-place when face_image_url arrives
          setRecords((prev) =>
            prev.map((rec) =>
              rec.id === r.id
                ? { ...rec, faceImageUrl: r.face_image_url }
                : rec
            )
          );
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [student]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate('/parent');
  };

  const today = new Date().toISOString().split('T')[0];
  const todayRecord = records.find((r) => r.date === today);
  const isPresent = !!todayRecord;
  const entryTime = todayRecord
    ? new Date(todayRecord.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : null;

  // Weekly data (last 7 days)
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dateKey = d.toISOString().split('T')[0];
    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' }).charAt(0);
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    const record = records.find((r) => r.date === dateKey);
    return { dateKey, dayName, isWeekend, present: !!record };
  });

  const presentCount = last7Days.filter((d) => d.present && !d.isWeekend).length;
  const workDays = last7Days.filter((d) => !d.isWeekend).length;
  const weeklyPercentage = workDays > 0 ? Math.round((presentCount / workDays) * 100) : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex justify-center">
        <div className="w-full max-w-[420px] bg-white min-h-screen shadow-2xl p-5 space-y-4 pt-16">
          <div className="h-56 w-full bg-neutral-100 rounded-[36px] animate-pulse" />
          <div className="h-20 w-full bg-neutral-100 rounded-[28px] animate-pulse" />
          <div className="h-40 w-full bg-neutral-100 rounded-[28px] animate-pulse" />
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="min-h-screen bg-neutral-50 flex justify-center items-center p-4">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-3xl bg-neutral-900 mx-auto flex items-center justify-center mb-4">
            <Info className="w-7 h-7 text-white" />
          </div>
          <h2 className="text-xl font-bold text-neutral-900 mb-2">No Student Linked</h2>
          <p className="text-neutral-500 text-sm mb-6">
            No student is linked to your email ({userEmail}). Please ensure your email was registered as the parent email during student registration.
          </p>
          <button
            onClick={handleSignOut}
            className="px-6 py-3 rounded-2xl bg-neutral-900 text-white font-semibold text-sm"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 flex justify-center">
      <div className="w-full max-w-[420px] bg-white min-h-screen relative shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <header className="flex-none bg-white/90 backdrop-blur-md z-30 px-5 pt-6 pb-4 flex justify-between items-center border-b border-neutral-100/50 sticky top-0">
          <div className="flex items-center gap-3" onClick={() => setActiveTab('profile')}>
            <div className="h-11 w-11 rounded-full overflow-hidden border-2 border-neutral-200 ring-2 ring-neutral-50 bg-neutral-100 flex items-center justify-center">
              <User className="w-5 h-5 text-neutral-400" />
            </div>
            <div className="flex flex-col cursor-pointer">
              <span className="text-[10px] text-neutral-400 font-semibold tracking-wider uppercase">Welcome Parent</span>
              <h1 className="text-base font-semibold tracking-tight leading-none text-neutral-900 mt-0.5">{student.name}</h1>
            </div>
          </div>
          <button className="relative h-11 w-11 flex items-center justify-center rounded-full bg-neutral-50 border border-neutral-100 text-neutral-600 shadow-sm active:scale-95 transition-transform">
            <Bell className="w-5 h-5" />
          </button>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto relative bg-neutral-50/50" style={{ scrollbarWidth: 'none' }}>
          {activeTab === 'home' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col gap-6 pt-6 pb-28"
            >
              {/* Hero Status Card */}
              <section className="px-5">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-neutral-900 rounded-[36px] p-6 text-white shadow-xl shadow-neutral-900/10 relative overflow-hidden cursor-pointer active:scale-[0.98] transition-transform"
                  onClick={() => todayRecord && setSheetRecord(todayRecord)}
                >
                  <div className="absolute -top-20 -right-20 w-64 h-64 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />
                  <div className="relative z-10 flex flex-col justify-between min-h-[180px]">
                    <div className="flex justify-between items-start">
                      <div className={`backdrop-blur-md px-4 py-2 rounded-full border border-white/10 flex items-center gap-2 w-fit ${isPresent ? 'bg-emerald-500/20' : 'bg-white/10'}`}>
                        <div className={`w-2 h-2 rounded-full ${isPresent ? 'bg-emerald-400 animate-pulse' : 'bg-neutral-500'}`} />
                        <span className="text-[11px] font-medium tracking-wide text-emerald-50 uppercase">
                          {isPresent ? 'Live Status' : 'Waiting'}
                        </span>
                      </div>
                      <span className="text-neutral-400 text-xs font-medium bg-white/5 px-3 py-1 rounded-full">
                        {new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'long' })}
                      </span>
                    </div>

                    <div className="mt-4">
                      <h2 className="text-4xl font-medium tracking-tighter text-white mb-1">
                        {isPresent ? 'Present' : 'Absent'}
                      </h2>
                      <div className="flex items-center gap-2 text-neutral-300">
                        {isPresent ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            <span className="text-sm font-medium">
                              Checked in at <span className="text-white font-semibold">{entryTime}</span>
                            </span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-4 h-4 text-neutral-500" />
                            <span className="text-sm font-medium">No check-in recorded yet</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 flex items-center gap-3">
                      {todayRecord?.faceImageUrl && (
                        <div className="h-9 w-9 rounded-full border-2 border-white/20 overflow-hidden ring-1 ring-white/10">
                          <img src={todayRecord.faceImageUrl} alt="" className="h-full w-full object-cover" />
                        </div>
                      )}
                      <span className="text-xs text-neutral-400">
                        {isPresent ? 'Verified by Face ID' : 'Waiting for attendance'}
                      </span>
                      {isPresent && <ChevronRight className="w-4 h-4 ml-auto text-neutral-500" />}
                    </div>
                  </div>
                </motion.div>
              </section>

              {/* Weekly Overview */}
              <section className="px-5">
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                  <div className="flex items-center justify-between mb-3 px-1">
                    <h3 className="text-sm font-semibold text-neutral-900">Last 7 Days</h3>
                    <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
                      {weeklyPercentage}% Attendance
                    </span>
                  </div>
                  <div className="bg-white p-5 rounded-[28px] border border-neutral-100 shadow-sm flex justify-between items-center">
                    {last7Days.map((day, i) => {
                      if (day.isWeekend) return (
                        <div key={i} className="flex flex-col items-center gap-1.5">
                          <div className="w-9 h-9 rounded-full bg-neutral-50 flex items-center justify-center text-neutral-300">
                            <span className="text-xs">—</span>
                          </div>
                          <span className="text-[9px] font-bold text-neutral-300 uppercase">{day.dayName}</span>
                        </div>
                      );
                      return (
                        <div key={i} className="flex flex-col items-center gap-1.5 group">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform group-hover:scale-110 shadow-sm ${
                            day.present
                              ? 'bg-emerald-100 text-emerald-600'
                              : 'bg-rose-100 text-rose-600'
                          }`}>
                            {day.present ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                          </div>
                          <span className="text-[9px] font-bold text-neutral-400 uppercase">{day.dayName}</span>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              </section>

              {/* Attendance History Feed */}
              <section className="px-5 pb-6">
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                  <div className="flex items-center justify-between mb-4 px-1 mt-2">
                    <h3 className="text-sm font-semibold text-neutral-900">Attendance History</h3>
                  </div>
                  <div className="space-y-3">
                    {records.map((record) => {
                      const d = new Date(record.date + 'T00:00:00');
                      const month = d.toLocaleDateString('en-US', { month: 'short' });
                      const dayNum = d.getDate();
                      const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
                      const time = new Date(record.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

                      return (
                        <div
                          key={record.id}
                          onClick={() => setSheetRecord(record)}
                          className="flex items-center w-full group active:opacity-60 transition-opacity cursor-pointer py-2"
                        >
                          <div className="flex flex-col items-center justify-center w-14 flex-none pr-2">
                            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">{month}</span>
                            <span className="text-xl font-bold text-neutral-900 leading-none my-0.5">{dayNum}</span>
                            <span className="text-[10px] font-medium text-neutral-400">{weekday}</span>
                          </div>
                          <div className="flex-1 bg-white border border-neutral-100 rounded-[24px] p-3.5 pl-5 flex items-center justify-between shadow-sm relative overflow-hidden">
                            <div className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-emerald-500" />
                            <div className="flex flex-col gap-1">
                              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full border text-emerald-600 bg-emerald-50 border-emerald-100 flex items-center gap-1 w-fit">
                                <CheckCircle2 className="w-3 h-3" /> Present
                              </span>
                              <span className="text-sm font-semibold text-neutral-900 mt-0.5">In at {time}</span>
                            </div>
                            <div className="flex items-center">
                              {record.faceImageUrl && (
                                <div className="h-12 w-12 rounded-2xl bg-neutral-200 flex-none overflow-hidden ml-3 border border-neutral-100 shadow-sm">
                                  <img src={record.faceImageUrl} alt="" className="h-full w-full object-cover" />
                                </div>
                              )}
                              <ChevronRight className="w-4 h-4 text-neutral-300 ml-3" />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {records.length === 0 && (
                      <div className="text-center py-12 text-neutral-400 text-sm">
                        No attendance records found yet.
                      </div>
                    )}
                  </div>
                </motion.div>
              </section>
            </motion.div>
          )}

          {activeTab === 'profile' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="pb-24 pt-10 px-6"
            >
              <div className="bg-white rounded-[32px] p-8 shadow-sm border border-neutral-100 text-center mb-6">
                <div className="h-24 w-24 mx-auto rounded-full overflow-hidden border-4 border-neutral-50 mb-4 shadow-inner ring-2 ring-neutral-100 bg-neutral-100 flex items-center justify-center">
                  <User className="w-10 h-10 text-neutral-300" />
                </div>
                <h2 className="text-xl font-bold tracking-tight text-neutral-900">{student.name}</h2>
                <div className="flex items-center justify-center gap-2 mt-2">
                  <span className="text-xs text-neutral-500 bg-neutral-50 border border-neutral-100 px-3 py-1 rounded-full">
                    {student.classId}
                  </span>
                  <span className="text-xs text-neutral-500 bg-neutral-50 border border-neutral-100 px-3 py-1 rounded-full">
                    Roll #{student.rollNumber}
                  </span>
                </div>
                <p className="text-xs text-neutral-400 mt-3">{userEmail}</p>
              </div>
              <button
                onClick={handleSignOut}
                className="w-full py-4 rounded-2xl bg-white border border-neutral-200 text-rose-500 font-semibold text-sm mb-4 shadow-sm active:scale-[0.98] transition-transform"
              >
                <span className="flex items-center justify-center gap-2">
                  <LogOut className="w-4 h-4" /> Sign Out
                </span>
              </button>
            </motion.div>
          )}
        </div>

        {/* Bottom Navigation */}
        <nav className="flex-none bg-white border-t border-neutral-100 z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.02)] px-6 pt-2 pb-4">
          <div className="bg-neutral-100 rounded-full p-1 flex items-center max-w-[280px] mx-auto h-14">
            <button
              onClick={() => setActiveTab('home')}
              className={`flex-1 flex flex-col items-center justify-center gap-1 rounded-full h-full transition-all ${
                activeTab === 'home' ? 'text-neutral-900 bg-white shadow-sm' : 'text-neutral-400'
              }`}
            >
              <Home className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-wide">Daily</span>
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              className={`flex-1 flex flex-col items-center justify-center gap-1 rounded-full h-full transition-all ${
                activeTab === 'profile' ? 'text-neutral-900 bg-white shadow-sm' : 'text-neutral-400'
              }`}
            >
              <User className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-wide">Profile</span>
            </button>
          </div>
        </nav>

        {/* Detail Bottom Sheet */}
        <AnimatePresence>
          {sheetRecord && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 flex items-end justify-center"
            >
              <div
                className="absolute inset-0 bg-neutral-900/60 backdrop-blur-sm"
                onClick={() => setSheetRecord(null)}
              />
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                className="bg-white w-full rounded-t-[40px] p-1 shadow-2xl overflow-hidden relative max-h-[92vh] flex flex-col"
              >
                <div className="w-full flex justify-center pt-4 pb-2 cursor-pointer" onClick={() => setSheetRecord(null)}>
                  <div className="w-14 h-1.5 rounded-full bg-neutral-200/80" />
                </div>

                <div className="p-6 overflow-y-auto flex-1">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h2 className="text-2xl font-bold text-neutral-900 tracking-tight">
                        {new Date(sheetRecord.date + 'T00:00:00').toLocaleDateString('en-US', {
                          weekday: 'short', day: 'numeric', month: 'short',
                        })}
                      </h2>
                      <p className="text-neutral-500 text-sm mt-1">Daily Attendance Record</p>
                    </div>
                    <span className="bg-emerald-100 text-emerald-700 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wide flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Present
                    </span>
                  </div>

                  <div className="w-full h-px bg-neutral-100 my-4" />

                  {/* Face image */}
                  {sheetRecord.faceImageUrl ? (
                    <div className="relative h-64 w-full rounded-[32px] overflow-hidden mb-6 bg-neutral-100 shadow-lg">
                      <img src={sheetRecord.faceImageUrl} alt="" className="h-full w-full object-cover" />
                      <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md p-3 rounded-2xl border border-white/50 shadow-sm flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="bg-emerald-100 text-emerald-600 p-2 rounded-full flex">
                            <Shield className="w-4 h-4" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[10px] text-neutral-500 uppercase font-bold tracking-wider">Face Match</span>
                            <span className="text-xs font-bold text-neutral-900">Verified ✓</span>
                          </div>
                        </div>
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      </div>
                    </div>
                  ) : (
                    <div className="h-48 w-full rounded-[32px] bg-neutral-100 border border-neutral-200 flex flex-col items-center justify-center text-neutral-400 mb-6">
                      <Calendar className="w-10 h-10 mb-2" />
                      <span className="text-sm font-semibold">No photo captured</span>
                    </div>
                  )}

                  {/* Info tiles */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-neutral-50 p-4 rounded-[20px] border border-neutral-100">
                      <Clock className="w-5 h-5 text-neutral-400 mb-1" />
                      <div className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider">Entry Time</div>
                      <div className="text-lg font-semibold text-neutral-900">
                        {new Date(sheetRecord.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <div className="bg-neutral-50 p-4 rounded-[20px] border border-neutral-100">
                      <MapPin className="w-5 h-5 text-neutral-400 mb-1" />
                      <div className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider">Location</div>
                      <div className="text-lg font-semibold text-neutral-900">Main Gate</div>
                    </div>
                  </div>

                  <div className="mt-4 bg-blue-50 p-4 rounded-[20px] border border-blue-100 flex gap-3 items-start">
                    <Info className="w-5 h-5 text-blue-500 flex-none mt-0.5" />
                    <p className="text-xs text-blue-900 leading-relaxed">
                      This record was automatically generated by the biometric system at school entry. For corrections, please contact administration.
                    </p>
                  </div>
                </div>

                {/* Sheet actions */}
                <div className="p-5 pt-2 bg-white border-t border-neutral-100 grid grid-cols-2 gap-3">
                  <button className="flex items-center justify-center gap-2 py-4 rounded-full bg-neutral-100 text-neutral-900 text-sm font-semibold active:scale-95 transition-transform">
                    <Download className="w-4 h-4" /> Download
                  </button>
                  <button className="flex items-center justify-center gap-2 py-4 rounded-full bg-neutral-900 text-white text-sm font-semibold active:scale-95 transition-transform shadow-lg shadow-neutral-900/20">
                    <Share2 className="w-4 h-4" /> Share
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
