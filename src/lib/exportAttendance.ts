import * as XLSX from 'xlsx';
import { AttendanceRecord } from './supabaseStore';

export function downloadAttendanceExcel(records: AttendanceRecord[], dateLabel: string) {
  const formatTime = (ts: string | null | undefined) => {
    if (!ts) return '—';
    return new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const rows = records.map((r, i) => ({
    'S.No': i + 1,
    'Student Name': r.studentName,
    'Roll Number': r.rollNumber,
    'Course / Class': r.course,
    'Date': r.date,
    'Check-In Time': formatTime(r.timestamp),
    'Check-Out Time': formatTime(r.checkOutTime),
    'Status': r.status === 'checked_out' ? 'Checked Out' : 'Checked In',
    'Duration': r.checkOutTime && r.timestamp
      ? getDuration(r.timestamp, r.checkOutTime)
      : '—',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);

  // Auto-size columns
  const colWidths = Object.keys(rows[0] || {}).map((key) => ({
    wch: Math.max(key.length, ...rows.map((r) => String((r as any)[key] ?? '').length)) + 2,
  }));
  ws['!cols'] = colWidths;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
  XLSX.writeFile(wb, `Attendance_${dateLabel || 'all'}.xlsx`);
}

function getDuration(checkIn: string, checkOut: string): string {
  const ms = new Date(checkOut).getTime() - new Date(checkIn).getTime();
  if (ms < 0) return '—';
  const hours = Math.floor(ms / 3600000);
  const mins = Math.floor((ms % 3600000) / 60000);
  return `${hours}h ${mins}m`;
}
