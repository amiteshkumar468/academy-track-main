import { supabase } from '@/integrations/supabase/client';
import { generateStudentPayload, generateQRCode, StudentQRPayload } from './qrUtils';
import { invalidateStudentCache } from './supabaseStore';

export interface Staff {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  department: string;
  qrPayload: StudentQRPayload;
  qrCodeDataUrl: string;
  registeredAt: string;
}

function dbRowToStaff(row: any): Staff {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    department: row.department,
    qrPayload: row.qr_payload,
    qrCodeDataUrl: row.qr_code_data_url,
    registeredAt: row.registered_at,
  };
}

export async function registerStaff(
  name: string,
  email: string,
  phone: string,
  role: string,
  department: string
): Promise<Staff> {
  const staffId = `STAFF-${Date.now()}`;
  const qrPayload = generateStudentPayload(staffId, name, `${role} - ${department}`);
  const qrCodeDataUrl = await generateQRCode(qrPayload);

  const { data, error } = await supabase
    .from('staff')
    .insert([{
      name,
      email,
      phone,
      role,
      department,
      qr_payload: JSON.parse(JSON.stringify(qrPayload)),
      qr_code_data_url: qrCodeDataUrl,
    }])
    .select()
    .single();

  if (error) {
    console.error('Error registering staff:', error);
    throw new Error(error.message || 'Failed to register staff');
  }
  invalidateStudentCache();
  return dbRowToStaff(data);
}

export async function getStaffMembers(): Promise<Staff[]> {
  const { data, error } = await supabase
    .from('staff')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) { console.error('Error fetching staff:', error); return []; }
  return (data || []).map(dbRowToStaff);
}

export async function deleteStaff(id: string): Promise<boolean> {
  const { error } = await supabase.from('staff').delete().eq('id', id);
  if (error) { console.error('Error deleting staff:', error); return false; }
  return true;
}
