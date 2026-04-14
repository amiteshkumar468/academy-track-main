import { supabase } from '@/integrations/supabase/client';
import { StudentQRPayload, getTodayDateKey, generateStudentPayload, generateQRCode } from './qrUtils';

export { getTodayDateKey };

// ──── Interfaces ────

export interface ClassSection {
  id: string;
  name: string;
  department: string;
  academicYear: string;
  totalSeats: number;
  rows: number;
  seatsPerRow: number;
}

export interface Student {
  id: string;
  name: string;
  email: string;
  course: string;
  classId: string;
  rollNumber: number;
  parentPhone: string;
  parentEmail: string;
  registeredAt: string;
  qrPayload: StudentQRPayload;
  qrCodeDataUrl: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  course: string;
  classId: string;
  rollNumber: number;
  timestamp: string;
  date: string;
  faceImageUrl?: string;
  checkOutTime?: string | null;
  status: 'checked_in' | 'checked_out';
  role: string;
}

export type SeatStatus = 'present' | 'absent' | 'not_marked';

export interface SeatInfo {
  rollNumber: number;
  student?: Student;
  status: SeatStatus;
}

// ──── Class sections (dynamic from DB) ────

export function getClassSections(): ClassSection[] {
  // Deprecated: use getClasses() from classStore instead
  return [];
}

export function getClassById(_id: string): ClassSection | undefined {
  // No longer hardcoded; seat grid now computes dynamically
  return undefined;
}

// ──── In-memory caches for hyper-fast lookups ────

// Unified person record used for attendance across all roles
export interface PersonRecord {
  id: string;
  name: string;
  email: string;
  course: string;
  classId: string;
  rollNumber: number;
  role: 'student' | 'teacher' | 'staff';
}

// Map: qrPayload.studentId → PersonRecord
let _personsByQRId: Map<string, PersonRecord> | null = null;
let _personsCacheTs = 0;
const PERSON_CACHE_TTL = 30_000; // 30s

// Keep student-specific cache for backward compat
let _studentsByQRId: Map<string, Student> | null = null;
let _studentsCacheTs = 0;
const STUDENT_CACHE_TTL = 30_000;

async function ensurePersonCache(): Promise<Map<string, PersonRecord>> {
  if (_personsByQRId && Date.now() - _personsCacheTs < PERSON_CACHE_TTL) {
    return _personsByQRId;
  }
  const map = new Map<string, PersonRecord>();

  // Fetch all three tables in parallel
  const [studentsRes, teachersRes, staffRes] = await Promise.all([
    supabase.from('students').select('*'),
    supabase.from('teachers').select('*'),
    supabase.from('staff').select('*'),
  ]);

  (studentsRes.data || []).forEach((row) => {
    const payload = row.qr_payload as Record<string, unknown> | null;
    if (payload?.studentId) {
      map.set(payload.studentId as string, {
        id: row.id, name: row.name, email: row.email,
        course: row.course, classId: row.class_id,
        rollNumber: row.roll_number, role: 'student',
      });
    }
  });

  (teachersRes.data || []).forEach((row) => {
    const payload = row.qr_payload as Record<string, unknown> | null;
    if (payload?.studentId) {
      map.set(payload.studentId as string, {
        id: row.id, name: row.name, email: row.email,
        course: row.subject || '', classId: (row.class_ids as string[])?.[0] || '',
        rollNumber: 0, role: 'teacher',
      });
    }
  });

  (staffRes.data || []).forEach((row) => {
    const payload = row.qr_payload as Record<string, unknown> | null;
    if (payload?.studentId) {
      map.set(payload.studentId as string, {
        id: row.id, name: row.name, email: row.email,
        course: `${row.role} - ${row.department}`, classId: '',
        rollNumber: 0, role: 'staff',
      });
    }
  });

  _personsByQRId = map;
  _personsCacheTs = Date.now();
  return map;
}

async function ensureStudentCache(): Promise<Map<string, Student>> {
  if (_studentsByQRId && Date.now() - _studentsCacheTs < STUDENT_CACHE_TTL) {
    return _studentsByQRId;
  }
  const { data } = await supabase.from('students').select('*');
  const map = new Map<string, Student>();
  (data || []).forEach((row) => {
    const s = dbRowToStudent(row);
    const payload = row.qr_payload as Record<string, unknown> | null;
    if (payload?.studentId) map.set(payload.studentId as string, s);
  });
  _studentsByQRId = map;
  _studentsCacheTs = Date.now();
  return map;
}

// Map: today's person IDs → their attendance record id & status
let _todayMarkedMap: Map<string, { recordId: string; status: string }> | null = null;
let _todayMarkedDate = '';
let _todayMarkedTs = 0;
const MARKED_CACHE_TTL = 10_000; // 10s


async function ensureMarkedCache(today: string): Promise<Map<string, { recordId: string; status: string }>> {
  if (_todayMarkedMap && _todayMarkedDate === today && Date.now() - _todayMarkedTs < MARKED_CACHE_TTL) {
    return _todayMarkedMap;
  }
  const { data } = await supabase
    .from('attendance_records')
    .select('student_id, id, status')
    .eq('date', today);
  const map = new Map<string, { recordId: string; status: string }>();
  (data || []).forEach((r) => map.set(r.student_id, { recordId: r.id, status: r.status }));
  _todayMarkedMap = map;
  _todayMarkedDate = today;
  _todayMarkedTs = Date.now();
  return map;
}

/** Call after registration to update cache instantly */
export function invalidateStudentCache() {
  _studentsByQRId = null;
  _personsByQRId = null;
}

/** Public access to person cache for permission checks */
export async function ensurePersonCachePublic() {
  return ensurePersonCache();
}

/** Pre-warm both caches for instant lookups during scanning */
export async function preWarmCaches(): Promise<void> {
  const today = getTodayDateKey();
  await Promise.all([ensurePersonCache(), ensureMarkedCache(today)]);
}

/** Synchronous instant attendance marking — requires pre-warmed caches */
export function markAttendanceInstant(payload: StudentQRPayload): MarkAttendanceResult {
  const today = getTodayDateKey();

  if (!_personsByQRId || !_todayMarkedMap) {
    return { success: false, message: 'System loading, please wait...' };
  }

  const person = _personsByQRId.get(payload.studentId);
  if (!person) {
    return { success: false, message: 'Person not found in system', invalidQR: true };
  }

  // Build a Student-compatible object for backward compat in result
  const studentCompat: Student = {
    id: person.id, name: person.name, email: person.email,
    course: person.course, classId: person.classId,
    rollNumber: person.rollNumber, parentPhone: '', parentEmail: '',
    registeredAt: '', qrPayload: payload, qrCodeDataUrl: '',
  };

  const existing = _todayMarkedMap.get(person.id);

  if (existing?.status === 'checked_out') {
    return {
      success: false,
      message: `${person.name} already checked out today`,
      alreadyMarked: true,
      student: studentCompat,
    };
  }

  if (existing?.status === 'checked_in') {
    const now = new Date().toISOString();
    _todayMarkedMap.set(person.id, { ...existing, status: 'checked_out' });

    supabase
      .from('attendance_records')
      .update({ check_out_time: now, status: 'checked_out' })
      .eq('id', existing.recordId)
      .then(({ error }) => {
        if (error) {
          console.error('Background checkout write failed:', error);
          _todayMarkedMap?.set(person.id, { ...existing, status: 'checked_in' });
        }
      });

    return {
      success: true,
      message: `Goodbye, ${person.name}! Checked out.`,
      isCheckOut: true,
      student: studentCompat,
    };
  }

  // First scan → check in
  const recordId = crypto.randomUUID();
  const now = new Date().toISOString();
  _todayMarkedMap.set(person.id, { recordId, status: 'checked_in' });

  supabase
    .from('attendance_records')
    .insert({
      id: recordId,
      student_id: person.id,
      student_name: person.name,
      course: person.course,
      class_id: person.classId,
      roll_number: person.rollNumber,
      role: person.role,
      date: today,
      status: 'checked_in',
    })
    .then(({ error }) => {
      if (error) {
        console.error('Background attendance write failed:', error);
        _todayMarkedMap?.delete(person.id);
      }
    });

  return {
    success: true,
      message: `Welcome, ${person.name}!`,
    record: {
      id: recordId,
      studentId: person.id,
        studentName: person.name,
      course: person.course,
      classId: person.classId,
      rollNumber: person.rollNumber,
      timestamp: now,
      date: today,
      status: 'checked_in' as const,
      role: person.role,
    },
    student: studentCompat,
  };
}

// ──── Converters ────

function dbRowToStudent(row: any): Student {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    course: row.course,
    classId: row.class_id,
    rollNumber: row.roll_number,
    parentPhone: row.parent_phone,
    parentEmail: row.parent_email,
    registeredAt: row.registered_at,
    qrPayload: row.qr_payload,
    qrCodeDataUrl: row.qr_code_data_url,
  };
}

function dbRowToAttendanceRecord(row: any): AttendanceRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    course: row.course,
    classId: row.class_id,
    rollNumber: row.roll_number,
    timestamp: row.timestamp,
    date: row.date,
    faceImageUrl: row.face_image_url,
    checkOutTime: row.check_out_time ?? null,
    status: row.status ?? 'checked_in',
    role: row.role ?? 'student',
  };
}

// ──── Student CRUD ────

async function getNextRollNumber(classId: string): Promise<number> {
  const { data, error } = await supabase
    .from('students')
    .select('roll_number')
    .eq('class_id', classId)
    .order('roll_number', { ascending: false })
    .limit(1);
  if (error) { console.error('Error getting next roll number:', error); return 1; }
  if (!data || data.length === 0) return 1;
  return data[0].roll_number + 1;
}

export async function registerStudent(
  name: string,
  email: string,
  course: string,
  classId: string = 'nursery-a',
  parentEmail: string
): Promise<Student> {
  let rollNumber: number;
  try {
    rollNumber = await getNextRollNumber(classId);
  } catch (err) {
    console.error('Failed to get next roll number:', err);
    throw new Error('Failed to connect to database. Please check your connection and try again.');
  }

  let qrPayload: ReturnType<typeof generateStudentPayload>;
  let qrCodeDataUrl: string;
  try {
    qrPayload = generateStudentPayload(`STU-${Date.now()}`, name, course);
    qrCodeDataUrl = await generateQRCode(qrPayload);
  } catch (err) {
    console.error('Failed to generate QR code:', err);
    throw new Error('Failed to generate QR code. Please try again.');
  }

  const { data, error } = await supabase
    .from('students')
    .insert([{
      name, email, course, class_id: classId, roll_number: rollNumber,
      parent_phone: parentEmail, parent_email: parentEmail,
      qr_payload: JSON.parse(JSON.stringify(qrPayload)),
      qr_code_data_url: qrCodeDataUrl,
    }])
    .select()
    .single();

  if (error) {
    console.error('Error registering student:', error);
    throw new Error(error.message || 'Failed to save student record.');
  }
  if (!data) {
    throw new Error('No data returned after registration.');
  }
  invalidateStudentCache();
  return dbRowToStudent(data);
}

export async function getStudents(): Promise<Student[]> {
  const { data, error } = await supabase.from('students').select('*').order('created_at', { ascending: false });
  if (error) { console.error('Error fetching students:', error); return []; }
  return (data || []).map(dbRowToStudent);
}

export async function getStudentsByClass(classId: string): Promise<Student[]> {
  const { data, error } = await supabase.from('students').select('*').eq('class_id', classId).order('roll_number', { ascending: true });
  if (error) { console.error('Error fetching students by class:', error); return []; }
  return (data || []).map(dbRowToStudent);
}

export async function getStudentById(id: string): Promise<Student | null> {
  const { data, error } = await supabase.from('students').select('*').eq('id', id).single();
  if (error) { console.error('Error fetching student:', error); return null; }
  return data ? dbRowToStudent(data) : null;
}

export async function getStudentByQRId(studentId: string): Promise<Student | null> {
  const cache = await ensureStudentCache();
  return cache.get(studentId) ?? null;
}

export async function deleteStudent(id: string): Promise<boolean> {
  const { error } = await supabase.from('students').delete().eq('id', id);
  if (error) { console.error('Error deleting student:', error); return false; }
  invalidateStudentCache();
  return true;
}

// ──── Attendance ────

export interface MarkAttendanceResult {
  success: boolean;
  message: string;
  record?: AttendanceRecord;
  alreadyMarked?: boolean;
  invalidQR?: boolean;
  isCheckOut?: boolean;
  student?: Student;
}

export async function markAttendance(payload: StudentQRPayload): Promise<MarkAttendanceResult> {
  const today = getTodayDateKey();

  const [personCache, markedCache] = await Promise.all([
    ensurePersonCache(),
    ensureMarkedCache(today),
  ]);

  const person = personCache.get(payload.studentId);
  if (!person) {
    return { success: false, message: 'Person not found in system', invalidQR: true };
  }

  const studentCompat: Student = {
    id: person.id, name: person.name, email: person.email,
    course: person.course, classId: person.classId,
    rollNumber: person.rollNumber, parentPhone: '', parentEmail: '',
    registeredAt: '', qrPayload: payload, qrCodeDataUrl: '',
  };

  const existing = markedCache.get(person.id);

  if (existing?.status === 'checked_out') {
    return { success: false, message: `${person.name} already checked out today`, alreadyMarked: true, student: studentCompat };
  }

  if (existing?.status === 'checked_in') {
    const now = new Date().toISOString();
    markedCache.set(person.id, { ...existing, status: 'checked_out' });

    const { error } = await supabase
      .from('attendance_records')
      .update({ check_out_time: now, status: 'checked_out' })
      .eq('id', existing.recordId);

    if (error) {
      console.error('Error recording check-out:', error);
      markedCache.set(person.id, { ...existing, status: 'checked_in' });
      return { success: false, message: error.message || 'Error recording check-out' };
    }

    return { success: true, message: `Goodbye, ${person.name}! Checked out.`, isCheckOut: true, student: studentCompat };
  }

  markedCache.set(person.id, { recordId: '', status: 'checked_in' });

  const { data, error } = await supabase
    .from('attendance_records')
    .insert({
      student_id: person.id,
      student_name: person.name,
      course: person.course,
      class_id: person.classId,
      roll_number: person.rollNumber,
      role: person.role,
      date: today,
      status: 'checked_in',
    })
    .select()
    .single();

  if (error) {
    console.error('Error marking attendance:', error);
    markedCache.delete(person.id);
    return { success: false, message: error.message || 'Error marking attendance' };
  }

  markedCache.set(person.id, { recordId: data.id, status: 'checked_in' });

  return { success: true, message: `Welcome, ${person.name}!`, record: dbRowToAttendanceRecord(data), student: studentCompat };
}

export async function deleteAttendance(id: string): Promise<boolean> {
  if (!id) return false;
  const { error } = await supabase.from('attendance_records').delete().eq('id', id);
  if (error) { console.error('Error deleting attendance:', error); return false; }
  _todayMarkedMap = null;
  _todayMarkedDate = '';
  _todayMarkedTs = 0;
  return true;
}

export async function updateAttendanceWithImage(attendanceId: string, imageUrl: string): Promise<boolean> {
  const { error } = await supabase.from('attendance_records').update({ face_image_url: imageUrl }).eq('id', attendanceId);
  if (error) { console.error('Error updating attendance with image:', error); return false; }
  return true;
}

export async function uploadFaceImage(file: Blob, attendanceId: string): Promise<string | null> {
  try {
    const fileName = `${attendanceId}-${Date.now()}.jpg`;
    const { data, error } = await supabase.storage.from('attendance-images').upload(fileName, file, { contentType: 'image/jpeg', upsert: false });
    if (error) { console.error('Error uploading face image:', error); return null; }
    const { data: publicUrlData } = supabase.storage.from('attendance-images').getPublicUrl(data.path);
    return publicUrlData.publicUrl;
  } catch (err) {
    console.error('Face image upload exception:', err);
    return null;
  }
}

/** Waits for the attendance record to exist in DB, then uploads image and updates record */
export async function uploadAndLinkFaceImage(
  faceBlob: Blob,
  recordId: string,
  maxRetries = 5
): Promise<void> {
  // Wait for the fire-and-forget insert to land
  let recordExists = false;
  for (let i = 0; i < maxRetries; i++) {
    const { data } = await supabase
      .from('attendance_records')
      .select('id')
      .eq('id', recordId)
      .maybeSingle();
    if (data) { recordExists = true; break; }
    await new Promise((r) => setTimeout(r, 300 * (i + 1)));
  }
  if (!recordExists) {
    console.error('Attendance record not found after retries, skipping image upload');
    return;
  }
  const url = await uploadFaceImage(faceBlob, recordId);
  if (url) {
    await updateAttendanceWithImage(recordId, url);
  }
}

// ──── Queries ────

export async function getAttendanceRecords(date?: string, role?: string): Promise<AttendanceRecord[]> {
  let query = supabase.from('attendance_records').select('*').order('timestamp', { ascending: false }).limit(1000);
  if (date) query = query.eq('date', date);
  if (role) query = query.eq('role', role);
  const { data, error } = await query;
  if (error) { console.error('Error fetching attendance records:', error); return []; }
  return (data || []).map(dbRowToAttendanceRecord);
}

export async function getTodayAttendanceCount(): Promise<number> {
  const today = getTodayDateKey();
  const { count, error } = await supabase.from('attendance_records').select('*', { count: 'exact', head: true }).eq('date', today);
  if (error) { console.error('Error getting today attendance count:', error); return 0; }
  return count || 0;
}

export async function getAttendanceStats(): Promise<{ totalStudents: number; todayPresent: number; totalRecords: number; uniqueDays: number; todayCheckedOut: number }> {
  const today = getTodayDateKey();
  const [studentsResult, todayResult, totalResult, datesResult, checkedOutResult] = await Promise.all([
    supabase.from('students').select('*', { count: 'exact', head: true }),
    supabase.from('attendance_records').select('*', { count: 'exact', head: true }).eq('date', today),
    supabase.from('attendance_records').select('*', { count: 'exact', head: true }),
    supabase.from('attendance_records').select('date'),
    supabase.from('attendance_records').select('*', { count: 'exact', head: true }).eq('date', today).eq('status', 'checked_out'),
  ]);
  const uniqueDates = new Set((datesResult.data || []).map((r) => r.date));
  return { totalStudents: studentsResult.count || 0, todayPresent: todayResult.count || 0, totalRecords: totalResult.count || 0, uniqueDays: uniqueDates.size, todayCheckedOut: checkedOutResult.count || 0 };
}

export async function getClassSeatGrid(classId: string, date?: string): Promise<SeatInfo[][]> {
  const targetDate = date || getTodayDateKey();
  const [classStudents, { data: dateRecords }] = await Promise.all([
    getStudentsByClass(classId),
    supabase.from('attendance_records').select('*').eq('class_id', classId).eq('date', targetDate),
  ]);
  if (classStudents.length === 0) return [];
  const presentRollNumbers = new Set((dateRecords || []).map((r) => r.roll_number));
  // Dynamically compute grid dimensions from student count
  const totalStudents = classStudents.length;
  const seatsPerRow = Math.min(6, totalStudents);
  const rows = Math.ceil(totalStudents / seatsPerRow);
  const grid: SeatInfo[][] = [];
  let rollCounter = 1;
  for (let row = 0; row < rows; row++) {
    const rowSeats: SeatInfo[] = [];
    for (let seat = 0; seat < seatsPerRow; seat++) {
      if (rollCounter > totalStudents) break;
      const student = classStudents.find((s) => s.rollNumber === rollCounter);
      let status: SeatStatus = 'not_marked';
      if (student) status = presentRollNumbers.has(rollCounter) ? 'present' : 'absent';
      rowSeats.push({ rollNumber: rollCounter, student, status });
      rollCounter++;
    }
    grid.push(rowSeats);
  }
  return grid;
}

export async function getClassAttendanceStats(classId: string, date?: string): Promise<{ totalStrength: number; present: number; absent: number }> {
  const targetDate = date || getTodayDateKey();
  const [classStudents, { data: dateRecords }] = await Promise.all([
    getStudentsByClass(classId),
    supabase.from('attendance_records').select('*').eq('class_id', classId).eq('date', targetDate),
  ]);
  return { totalStrength: classStudents.length, present: (dateRecords || []).length, absent: classStudents.length - (dateRecords || []).length };
}
