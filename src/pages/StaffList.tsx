import { useState, useEffect } from 'react';
import { getStaffMembers, deleteStaff, Staff } from '@/lib/staffStore';
import { Button } from '@/components/ui/button';
import { Trash2, Loader2, Download, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

export default function StaffList() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingIds, setDeletingIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    getStaffMembers().then((data) => { setStaff(data); setIsLoading(false); });
  }, []);

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this staff member?')) return;
    setDeletingIds((s) => [...s, id]);
    try {
      const ok = await deleteStaff(id);
      if (!ok) throw new Error('Failed');
      setStaff((prev) => prev.filter((s) => s.id !== id));
      toast.success('Staff deleted');
    } catch {
      toast.error('Failed to delete');
    } finally {
      setDeletingIds((s) => s.filter((x) => x !== id));
    }
  };

  const downloadQR = (s: Staff) => {
    const link = document.createElement('a');
    link.href = s.qrCodeDataUrl;
    link.download = `qr-staff-${s.name.replace(/\s+/g, '-').toLowerCase()}.png`;
    link.click();
  };

  const filtered = staff.filter((s) => {
    const q = search.toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q) || s.department.toLowerCase().includes(q);
  });

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Staff Members</h1>
        <p className="page-subtitle">{isLoading ? 'Loading...' : `${filtered.length} staff members`}</p>
      </div>

      <div className="relative mb-5">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search staff..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 h-10 rounded-xl" />
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-hidden overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Name</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider hidden sm:table-cell">Email</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Role</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider hidden sm:table-cell">Department</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">QR</th>
              <th className="text-left py-3.5 px-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">{isLoading ? 'Loading...' : 'No staff found'}</td></tr>
            ) : filtered.map((s) => (
              <tr key={s.id} className="border-b border-border last:border-0 hover:bg-muted/40 transition-colors">
                <td className="py-3 px-4 font-medium">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">{s.name.charAt(0)}</div>
                    <div>
                      <span>{s.name}</span>
                      <p className="text-xs text-muted-foreground sm:hidden">{s.email}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 text-muted-foreground hidden sm:table-cell">{s.email}</td>
                <td className="py-3 px-4"><Badge variant="secondary" className="text-[10px]">{s.role}</Badge></td>
                <td className="py-3 px-4 text-muted-foreground hidden sm:table-cell">{s.department}</td>
                <td className="py-3 px-4">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => downloadQR(s)}>
                    <Download className="w-3.5 h-3.5" />
                  </Button>
                </td>
                <td className="py-3 px-4">
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10" disabled={deletingIds.includes(s.id)} onClick={() => handleDelete(s.id)}>
                    {deletingIds.includes(s.id) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
