import { useState, useMemo, useEffect } from 'react';
import { Users, Search, Trash2, QrCode, Mail, Download, MoreVertical, Phone, FileSpreadsheet } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { getStudents, deleteStudent, Student } from '@/lib/supabaseStore';
import { downloadStudentMonthlyExcel, downloadSingleStudentExcel } from '@/lib/studentAttendanceExport';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';

export function StudentList() {
  const [searchQuery, setSearchQuery] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  const loadStudents = async () => {
    try {
      const data = await getStudents();
      setStudents(data);
    } catch (error) {
      console.error('Error loading students:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const filteredStudents = useMemo(() => {
    return students.filter(
      (student) =>
        student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.course.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [students, searchQuery]);

  const handleDelete = async (student: Student) => {
    if (confirm(`Are you sure you want to delete ${student.name}?`)) {
      const success = await deleteStudent(student.id);
      if (success) {
        await loadStudents();
        toast({ title: 'Student Deleted', description: `${student.name} has been removed.` });
      } else {
        toast({ title: 'Error', description: 'Failed to delete student.', variant: 'destructive' });
      }
    }
  };

  const downloadQRCode = (student: Student) => {
    const link = document.createElement('a');
    link.href = student.qrCodeDataUrl;
    link.download = `qr-${student.name.replace(/\s+/g, '-')}.png`;
    link.click();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <>
      <div className="w-full max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Registered Students</h2>
            <p className="text-sm text-muted-foreground">
              {isLoading ? 'Loading...' : `${students.length} students in the system`}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="gap-2 rounded-xl"
            onClick={() => {
              if (filteredStudents.length === 0) return;
              downloadStudentMonthlyExcel(
                filteredStudents.map(s => ({ id: s.id, name: s.name, course: s.course, rollNumber: s.rollNumber, classId: s.classId })),
                'All_Students'
              );
            }}
            disabled={filteredStudents.length === 0}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Attendance
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search students..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-10 rounded-xl"
          />
        </div>

        <ScrollArea className="h-[600px]">
          {filteredStudents.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                <Users className="w-7 h-7 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground font-medium">
                {isLoading ? 'Loading students...' : 'No students found'}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Register students to see them here
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredStudents.map((student) => (
                <div
                  key={student.id}
                  className="p-4 rounded-2xl bg-card border border-border hover:border-foreground/10 transition-all duration-200 group"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-muted flex items-center justify-center text-sm font-semibold">
                        {student.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{student.name}</p>
                        <p className="text-xs text-muted-foreground">
                          Roll #{student.rollNumber} · {student.course}
                        </p>
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="opacity-0 group-hover:opacity-100 transition-opacity rounded-xl h-8 w-8"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-xl">
                        <DropdownMenuItem onClick={() => setSelectedStudent(student)}>
                          <QrCode className="w-4 h-4 mr-2" /> View QR Code
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => downloadQRCode(student)}>
                          <Download className="w-4 h-4 mr-2" /> Download QR
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => downloadSingleStudentExcel({ id: student.id, name: student.name, course: student.course, rollNumber: student.rollNumber, classId: student.classId })}>
                          <FileSpreadsheet className="w-4 h-4 mr-2" /> Export Attendance
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDelete(student)} className="text-destructive focus:text-destructive">
                          <Trash2 className="w-4 h-4 mr-2" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="mt-3 pt-3 border-t border-border/60 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Mail className="w-3 h-3" />
                      <span className="truncate">{student.email}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Phone className="w-3 h-3" />
                      {student.parentPhone}
                    </div>
                    <p className="text-[11px] text-muted-foreground/70">
                      Registered {formatDate(student.registeredAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* QR Code Dialog */}
      <Dialog open={!!selectedStudent} onOpenChange={() => setSelectedStudent(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>{selectedStudent?.name}</DialogTitle>
            <DialogDescription>
              Roll #{selectedStudent?.rollNumber} · {selectedStudent?.course}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center py-4">
            {selectedStudent && (
              <>
                <div className="p-5 bg-card rounded-2xl border border-border">
                  <img
                    src={selectedStudent.qrCodeDataUrl}
                    alt="Student QR Code"
                    className="w-64 h-64"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground mt-4 font-mono">
                  {selectedStudent.id}
                </p>
                <Button
                  variant="default"
                  className="mt-4 rounded-xl h-10"
                  onClick={() => downloadQRCode(selectedStudent)}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download QR Code
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
