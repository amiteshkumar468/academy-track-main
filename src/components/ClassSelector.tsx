import { useState, useEffect } from 'react';
import { getClasses, InstituteClass } from '@/lib/classStore';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GraduationCap } from 'lucide-react';

interface ClassSelectorProps {
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}

export function ClassSelector({ value, onValueChange, className }: ClassSelectorProps) {
  const [classes, setClasses] = useState<InstituteClass[]>([]);

  useEffect(() => {
    getClasses().then((data) => {
      setClasses(data);
      // Auto-select first class if current value is not in the list
      if (data.length > 0 && !data.find((c) => c.id === value)) {
        onValueChange(data[0].id);
      }
    });
  }, []);

  const jeeClasses = classes.filter((c) => c.category === 'JEE');
  const neetClasses = classes.filter((c) => c.category === 'NEET');

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger className={className}>
        <div className="flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-muted-foreground" />
          <SelectValue placeholder="Select Class" />
        </div>
      </SelectTrigger>
      <SelectContent>
        {jeeClasses.length > 0 && (
          <>
            <SelectItem value="__jee_header" disabled className="text-xs font-semibold text-muted-foreground">— IIT-JEE —</SelectItem>
            {jeeClasses.map((cls) => (
              <SelectItem key={cls.id} value={cls.id}>
                <div className="flex flex-col">
                  <span>{cls.name}</span>
                  <span className="text-xs text-muted-foreground">{cls.subCategory}</span>
                </div>
              </SelectItem>
            ))}
          </>
        )}
        {neetClasses.length > 0 && (
          <>
            <SelectItem value="__neet_header" disabled className="text-xs font-semibold text-muted-foreground">— NEET —</SelectItem>
            {neetClasses.map((cls) => (
              <SelectItem key={cls.id} value={cls.id}>
                <div className="flex flex-col">
                  <span>{cls.name}</span>
                  <span className="text-xs text-muted-foreground">{cls.subCategory}</span>
                </div>
              </SelectItem>
            ))}
          </>
        )}
        {classes.length === 0 && (
          <SelectItem value="__empty" disabled className="text-sm text-muted-foreground">
            No classes found — create one in Class Management
          </SelectItem>
        )}
      </SelectContent>
    </Select>
  );
}
