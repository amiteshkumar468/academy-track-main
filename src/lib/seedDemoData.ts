import { supabase } from '@/integrations/supabase/client';
import { generateStudentPayload, generateQRCode } from './qrUtils';
import { getTodayDateKey, invalidateStudentCache } from './supabaseStore';

const DEMO_STUDENTS = [
  { name: 'Aarav Sharma', email: 'aarav@demo.com', course: 'General', classId: 'nursery-a', parentEmail: 'parent.aarav@demo.com' },
  { name: 'Vivaan Patel', email: 'vivaan@demo.com', course: 'General', classId: 'nursery-a', parentEmail: 'parent.vivaan@demo.com' },
  { name: 'Aditya Singh', email: 'aditya@demo.com', course: 'General', classId: 'lkg-a', parentEmail: 'parent.aditya@demo.com' },
  { name: 'Vihaan Gupta', email: 'vihaan@demo.com', course: 'General', classId: 'lkg-a', parentEmail: 'parent.vihaan@demo.com' },
  { name: 'Arjun Kumar', email: 'arjun@demo.com', course: 'General', classId: 'ukg-a', parentEmail: 'parent.arjun@demo.com' },
  { name: 'Sai Reddy', email: 'sai@demo.com', course: 'General', classId: 'ukg-a', parentEmail: 'parent.sai@demo.com' },
  { name: 'Reyansh Joshi', email: 'reyansh@demo.com', course: 'Mathematics', classId: 'class-1-a', parentEmail: 'parent.reyansh@demo.com' },
  { name: 'Ayaan Mishra', email: 'ayaan@demo.com', course: 'Mathematics', classId: 'class-1-a', parentEmail: 'parent.ayaan@demo.com' },
  { name: 'Krishna Iyer', email: 'krishna@demo.com', course: 'Science', classId: 'class-2-a', parentEmail: 'parent.krishna@demo.com' },
  { name: 'Ishaan Nair', email: 'ishaan@demo.com', course: 'Science', classId: 'class-2-a', parentEmail: 'parent.ishaan@demo.com' },
  { name: 'Ananya Das', email: 'ananya@demo.com', course: 'English', classId: 'class-3-a', parentEmail: 'parent.ananya@demo.com' },
  { name: 'Diya Verma', email: 'diya@demo.com', course: 'English', classId: 'class-3-a', parentEmail: 'parent.diya@demo.com' },
  { name: 'Saanvi Rao', email: 'saanvi@demo.com', course: 'Hindi', classId: 'class-4-a', parentEmail: 'parent.saanvi@demo.com' },
  { name: 'Prisha Chauhan', email: 'prisha@demo.com', course: 'Hindi', classId: 'class-4-a', parentEmail: 'parent.prisha@demo.com' },
  { name: 'Riya Mehta', email: 'riya@demo.com', course: 'Social Studies', classId: 'class-5-a', parentEmail: 'parent.riya@demo.com' },
  { name: 'Kiara Kapoor', email: 'kiara@demo.com', course: 'Social Studies', classId: 'class-5-a', parentEmail: 'parent.kiara@demo.com' },
  { name: 'Rohan Bhat', email: 'rohan@demo.com', course: 'Computer Science', classId: 'class-6-a', parentEmail: 'parent.rohan@demo.com' },
  { name: 'Kabir Tiwari', email: 'kabir@demo.com', course: 'Computer Science', classId: 'class-6-a', parentEmail: 'parent.kabir@demo.com' },
  { name: 'Advika Saxena', email: 'advika@demo.com', course: 'Physics', classId: 'class-7-a', parentEmail: 'parent.advika@demo.com' },
  { name: 'Myra Agarwal', email: 'myra@demo.com', course: 'Physics', classId: 'class-7-a', parentEmail: 'parent.myra@demo.com' },
];

export interface SeedProgress {
  total: number;
  current: number;
  phase: 'students' | 'attendance' | 'done';
  message: string;
}

export async function seedDemoData(
  onProgress?: (p: SeedProgress) => void
): Promise<{ studentsCreated: number; attendanceCreated: number }> {
  const total = DEMO_STUDENTS.length;
  let studentsCreated = 0;
  let attendanceCreated = 0;

  // Check existing demo students
  const { data: existing } = await supabase
    .from('students')
    .select('email')
    .in('email', DEMO_STUDENTS.map((s) => s.email));
  const existingEmails = new Set((existing || []).map((s) => s.email));

  // Phase 1: Register students
  const rollCounters: Record<string, number> = {};

  for (let i = 0; i < DEMO_STUDENTS.length; i++) {
    const demo = DEMO_STUDENTS[i];
    onProgress?.({ total, current: i + 1, phase: 'students', message: `Registering ${demo.name}...` });

    if (existingEmails.has(demo.email)) continue;

    // Get next roll number for class
    if (!rollCounters[demo.classId]) {
      const { data } = await supabase
        .from('students')
        .select('roll_number')
        .eq('class_id', demo.classId)
        .order('roll_number', { ascending: false })
        .limit(1);
      rollCounters[demo.classId] = (data?.[0]?.roll_number || 0) + 1;
    }
    const rollNumber = rollCounters[demo.classId]++;

    const qrPayload = generateStudentPayload(`STU-${Date.now()}-${i}`, demo.name, demo.course);
    const qrCodeDataUrl = await generateQRCode(qrPayload);

    const { error } = await supabase.from('students').insert({
      name: demo.name,
      email: demo.email,
      course: demo.course,
      class_id: demo.classId,
      roll_number: rollNumber,
      parent_phone: demo.parentEmail,
      parent_email: demo.parentEmail,
      qr_payload: JSON.parse(JSON.stringify(qrPayload)),
      qr_code_data_url: qrCodeDataUrl,
    });
    if (!error) studentsCreated++;
  }

  invalidateStudentCache();

  // Phase 2: Generate attendance records for last 7 days
  const { data: allStudents } = await supabase.from('students').select('id, name, course, class_id, roll_number');
  if (allStudents && allStudents.length > 0) {
    const today = new Date();
    const records: any[] = [];

    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const d = new Date(today);
      d.setDate(d.getDate() - dayOffset);
      if (d.getDay() === 0 || d.getDay() === 6) continue; // skip weekends
      const dateKey = d.toISOString().split('T')[0];

      onProgress?.({ total: 7, current: dayOffset + 1, phase: 'attendance', message: `Generating attendance for ${dateKey}...` });

      // Check existing records for this date
      const { data: existingRecords } = await supabase
        .from('attendance_records')
        .select('student_id')
        .eq('date', dateKey);
      const markedIds = new Set((existingRecords || []).map((r) => r.student_id));

      for (const s of allStudents) {
        if (markedIds.has(s.id)) continue;
        // 80% attendance rate
        if (Math.random() > 0.8) continue;

        const hour = 7 + Math.floor(Math.random() * 2);
        const minute = Math.floor(Math.random() * 60);
        const ts = new Date(d);
        ts.setHours(hour, minute, 0, 0);

        records.push({
          student_id: s.id,
          student_name: s.name,
          course: s.course,
          class_id: s.class_id,
          roll_number: s.roll_number,
          date: dateKey,
          timestamp: ts.toISOString(),
        });
      }
    }

    // Batch insert attendance
    if (records.length > 0) {
      const batchSize = 50;
      for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize);
        const { error } = await supabase.from('attendance_records').insert(batch);
        if (!error) attendanceCreated += batch.length;
      }
    }
  }

  onProgress?.({ total: 1, current: 1, phase: 'done', message: 'Demo data seeded!' });
  return { studentsCreated, attendanceCreated };
}

export async function clearDemoData(): Promise<void> {
  const demoEmails = DEMO_STUDENTS.map((s) => s.email);
  const { data: demoStudents } = await supabase
    .from('students')
    .select('id')
    .in('email', demoEmails);
  
  if (demoStudents && demoStudents.length > 0) {
    const ids = demoStudents.map((s) => s.id);
    await supabase.from('attendance_records').delete().in('student_id', ids);
    await supabase.from('students').delete().in('email', demoEmails);
    invalidateStudentCache();
  }
}
