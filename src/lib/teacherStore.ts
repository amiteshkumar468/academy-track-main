import { supabase } from '@/integrations/supabase/client';
import { generateStudentPayload, generateQRCode, StudentQRPayload } from './qrUtils';
import { invalidateStudentCache } from './supabaseStore';

export interface Teacher {
  id: string;
  name: string;
  subject: string;
  phone: string;
  email: string;
  assignedClasses: string[];
  qrPayload: StudentQRPayload;
  qrCodeDataUrl: string;
  registeredAt: string;
}

function dbRowToTeacher(row: any): Teacher {
  return {
    id: row.id,
    name: row.name,
    subject: row.subject,
    phone: row.phone,
    email: row.email,
    assignedClasses: row.class_ids || [],
    qrPayload: row.qr_payload,
    qrCodeDataUrl: row.qr_code_data_url,
    registeredAt: row.registered_at,
  };
}

export async function registerTeacher(
  name: string,
  email: string,
  phone: string,
  subject: string,
  assignedClasses: string[]
): Promise<Teacher> {
  const teacherId = `TCH-${Date.now()}`;
  const qrPayload = generateStudentPayload(teacherId, name, subject);
  const qrCodeDataUrl = await generateQRCode(qrPayload);

  const { data, error } = await supabase
    .from('teachers')
    .insert([{
      name,
      email,
      phone,
      subject,
      class_ids: assignedClasses,
      qr_payload: JSON.parse(JSON.stringify(qrPayload)),
      qr_code_data_url: qrCodeDataUrl,
    }])
    .select()
    .single();

  if (error) throw new Error(error.message);
  invalidateStudentCache();
  return dbRowToTeacher(data);
}

export async function getTeachers(): Promise<Teacher[]> {
  const { data, error } = await supabase
    .from('teachers')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) { console.error('Error fetching teachers:', error); return []; }
  return (data || []).map(dbRowToTeacher);
}

export async function deleteTeacher(id: string): Promise<boolean> {
  const { error } = await supabase.from('teachers').delete().eq('id', id);
  if (error) { console.error('Error deleting teacher:', error); return false; }
  return true;
}
