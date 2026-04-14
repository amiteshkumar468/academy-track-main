import { supabase } from '@/integrations/supabase/client';

export interface InstituteClass {
  id: string;
  name: string;
  category: 'JEE' | 'NEET';
  subCategory: string;
  schedule: string;
  facultyName: string;
  isActive: boolean;
  createdAt: string;
}

function dbRowToClass(row: any): InstituteClass {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    subCategory: row.sub_category,
    schedule: row.schedule,
    facultyName: row.faculty_name,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

export async function getClasses(): Promise<InstituteClass[]> {
  const { data, error } = await supabase
    .from('classes')
    .select('*')
    .eq('is_active', true)
    .order('category', { ascending: true });
  if (error) { console.error('Error fetching classes:', error); return []; }
  return (data || []).map(dbRowToClass);
}

export async function getAllClasses(): Promise<InstituteClass[]> {
  const { data, error } = await supabase
    .from('classes')
    .select('*')
    .order('category', { ascending: true });
  if (error) { console.error('Error fetching classes:', error); return []; }
  return (data || []).map(dbRowToClass);
}

export async function createClass(
  name: string,
  category: 'JEE' | 'NEET',
  subCategory: string,
  schedule: string,
  facultyName: string
): Promise<InstituteClass> {
  const { data, error } = await supabase
    .from('classes')
    .insert([{ name, category, sub_category: subCategory, schedule, faculty_name: facultyName }])
    .select()
    .single();
  if (error) throw new Error(error.message);
  return dbRowToClass(data);
}

export async function updateClass(
  id: string,
  updates: Partial<{ name: string; category: string; subCategory: string; schedule: string; facultyName: string; isActive: boolean }>
): Promise<boolean> {
  const dbUpdates: Record<string, unknown> = {};
  if (updates.name !== undefined) dbUpdates.name = updates.name;
  if (updates.category !== undefined) dbUpdates.category = updates.category;
  if (updates.subCategory !== undefined) dbUpdates.sub_category = updates.subCategory;
  if (updates.schedule !== undefined) dbUpdates.schedule = updates.schedule;
  if (updates.facultyName !== undefined) dbUpdates.faculty_name = updates.facultyName;
  if (updates.isActive !== undefined) dbUpdates.is_active = updates.isActive;

  const { error } = await supabase.from('classes').update(dbUpdates as any).eq('id', id);
  if (error) { console.error('Error updating class:', error); return false; }
  return true;
}

export async function deleteClass(id: string): Promise<boolean> {
  const { error } = await supabase.from('classes').delete().eq('id', id);
  if (error) { console.error('Error deleting class:', error); return false; }
  return true;
}
