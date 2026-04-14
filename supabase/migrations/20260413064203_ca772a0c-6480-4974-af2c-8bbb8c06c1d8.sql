ALTER TABLE public.attendance_records DROP CONSTRAINT IF EXISTS attendance_records_student_id_fkey;

CREATE INDEX IF NOT EXISTS idx_attendance_records_role_date_timestamp
ON public.attendance_records (role, date, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_records_person_date
ON public.attendance_records (student_id, date);