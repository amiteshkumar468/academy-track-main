import { useState, useEffect } from 'react';
import { Shield, ShieldOff, Search, UserX, UserCheck, Loader2, Trash2, AlertTriangle } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { getStudents, Student } from '@/lib/supabaseStore';
import { supabase } from '@/integrations/supabase/client';
import {
  getGlobalScanEnabled,
  setGlobalScanEnabled,
  getBlockedStudents,
  blockStudent,
  unblockStudent,
  ScanPermission,
} from '@/lib/scanPermissions';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

export default function AdminControls() {
  const [globalEnabled, setGlobalEnabled] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [blocked, setBlocked] = useState<ScanPermission[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [blockingId, setBlockingId] = useState<string | null>(null);
  const [wipeDialogOpen, setWipeDialogOpen] = useState(false);
  const [wiping, setWiping] = useState(false);

  useEffect(() => {
    (async () => {
      const [g, s, b] = await Promise.all([
        getGlobalScanEnabled(),
        getStudents(),
        getBlockedStudents(),
      ]);
      setGlobalEnabled(g);
      setStudents(s);
      setBlocked(b);
      setLoading(false);
    })();
  }, []);

  const blockedIds = new Set(blocked.filter(b => b.isBlocked).map(b => b.studentId));

  const handleGlobalToggle = async (val: boolean) => {
    setToggling(true);
    const ok = await setGlobalScanEnabled(val);
    if (ok) {
      setGlobalEnabled(val);
      toast.success(val ? 'QR scanning enabled' : 'QR scanning disabled');
    } else {
      toast.error('Failed to update');
    }
    setToggling(false);
  };

  const handleBlock = async (studentId: string) => {
    setBlockingId(studentId);
    const ok = await blockStudent(studentId, 'Blocked by admin');
    if (ok) {
      setBlocked(prev => [...prev, { id: '', globalScanningEnabled: true, studentId, isBlocked: true, reason: 'Blocked by admin' }]);
      toast.success('Student blocked');
    }
    setBlockingId(null);
  };

  const handleUnblock = async (studentId: string) => {
    setBlockingId(studentId);
    const ok = await unblockStudent(studentId);
    if (ok) {
      setBlocked(prev => prev.filter(b => b.studentId !== studentId));
      toast.success('Student unblocked');
    }
    setBlockingId(null);
  };

  const handleWipeAll = async () => {
    setWiping(true);
    try {
      // Delete in order: attendance first, then people, then permissions
      const [a1, a2, a3, a4, a5] = await Promise.all([
        supabase.from('attendance_records').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
        supabase.from('scan_permissions').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
        supabase.from('students').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
        supabase.from('teachers').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
        supabase.from('staff').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
      ]);
      const errors = [a1, a2, a3, a4, a5].filter(r => r.error);
      if (errors.length > 0) {
        console.error('Wipe errors:', errors.map(e => e.error));
        toast.error(`Partial wipe: ${errors.length} table(s) failed`);
      } else {
        toast.success('All data wiped successfully — fresh start!');
        setStudents([]);
        setBlocked([]);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to wipe data');
    } finally {
      setWiping(false);
      setWipeDialogOpen(false);
    }
  };

  const filtered = students.filter(s =>
    !search || s.name.toLowerCase().includes(search.toLowerCase()) || String(s.rollNumber).includes(search)
  );

  if (loading) return (
    <div className="page-container flex items-center justify-center py-20">
      <Loader2 className="w-6 h-6 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Admin Controls</h1>
        <p className="page-subtitle">Manage QR scanning access and student permissions</p>
      </div>

      {/* Global Toggle */}
      <div className="rounded-2xl border border-border bg-card p-6 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {globalEnabled ? (
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                <Shield className="w-6 h-6 text-primary" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
                <ShieldOff className="w-6 h-6 text-destructive" />
              </div>
            )}
            <div>
              <h2 className="text-lg font-semibold">Global QR Scanning</h2>
              <p className="text-sm text-muted-foreground">
                {globalEnabled ? 'All student QR scanning is active' : 'Student QR scanning is disabled — scans return "Access Denied"'}
              </p>
            </div>
          </div>
          <Switch
            checked={globalEnabled}
            onCheckedChange={handleGlobalToggle}
            disabled={toggling}
          />
        </div>
      </div>

      {/* Per-Student Controls */}
      <div className="rounded-2xl border border-border bg-card p-6 mb-6">
        <h2 className="text-lg font-semibold mb-1">Per-Student Access</h2>
        <p className="text-sm text-muted-foreground mb-4">Block or allow specific students from scanning</p>

        <div className="relative mb-4">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search students..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-10 h-10 rounded-xl"
          />
        </div>

        <div className="space-y-2 max-h-[500px] overflow-y-auto">
          {filtered.map(student => {
            const isBlocked = blockedIds.has(student.id);
            const isProcessing = blockingId === student.id;
            return (
              <div
                key={student.id}
                className="flex items-center justify-between p-3 rounded-xl border border-border hover:border-primary/20 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
                    {student.name.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{student.name}</p>
                    <p className="text-xs text-muted-foreground">Roll #{student.rollNumber} · {student.course}</p>
                  </div>
                </div>
                <Button
                  variant={isBlocked ? 'default' : 'outline'}
                  size="sm"
                  className="rounded-xl h-8 gap-1.5"
                  disabled={isProcessing}
                  onClick={() => isBlocked ? handleUnblock(student.id) : handleBlock(student.id)}
                >
                  {isProcessing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isBlocked ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      Unblock
                    </>
                  ) : (
                    <>
                      <UserX className="w-3.5 h-3.5" />
                      Block
                    </>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Data Wipe Section */}
      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
        <div className="flex items-center gap-4 mb-3">
          <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
            <Trash2 className="w-6 h-6 text-destructive" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-destructive">Reset All Data</h2>
            <p className="text-sm text-muted-foreground">
              Delete all students, teachers, staff, attendance records, and scan permissions
            </p>
          </div>
        </div>
        <Button
          variant="destructive"
          className="rounded-xl"
          onClick={() => setWipeDialogOpen(true)}
        >
          <Trash2 className="w-4 h-4 mr-2" />
          Wipe All Data
        </Button>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={wipeDialogOpen} onOpenChange={setWipeDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-5 h-5" />
              Confirm Data Wipe
            </DialogTitle>
            <DialogDescription>
              This will permanently delete <strong>all students, teachers, staff, attendance records, and scan permissions</strong>. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" className="rounded-xl" onClick={() => setWipeDialogOpen(false)} disabled={wiping}>
              Cancel
            </Button>
            <Button variant="destructive" className="rounded-xl" onClick={handleWipeAll} disabled={wiping}>
              {wiping ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Wiping...</> : 'Yes, Wipe Everything'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
