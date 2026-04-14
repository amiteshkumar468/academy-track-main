import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { seedDemoData, clearDemoData, SeedProgress } from '@/lib/seedDemoData';
import { useToast } from '@/hooks/use-toast';
import { Database, Trash2, Loader2 } from 'lucide-react';

export default function SeedData() {
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [progress, setProgress] = useState<SeedProgress | null>(null);
  const { toast } = useToast();

  const handleSeed = async () => {
    setLoading(true);
    try {
      const result = await seedDemoData(setProgress);
      toast({
        title: 'Demo Data Created',
        description: `${result.studentsCreated} students, ${result.attendanceCreated} attendance records`,
      });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
      setProgress(null);
    }
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      await clearDemoData();
      toast({ title: 'Demo Data Cleared', description: 'All demo students and records removed' });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-lg">
      <h1 className="text-lg font-semibold mb-1">Demo Data Management</h1>
      <p className="text-sm text-muted-foreground mb-6">
        Seed 20 students across multiple classes with 7 days of attendance records.
      </p>

      <div className="border border-border rounded-md p-5 space-y-4">
        {progress && (
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground capitalize">{progress.phase}</p>
            <p>{progress.message}</p>
          </div>
        )}

        <Button onClick={handleSeed} disabled={loading || clearing} className="w-full">
          {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Seeding...</> : <><Database className="w-4 h-4" /> Seed Demo Data</>}
        </Button>

        <Button onClick={handleClear} disabled={loading || clearing} variant="outline" className="w-full">
          {clearing ? <><Loader2 className="w-4 h-4 animate-spin" /> Clearing...</> : <><Trash2 className="w-4 h-4" /> Clear Demo Data</>}
        </Button>
      </div>
    </div>
  );
}
