import { useState, useEffect } from 'react';
import { UserPlus, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { registerStudent, Student } from '@/lib/supabaseStore';
import { getClasses, InstituteClass } from '@/lib/classStore';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

interface StudentRegistrationProps {
  onStudentRegistered?: (student: Student) => void;
}

export function StudentRegistration({ onStudentRegistered }: StudentRegistrationProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [course, setCourse] = useState('');
  const [classId, setClassId] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [registeredStudent, setRegisteredStudent] = useState<Student | null>(null);
  const [classes, setClasses] = useState<InstituteClass[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    getClasses().then((data) => {
      setClasses(data);
      if (data.length > 0 && !classId) setClassId(data[0].id);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !course.trim() || !classId || !parentEmail.trim()) {
      toast({ title: 'Validation Error', description: 'Please fill in all fields', variant: 'destructive' });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      toast({ title: 'Invalid Email', description: 'Please enter a valid email', variant: 'destructive' });
      return;
    }
    if (!emailRegex.test(parentEmail)) {
      toast({ title: 'Invalid Parent Email', description: 'Please enter a valid parent email', variant: 'destructive' });
      return;
    }

    setIsLoading(true);
    try {
      const student = await registerStudent(name.trim(), email.trim(), course.trim(), classId, parentEmail.trim());
      setRegisteredStudent(student);
      onStudentRegistered?.(student);
      toast({ title: 'Student Registered!', description: `${name} — Roll No. ${student.rollNumber}` });
      setName(''); setEmail(''); setCourse(''); setParentEmail('');
    } catch (error: any) {
      toast({ title: 'Registration Failed', description: error?.message || 'An error occurred', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const downloadQRCode = () => {
    if (!registeredStudent) return;
    const link = document.createElement('a');
    link.href = registeredStudent.qrCodeDataUrl;
    link.download = `qr-${registeredStudent.name.replace(/\s+/g, '-')}.png`;
    link.click();
  };

  // Group classes by category
  const jeeClasses = classes.filter((c) => c.category === 'JEE');
  const neetClasses = classes.filter((c) => c.category === 'NEET');

  return (
    <div className="w-full max-w-[460px] mx-auto">
      {!registeredStudent ? (
        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-border bg-card p-6">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Full Name</Label>
            <Input id="name" placeholder="John Doe" value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Email Address</Label>
            <Input id="email" type="email" placeholder="john@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="class" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Class / Batch</Label>
            <Select value={classId} onValueChange={setClassId}>
              <SelectTrigger className="h-11 rounded-xl"><SelectValue placeholder="Select Class" /></SelectTrigger>
              <SelectContent>
                {jeeClasses.length > 0 && (
                  <>
                    <SelectItem value="__jee_header" disabled className="text-xs font-semibold text-muted-foreground">— IIT-JEE —</SelectItem>
                    {jeeClasses.map((cls) => (
                      <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
                    ))}
                  </>
                )}
                {neetClasses.length > 0 && (
                  <>
                    <SelectItem value="__neet_header" disabled className="text-xs font-semibold text-muted-foreground">— NEET —</SelectItem>
                    {neetClasses.map((cls) => (
                      <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
                    ))}
                  </>
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="course" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Course / Subject</Label>
            <Input id="course" placeholder="IIT-JEE Advanced / NEET UG" value={course} onChange={(e) => setCourse(e.target.value)} className="h-11 rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="parentEmail" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Parent's Email</Label>
            <Input id="parentEmail" type="email" placeholder="parent@example.com" value={parentEmail} onChange={(e) => setParentEmail(e.target.value)} className="h-11 rounded-xl" />
            <p className="text-xs text-muted-foreground">Notifications will be sent to this email</p>
          </div>
          <Button type="submit" className="w-full h-11 rounded-xl text-sm font-medium" disabled={isLoading}>
            {isLoading ? 'Registering...' : (
              <><UserPlus className="w-4 h-4" /> Register Student</>
            )}
          </Button>
        </form>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-6 text-center space-y-5">
          <div>
            <div className="w-14 h-14 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-3">
              <UserPlus className="w-6 h-6 text-success" />
            </div>
            <h3 className="font-semibold text-lg">{registeredStudent.name}</h3>
            <p className="text-sm text-muted-foreground">Roll No: {registeredStudent.rollNumber}</p>
            <p className="text-sm text-muted-foreground">{registeredStudent.course}</p>
          </div>
          <div className="inline-block rounded-2xl border border-border p-4 bg-card">
            <img src={registeredStudent.qrCodeDataUrl} alt="QR Code" className="w-52 h-52 mx-auto" loading="lazy" />
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1 h-11 rounded-xl" onClick={() => setRegisteredStudent(null)}>
              Register Another
            </Button>
            <Button className="flex-1 h-11 rounded-xl" onClick={downloadQRCode}>
              <Download className="w-4 h-4" /> Download QR
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
