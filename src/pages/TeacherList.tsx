import { useState, useEffect } from 'react';
import { Trash2, Download, Loader2, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getTeachers, deleteTeacher, Teacher } from '@/lib/teacherStore';
import { toast } from 'sonner';

export default function TeacherList() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadTeachers();
  }, []);

  const loadTeachers = async () => {
    const data = await getTeachers();
    setTeachers(data);
    setIsLoading(false);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Remove this teacher?')) return;
    await deleteTeacher(id);
    toast.success('Teacher removed');
    loadTeachers();
  };

  const downloadQR = (t: Teacher) => {
    const link = document.createElement('a');
    link.href = t.qrCodeDataUrl;
    link.download = `qr-teacher-${t.name.replace(/\s+/g, '-')}.png`;
    link.click();
  };

  return (
    <div className="page-container space-y-6">
      <div className="page-header">
        <h1 className="page-title">Faculty</h1>
        <p className="page-subtitle">{isLoading ? 'Loading...' : `${teachers.length} teachers registered`}</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : teachers.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-12 text-center">
          <BookOpen className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">No teachers registered yet</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teachers.map((t) => (
            <div key={t.id} className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-sm">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.subject}</p>
                  <p className="text-xs text-muted-foreground">{t.email}</p>
                  {t.phone && <p className="text-xs text-muted-foreground">{t.phone}</p>}
                </div>
                <Badge variant="secondary" className="text-[10px]">Faculty</Badge>
              </div>
              {t.assignedClasses.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {t.assignedClasses.map((cId) => (
                    <Badge key={cId} variant="outline" className="text-[10px] px-1.5">{cId.slice(0, 8)}...</Badge>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1 h-8 rounded-lg text-xs" onClick={() => downloadQR(t)}>
                  <Download className="w-3 h-3 mr-1" /> QR Code
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => handleDelete(t.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
