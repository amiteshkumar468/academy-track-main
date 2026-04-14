import { supabase } from "@/integrations/supabase/client";

export interface ScanPermission {
  id: string;
  globalScanningEnabled: boolean;
  studentId: string | null;
  isBlocked: boolean;
  reason: string | null;
}

// ── Global toggle ──

export async function getGlobalScanEnabled(): Promise<boolean> {
  const { data } = await supabase
    .from("scan_permissions")
    .select("global_scanning_enabled")
    .is("student_id", null)
    .limit(1)
    .single();
  return data?.global_scanning_enabled ?? true;
}

export async function setGlobalScanEnabled(enabled: boolean): Promise<boolean> {
  const { error } = await supabase
    .from("scan_permissions")
    .update({ global_scanning_enabled: enabled })
    .is("student_id", null);
  if (error) {
    console.error("Error updating global scan:", error);
    return false;
  }
  return true;
}

// ── Per-student blocking ──

export async function getBlockedStudents(): Promise<ScanPermission[]> {
  const { data, error } = await supabase
    .from("scan_permissions")
    .select("*")
    .not("student_id", "is", null);
  if (error) {
    console.error("Error fetching blocked students:", error);
    return [];
  }
  return (data || []).map((r) => ({
    id: r.id,
    globalScanningEnabled: r.global_scanning_enabled,
    studentId: r.student_id,
    isBlocked: r.is_blocked,
    reason: r.reason,
  }));
}

export async function isStudentBlocked(studentId: string): Promise<boolean> {
  const { data } = await supabase
    .from("scan_permissions")
    .select("is_blocked")
    .eq("student_id", studentId)
    .maybeSingle();
  return data?.is_blocked ?? false;
}

export async function blockStudent(
  studentId: string,
  reason?: string,
): Promise<boolean> {
  const { error } = await supabase.from("scan_permissions").upsert(
    {
      student_id: studentId,
      is_blocked: true,
      reason: reason || null,
      global_scanning_enabled: true,
    },
    { onConflict: "student_id" },
  );
  if (error) {
    console.error("Error blocking student:", error);
    return false;
  }
  return true;
}

export async function unblockStudent(studentId: string): Promise<boolean> {
  const { error } = await supabase
    .from("scan_permissions")
    .delete()
    .eq("student_id", studentId);
  if (error) {
    console.error("Error unblocking student:", error);
    return false;
  }
  return true;
}

