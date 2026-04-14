import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { SeatInfo, SeatStatus } from '@/lib/attendanceStore';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface ClassSeatGridProps {
  grid: SeatInfo[][];
  className?: string;
}

const statusConfig: Record<SeatStatus, { bg: string; border: string; text: string; label: string }> = {
  present: { bg: 'bg-foreground', border: 'border-foreground', text: 'text-background', label: 'Present' },
  absent: { bg: 'bg-card', border: 'border-border', text: 'text-foreground', label: 'Absent' },
  not_marked: { bg: 'bg-muted', border: 'border-border/60', text: 'text-muted-foreground', label: 'Not Registered' },
};

function SeatCell({ seat }: { seat: SeatInfo }) {
  const config = statusConfig[seat.status];

  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn(
              'flex flex-col items-center justify-center',
              'w-12 h-12 sm:w-14 sm:h-14 rounded-xl border cursor-pointer transition-all duration-150 hover:scale-105',
              config.bg, config.border
            )}
          >
            <span className={cn('font-semibold text-sm', config.text)}>
              {seat.rollNumber.toString().padStart(2, '0')}
            </span>
            {seat.student && (
              <span className={cn('text-[9px] truncate max-w-[90%]', config.text, 'opacity-70')}>
                {seat.student.name.split(' ')[0]}
              </span>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="rounded-xl">
          {seat.student ? (
            <div className="text-sm">
              <p className="font-medium">{seat.student.name}</p>
              <p className="text-muted-foreground">Roll {seat.rollNumber} — {config.label}</p>
            </div>
          ) : (
            <p className="text-muted-foreground">Seat {seat.rollNumber} — Not Registered</p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function ClassSeatGrid({ grid, className }: ClassSeatGridProps) {
  return (
    <div className={cn('flex flex-col items-center gap-3', className)}>
      <div className="w-full max-w-xs mb-3">
        <div className="h-1.5 rounded-full bg-border" />
        <p className="text-[10px] text-center text-muted-foreground mt-1.5 uppercase tracking-wider">Board</p>
      </div>

      <div className="flex flex-col gap-2">
        {grid.map((row, rowIndex) => (
          <div key={rowIndex} className="flex gap-1.5 sm:gap-2 justify-center">
            <span className="w-5 flex items-center justify-center text-[10px] text-muted-foreground font-medium">
              {rowIndex + 1}
            </span>
            {row.map((seat) => (
              <SeatCell key={seat.rollNumber} seat={seat} />
            ))}
          </div>
        ))}
      </div>

      <div className="flex gap-5 mt-4 pt-4 border-t border-border">
        {Object.entries(statusConfig).map(([status, config]) => (
          <div key={status} className="flex items-center gap-2">
            <div className={cn('w-3.5 h-3.5 rounded-md border', config.bg, config.border)} />
            <span className="text-xs text-muted-foreground">{config.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
