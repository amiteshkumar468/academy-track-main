import { useState, useEffect } from 'react';
import { UserPlus, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { registerTeacher, Teacher } from '@/lib/teacherStore';
import { getClasses, InstituteClass } from '@/lib/classStore';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';

export function TeacherRegistration({ onRegistered }: { onRegistered?: (t: Teacher) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [classes, setClasses] = useState<InstituteClass[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [registered, setRegistered] = useState<Teacher | null>(null);

  useEffect(() => {
    getClasses().then(setClasses);
  }, []);

  const toggleClass = (id: string) => {
    setSelectedClasses((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject.trim()) {
      toast.error('Name, email, and subject are required');
      return;
    }
    setIsLoading(true);
    try {
      const teacher = await registerTeacher(name.trim(), email.trim(), phone.trim(), subject.trim(), selectedClasses);
      setRegistered(teacher);
      onRegistered?.(teacher);
      toast.success(`${name} registered as teacher`);
      setName(''); setEmail(''); setPhone(''); setSubject(''); setSelectedClasses([]);
    } catch (err: any) {
      toast.error(err.message || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  const downloadQR = () => {
    if (!registered) return;
    const link = document.createElement('a');
    link.href = registered.qrCodeDataUrl;
    link.download = `qr-teacher-${registered.name.replace(/\s+/g, '-')}.png`;
    link.click();
  };

  if (registered) {
    return (
      <div className="w-full max-w-[460px] mx-auto rounded-2xl border border-border bg-card p-6 text-center space-y-5">
        <div className="w-14 h-14 rounded-full bg-success/10 flex items-center justify-center mx-auto">
          <UserPlus className="w-6 h-6 text-success" />
        </div>
        <div>
          <h3 className="font-semibold text-lg">{registered.name}</h3>
          <p className="text-sm text-muted-foreground">{registered.subject}</p>
        </div>
        <div className="inline-block rounded-2xl border border-border p-4 bg-card">
          <img src={registered.qrCodeDataUrl} alt="QR Code" className="w-52 h-52 mx-auto" loading="lazy" />
        </div>
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1 h-11 rounded-xl" onClick={() => setRegistered(null)}>
            Register Another
          </Button>
          <Button className="flex-1 h-11 rounded-xl" onClick={downloadQR}>
            <Download className="w-4 h-4" /> Download QR
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-[460px] mx-auto space-y-5 rounded-2xl border border-border bg-card p-6">
      <div className="space-y-2">
        <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Full Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. Rajesh Kumar" className="h-11 rounded-xl" />
      </div>
      <div className="space-y-2">
        <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Email</Label>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teacher@institute.com" className="h-11 rounded-xl" />
      </div>
      <div className="space-y-2">
        <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Phone</Label>
        <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 9876543210" className="h-11 rounded-xl" />
      </div>
      <div className="space-y-2">
        <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Subject</Label>
        <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Physics / Chemistry / Mathematics" className="h-11 rounded-xl" />
      </div>
      <div className="space-y-2">
        <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Assigned Classes</Label>
        <div className="max-h-40 overflow-y-auto space-y-2 rounded-xl border border-border p-3">
          {classes.length === 0 ? (
            <p className="text-xs text-muted-foreground">No classes created yet</p>
          ) : (
            classes.map((cls) => (
              <label key={cls.id} className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox checked={selectedClasses.includes(cls.id)} onCheckedChange={() => toggleClass(cls.id)} />
                <span>{cls.name}</span>
                <span className="text-xs text-muted-foreground ml-auto">{cls.category}</span>
              </label>
            ))
          )}
        </div>
      </div>
      <Button type="submit" className="w-full h-11 rounded-xl" disabled={isLoading}>
        {isLoading ? 'Registering...' : <><UserPlus className="w-4 h-4" /> Register Teacher</>}
      </Button>
    </form>
  );
}
