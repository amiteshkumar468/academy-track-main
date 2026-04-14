import { useState, useEffect, useCallback } from 'react';
import { Users, UserCheck, UserX, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ClassSelector } from './ClassSelector';
import { ClassSeatGrid } from './ClassSeatGrid';
import {
  getClassSeatGrid,
  getClassAttendanceStats,
  getTodayDateKey,
  SeatInfo,
} from '@/lib/supabaseStore';
import { Input } from '@/components/ui/input';

export function StudentManagement() {
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedDate, setSelectedDate] = useState(getTodayDateKey());
  const [grid, setGrid] = useState<SeatInfo[][]>([]);
  const [stats, setStats] = useState({ totalStrength: 0, present: 0, absent: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [className, setClassName] = useState('');

  const refreshData = useCallback(async () => {
    if (!selectedClass) { setIsLoading(false); return; }
    setIsLoading(true);
    try {
      const [newGrid, newStats] = await Promise.all([
        getClassSeatGrid(selectedClass, selectedDate),
        getClassAttendanceStats(selectedClass, selectedDate),
      ]);
      setGrid(newGrid);
      setStats(newStats);
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [selectedClass, selectedDate]);

  useEffect(() => {
    refreshData();
    const interval = setInterval(refreshData, 5000);
    return () => clearInterval(interval);
  }, [refreshData]);

  return (
    <div className="w-full max-w-5xl mx-auto space-y-5">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <ClassSelector value={selectedClass} onValueChange={setSelectedClass} className="w-full sm:w-[260px] h-10 rounded-xl" />
          <Input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="h-10 w-full sm:w-[170px] rounded-xl" />
        </div>
        <Button variant="outline" size="icon" onClick={refreshData} disabled={isLoading} className="h-10 w-10 rounded-xl">
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {/* Stats */}
      {selectedClass && (
        <div className="grid grid-cols-3 gap-4">
          <div className="stat-card flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-foreground/5 flex items-center justify-center">
              <Users className="w-5 h-5 text-foreground/70" />
            </div>
            <div>
              <p className="text-2xl font-semibold">{stats.totalStrength}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </div>
          </div>
          <div className="stat-card flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <UserCheck className="w-5 h-5 text-success" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-success">{stats.present}</p>
              <p className="text-xs text-muted-foreground">Present</p>
            </div>
          </div>
          <div className="stat-card flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center">
              <UserX className="w-5 h-5 text-destructive" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-destructive">{stats.absent}</p>
              <p className="text-xs text-muted-foreground">Absent</p>
            </div>
          </div>
        </div>
      )}

      {/* Grid */}
      <div className="rounded-2xl border border-border bg-card p-6">
        {!selectedClass ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-sm">Select a class to view attendance</p>
          </div>
        ) : grid.length > 0 ? (
          <ClassSeatGrid grid={grid} />
        ) : (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-sm">
              {isLoading ? 'Loading...' : 'No students registered in this class'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
