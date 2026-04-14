import { StudentQRPayload, getTodayDateKey, generateStudentPayload, generateQRCode } from './qrUtils';

export { getTodayDateKey };

// Class/Section definitions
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
}

export type SeatStatus = 'present' | 'absent' | 'not_marked';

export interface SeatInfo {
  rollNumber: number;
  student?: Student;
  status: SeatStatus;
}

// Predefined class sections
const classSections: ClassSection[] = [
  { id: 'bca-2a', name: 'BCA 2nd Year - Section A', department: 'Computer Applications', academicYear: '2025-2026', totalSeats: 30, rows: 5, seatsPerRow: 6 },
  { id: 'bca-2b', name: 'BCA 2nd Year - Section B', department: 'Computer Applications', academicYear: '2025-2026', totalSeats: 30, rows: 5, seatsPerRow: 6 },
  { id: 'mca-1a', name: 'MCA 1st Year - Section A', department: 'Computer Applications', academicYear: '2025-2026', totalSeats: 24, rows: 4, seatsPerRow: 6 },
  { id: 'btech-cs-3a', name: 'B.Tech CS 3rd Year - Section A', department: 'Computer Science', academicYear: '2025-2026', totalSeats: 36, rows: 6, seatsPerRow: 6 },
];

// In-memory store (will be replaced with Supabase)
let students: Student[] = [];
let attendanceRecords: AttendanceRecord[] = [];

// Load from localStorage on init
function loadFromStorage() {
  try {
    const storedStudents = localStorage.getItem('qr-attendance-students');
    const storedRecords = localStorage.getItem('qr-attendance-records');
    if (storedStudents) students = JSON.parse(storedStudents);
    if (storedRecords) attendanceRecords = JSON.parse(storedRecords);
  } catch (error) {
    console.error('Error loading from storage:', error);
  }
}

function saveToStorage() {
  try {
    localStorage.setItem('qr-attendance-students', JSON.stringify(students));
    localStorage.setItem('qr-attendance-records', JSON.stringify(attendanceRecords));
  } catch (error) {
    console.error('Error saving to storage:', error);
  }
}

loadFromStorage();

export function getClassSections(): ClassSection[] {
  return [...classSections];
}

export function getClassById(id: string): ClassSection | undefined {
  return classSections.find((c) => c.id === id);
}

function getNextRollNumber(classId: string): number {
  const classStudents = students.filter((s) => s.classId === classId);
  if (classStudents.length === 0) return 1;
  return Math.max(...classStudents.map((s) => s.rollNumber)) + 1;
}

export async function registerStudent(
  name: string,
  email: string,
  course: string,
  classId: string = 'bca-2a'
): Promise<Student> {
  const id = `STU-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const rollNumber = getNextRollNumber(classId);
  const qrPayload = generateStudentPayload(id, name, course);
  const qrCodeDataUrl = await generateQRCode(qrPayload);

  const student: Student = {
    id,
    name,
    email,
    course,
    classId,
    rollNumber,
    registeredAt: new Date().toISOString(),
    qrPayload,
    qrCodeDataUrl,
  };

  students.push(student);
  saveToStorage();
  return student;
}

export function getStudents(): Student[] {
  return [...students];
}

export function getStudentsByClass(classId: string): Student[] {
  return students.filter((s) => s.classId === classId).sort((a, b) => a.rollNumber - b.rollNumber);
}

export function getStudentById(id: string): Student | undefined {
  return students.find((s) => s.id === id);
}

export function deleteStudent(id: string): boolean {
  const index = students.findIndex((s) => s.id === id);
  if (index !== -1) {
    students.splice(index, 1);
    saveToStorage();
    return true;
  }
  return false;
}

export interface MarkAttendanceResult {
  success: boolean;
  message: string;
  record?: AttendanceRecord;
  alreadyMarked?: boolean;
  invalidQR?: boolean;
}

export function markAttendance(payload: StudentQRPayload): MarkAttendanceResult {
  const today = getTodayDateKey();
  
  // Check if student exists
  const student = students.find((s) => s.id === payload.studentId);
  if (!student) {
    return {
      success: false,
      message: 'Student not found in system',
      invalidQR: true,
    };
  }

  // Check for duplicate attendance today
  const existingRecord = attendanceRecords.find(
    (r) => r.studentId === payload.studentId && r.date === today
  );

  if (existingRecord) {
    return {
      success: false,
      message: `${payload.studentName} already marked present today`,
      alreadyMarked: true,
      record: existingRecord,
    };
  }

  // Mark attendance
  const record: AttendanceRecord = {
    id: `ATT-${Date.now()}`,
    studentId: payload.studentId,
    studentName: payload.studentName,
    course: payload.course,
    classId: student.classId,
    rollNumber: student.rollNumber,
    timestamp: new Date().toISOString(),
    date: today,
  };

  attendanceRecords.push(record);
  saveToStorage();

  return {
    success: true,
    message: `Welcome, ${payload.studentName}! Attendance marked.`,
    record,
  };
}

export function getAttendanceRecords(date?: string): AttendanceRecord[] {
  if (date) {
    return attendanceRecords.filter((r) => r.date === date);
  }
  return [...attendanceRecords].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export function getTodayAttendanceCount(): number {
  const today = getTodayDateKey();
  return attendanceRecords.filter((r) => r.date === today).length;
}

export function getAttendanceStats() {
  const today = getTodayDateKey();
  const todayRecords = attendanceRecords.filter((r) => r.date === today);
  
  const uniqueDates = [...new Set(attendanceRecords.map((r) => r.date))];
  
  return {
    totalStudents: students.length,
    todayPresent: todayRecords.length,
    totalRecords: attendanceRecords.length,
    uniqueDays: uniqueDates.length,
  };
}

// Get seat grid for a class with attendance status
export function getClassSeatGrid(classId: string, date?: string): SeatInfo[][] {
  const classSection = getClassById(classId);
  if (!classSection) return [];

  const targetDate = date || getTodayDateKey();
  const classStudents = getStudentsByClass(classId);
  const dateRecords = attendanceRecords.filter(
    (r) => r.classId === classId && r.date === targetDate
  );
  const presentRollNumbers = new Set(dateRecords.map((r) => r.rollNumber));

  const grid: SeatInfo[][] = [];
  let rollCounter = 1;

  for (let row = 0; row < classSection.rows; row++) {
    const rowSeats: SeatInfo[] = [];
    for (let seat = 0; seat < classSection.seatsPerRow; seat++) {
      const student = classStudents.find((s) => s.rollNumber === rollCounter);
      let status: SeatStatus = 'not_marked';
      
      if (student) {
        status = presentRollNumbers.has(rollCounter) ? 'present' : 'absent';
      }

      rowSeats.push({
        rollNumber: rollCounter,
        student,
        status,
      });
      rollCounter++;
    }
    grid.push(rowSeats);
  }

  return grid;
}

export function getClassAttendanceStats(classId: string, date?: string) {
  const targetDate = date || getTodayDateKey();
  const classStudents = getStudentsByClass(classId);
  const dateRecords = attendanceRecords.filter(
    (r) => r.classId === classId && r.date === targetDate
  );

  return {
    totalStrength: classStudents.length,
    present: dateRecords.length,
    absent: classStudents.length - dateRecords.length,
  };
}
