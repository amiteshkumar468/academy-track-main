import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { registerStaff, Staff } from '@/lib/staffStore';
import { QRCodeCard } from './QRCodeCard';

const ROLES = ['Teacher', 'Administrator', 'Lab Assistant', 'Librarian', 'Counselor', 'Security', 'Other'];
const DEPARTMENTS = ['Primary', 'Secondary', 'Science', 'Mathematics', 'English', 'Arts', 'Sports', 'Administration', 'IT', 'Other'];

export function StaffRegistration() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('Teacher');
  const [department, setDepartment] = useState('Primary');
  const [isLoading, setIsLoading] = useState(false);
  const [registeredStaff, setRegisteredStaff] = useState<Staff | null>(null);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !phone.trim()) {
      toast({ title: 'Validation Error', description: 'Please fill in all required fields', variant: 'destructive' });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      toast({ title: 'Invalid Email', description: 'Please enter a valid email', variant: 'destructive' });
      return;
    }

    setIsLoading(true);
    try {
      const staff = await registerStaff(name.trim(), email.trim(), phone.trim(), role, department);
      setRegisteredStaff(staff);
      toast({ title: 'Staff Registered!', description: `${name} — ${role}, ${department}` });
      setName(''); setEmail(''); setPhone('');
    } catch (error: any) {
      toast({ title: 'Registration Failed', description: error?.message || 'An error occurred', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  if (registeredStaff) {
    return (
      <div className="w-full max-w-[460px] mx-auto space-y-4">
        <div className="rounded-2xl border border-border bg-card p-6 text-center">
          <div className="w-14 h-14 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-3">
            <UserPlus className="w-6 h-6 text-success" />
          </div>
          <h3 className="font-semibold text-lg">{registeredStaff.name}</h3>
          <p className="text-sm text-muted-foreground">{registeredStaff.role} • {registeredStaff.department}</p>
          <p className="text-sm text-muted-foreground">{registeredStaff.email}</p>
        </div>
        <QRCodeCard
          name={registeredStaff.name}
          subtitle={`${registeredStaff.role} — ${registeredStaff.department}`}
          qrCodeDataUrl={registeredStaff.qrCodeDataUrl}
        />
        <Button variant="outline" className="w-full h-11 rounded-xl" onClick={() => setRegisteredStaff(null)}>
          Register Another Staff
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[460px] mx-auto">
      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-border bg-card p-6">
        <div className="space-y-2">
          <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Full Name</Label>
          <Input placeholder="Jane Smith" value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl" />
        </div>
        <div className="space-y-2">
          <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Email Address</Label>
          <Input type="email" placeholder="jane@school.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 rounded-xl" />
        </div>
        <div className="space-y-2">
          <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Phone Number</Label>
          <Input type="tel" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11 rounded-xl" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Department</Label>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button type="submit" className="w-full h-11 rounded-xl text-sm font-medium" disabled={isLoading}>
          {isLoading ? 'Registering...' : <><UserPlus className="w-4 h-4" /> Register Staff</>}
        </Button>
      </form>
    </div>
  );
}
