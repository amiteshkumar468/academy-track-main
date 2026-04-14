import { useState, useEffect } from 'react';
import { Plus, Trash2, GraduationCap, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { getAllClasses, createClass, deleteClass, InstituteClass } from '@/lib/classStore';
import { toast } from 'sonner';

const SUB_CATEGORIES = ['Foundation (6-10)', '11th', '12th', 'Dropper', 'Crash Course', 'Weekend Batch'];

export default function ClassManagement() {
  const [classes, setClasses] = useState<InstituteClass[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  // Form
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'JEE' | 'NEET'>('JEE');
  const [subCategory, setSubCategory] = useState('');
  const [schedule, setSchedule] = useState('');
  const [facultyName, setFacultyName] = useState('');

  useEffect(() => {
    loadClasses();
  }, []);

  const loadClasses = async () => {
    const data = await getAllClasses();
    setClasses(data);
    setIsLoading(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { toast.error('Class name is required'); return; }
    setIsCreating(true);
    try {
      await createClass(name.trim(), category, subCategory, schedule.trim(), facultyName.trim());
      toast.success('Class created');
      setName(''); setSchedule(''); setFacultyName(''); setSubCategory('');
      loadClasses();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create class');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this class?')) return;
    await deleteClass(id);
    toast.success('Class deleted');
    loadClasses();
  };

  const jeeClasses = classes.filter((c) => c.category === 'JEE');
  const neetClasses = classes.filter((c) => c.category === 'NEET');

  return (
    <div className="page-container space-y-8">
      <div className="page-header">
        <h1 className="page-title">Class Management</h1>
        <p className="page-subtitle">Manage IIT-JEE & NEET batches and classes</p>
      </div>

      {/* Create Form */}
      <form onSubmit={handleCreate} className="rounded-2xl border border-border bg-card p-6 space-y-4 max-w-xl">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Plus className="w-4 h-4" /> Create New Class
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Class Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Foundation Batch A" className="h-10 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Category</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as 'JEE' | 'NEET')}>
              <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="JEE">IIT-JEE</SelectItem>
                <SelectItem value="NEET">NEET</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Sub-Category</Label>
            <Select value={subCategory} onValueChange={setSubCategory}>
              <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                {SUB_CATEGORIES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Faculty</Label>
            <Input value={facultyName} onChange={(e) => setFacultyName(e.target.value)} placeholder="Faculty name" className="h-10 rounded-xl" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Schedule</Label>
            <Input value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder="e.g. Mon-Fri 9AM-1PM" className="h-10 rounded-xl" />
          </div>
        </div>
        <Button type="submit" className="h-10 rounded-xl" disabled={isCreating}>
          {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Create Class
        </Button>
      </form>

      {/* Class Lists */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {[{ title: 'IIT-JEE Batches', items: jeeClasses, color: 'bg-blue-100 text-blue-700' }, { title: 'NEET Batches', items: neetClasses, color: 'bg-emerald-100 text-emerald-700' }].map((group) => (
            <div key={group.title} className="rounded-2xl border border-border bg-card">
              <div className="px-5 py-4 border-b border-border flex items-center gap-2">
                <GraduationCap className="w-4.5 h-4.5 text-muted-foreground" />
                <h3 className="font-semibold text-sm">{group.title}</h3>
                <Badge variant="secondary" className="ml-auto text-[10px]">{group.items.length}</Badge>
              </div>
              {group.items.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No classes yet</p>
              ) : (
                <div className="divide-y divide-border">
                  {group.items.map((cls) => (
                    <div key={cls.id} className="px-5 py-3.5 flex items-center gap-3 hover:bg-muted/40 transition-colors">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{cls.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {cls.subCategory && <Badge className={`text-[10px] px-1.5 py-0 ${group.color}`}>{cls.subCategory}</Badge>}
                          {cls.facultyName && <span className="text-xs text-muted-foreground">{cls.facultyName}</span>}
                        </div>
                        {cls.schedule && <p className="text-xs text-muted-foreground mt-0.5">{cls.schedule}</p>}
                      </div>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:bg-destructive/10" onClick={() => handleDelete(cls.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
