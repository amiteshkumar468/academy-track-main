import { NavLink, useLocation } from 'react-router-dom';
import { QrCode, LayoutDashboard, UserPlus, Users, ClipboardList, Menu, X, Receipt, Database, ChevronRight, Briefcase, UserCog, GraduationCap, BookOpen, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const navGroups = [
  {
    label: 'Core',
    items: [
      { path: '/', label: 'Scanner', icon: QrCode, description: 'Scan QR codes' },
      { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, description: 'Overview & stats' },
      { path: '/logs', label: 'Attendance Logs', icon: ClipboardList, description: 'All records' },
    ],
  },
  {
    label: 'Students',
    items: [
      { path: '/register', label: 'Register Student', icon: UserPlus, description: 'Add students' },
      { path: '/students', label: 'Student List', icon: Users, description: 'Manage roster' },
    ],
  },
  {
    label: 'Faculty & Staff',
    items: [
      { path: '/teachers/register', label: 'Register Teacher', icon: GraduationCap, description: 'Add faculty' },
      { path: '/teachers/list', label: 'Faculty List', icon: BookOpen, description: 'View faculty' },
      { path: '/staff/register', label: 'Register Staff', icon: UserCog, description: 'Add staff' },
      { path: '/staff/list', label: 'Staff List', icon: Briefcase, description: 'View staff' },
    ],
  },
  {
    label: 'Institute',
    items: [
      { path: '/classes', label: 'Class Management', icon: GraduationCap, description: 'JEE/NEET batches' },
      { path: '/admin', label: 'Admin Controls', icon: ShieldCheck, description: 'QR access' },
      { path: '/seed', label: 'Seed Data', icon: Database, description: 'Demo data' },
    ],
  },
];

const allItems = navGroups.flatMap((g) => g.items);

export function Navigation() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 bottom-0 w-[260px] flex-col border-r border-border bg-card z-50">
        <div className="flex items-center gap-3 px-6 h-16 border-b border-border">
          <div className="w-8 h-8 rounded-xl bg-foreground flex items-center justify-center">
            <GraduationCap className="w-4 h-4 text-background" />
          </div>
          <div>
            <p className="font-semibold text-sm tracking-tight">Excellent Career</p>
            <p className="text-[11px] text-muted-foreground">Institute Management</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="px-3 text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">{group.label}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-all duration-150',
                        isActive
                          ? 'bg-foreground text-background font-medium shadow-sm'
                          : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                      )}
                    >
                      <item.icon className="w-[18px] h-[18px] flex-shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {isActive && <ChevronRight className="w-3.5 h-3.5 opacity-60" />}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-border">
          <div className="rounded-xl bg-muted/60 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">IIT-JEE & NEET</p>
            <div className="flex items-center gap-1.5 mt-1">
              <div className="w-1.5 h-1.5 rounded-full bg-success" />
              <span className="text-xs text-foreground">System Online</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-50 w-full border-b border-border bg-card/90 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-foreground flex items-center justify-center">
              <GraduationCap className="w-3.5 h-3.5 text-background" />
            </div>
            <span className="font-semibold text-sm">Excellent Career</span>
          </div>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl hover:bg-accent transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav className="border-t border-border bg-card p-3 space-y-3 max-h-[70vh] overflow-y-auto">
            {navGroups.map((group) => (
              <div key={group.label}>
                <p className="px-3 text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">{group.label}</p>
                {group.items.map((item) => {
                  const isActive = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors',
                        isActive
                          ? 'bg-foreground text-background font-medium'
                          : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                      )}
                    >
                      <item.icon className="w-[18px] h-[18px]" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>
        )}
      </header>
    </>
  );
}
