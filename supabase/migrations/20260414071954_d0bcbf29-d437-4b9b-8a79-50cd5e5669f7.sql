
CREATE TABLE public.scan_permissions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  global_scanning_enabled boolean NOT NULL DEFAULT true,
  student_id uuid NULL,
  is_blocked boolean NOT NULL DEFAULT false,
  reason text NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(student_id)
);

ALTER TABLE public.scan_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_all_scan_permissions" ON public.scan_permissions FOR ALL USING (true) WITH CHECK (true);

-- Insert default global settings row
INSERT INTO public.scan_permissions (global_scanning_enabled, student_id) VALUES (true, null);

-- Add trigger for updated_at
CREATE TRIGGER update_scan_permissions_updated_at
BEFORE UPDATE ON public.scan_permissions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
