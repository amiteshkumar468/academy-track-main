import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';

interface StudentRow {
  id: string;
  name: string;
  course: string;
  rollNumber: number;
  classId: string;
}

export async function downloadStudentMonthlyExcel(
  students: StudentRow[],
  label: string
) {
  if (students.length === 0) return;

  // Date range: last 30 days
  const today = new Date();
  const dates: string[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    dates.push(d.toISOString().split('T')[0]);
  }

  const studentIds = students.map(s => s.id);

  // Fetch all attendance records for these students in the date range
  const { data: records } = await supabase
    .from('attendance_records')
    .select('student_id, date')
    .in('student_id', studentIds)
    .gte('date', dates[0])
    .lte('date', dates[dates.length - 1])
    .eq('role', 'student');

  // Build lookup: studentId → Set of dates present
  const presenceMap = new Map<string, Set<string>>();
  (records || []).forEach(r => {
    if (!presenceMap.has(r.student_id)) presenceMap.set(r.student_id, new Set());
    presenceMap.get(r.student_id)!.add(r.date);
  });

  const rows = students.map((s, i) => {
    const presentDates = presenceMap.get(s.id) || new Set<string>();
    const row: Record<string, string | number> = {
      'S.No': i + 1,
      'Student Name': s.name,
      'Class': s.course,
      'Roll No': s.rollNumber,
    };

    let totalPresent = 0;
    dates.forEach((date, idx) => {
      const isPresent = presentDates.has(date);
      if (isPresent) totalPresent++;
      const dayLabel = `Day ${idx + 1} (${date.slice(5)})`;
      row[dayLabel] = isPresent ? 'P' : 'A';
    });

    row['Total Present'] = totalPresent;
    row['Total Absent'] = 30 - totalPresent;
    return row;
  });

  const ws = XLSX.utils.json_to_sheet(rows);

  // Auto-size columns
  const keys = Object.keys(rows[0] || {});
  ws['!cols'] = keys.map(key => ({
    wch: Math.max(key.length, ...rows.map(r => String(r[key] ?? '').length)) + 1,
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Student Attendance');
  XLSX.writeFile(wb, `Student_Attendance_${label}.xlsx`);
}

export async function downloadSingleStudentExcel(student: StudentRow) {
  await downloadStudentMonthlyExcel([student], student.name.replace(/\s+/g, '_'));
}
