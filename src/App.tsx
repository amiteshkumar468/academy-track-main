import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import Register from "./pages/Register";
import Students from "./pages/Students";
import Logs from "./pages/Logs";
import NotFound from "./pages/NotFound";
import ParentLogin from "./pages/ParentLogin";
import ParentDashboard from "./pages/ParentDashboard";
import SeedData from "./pages/SeedData";
import StaffRegister from "./pages/StaffRegister";
import StaffList from "./pages/StaffList";
import TeacherRegister from "./pages/TeacherRegister";
import TeacherList from "./pages/TeacherList";
import ClassManagement from "./pages/ClassManagement";
import AdminControls from "./pages/AdminControls";

const queryClient = new QueryClient();

function AppLayout() {
  const location = useLocation();
  const isParentRoute = location.pathname.startsWith('/parent');

  return (
    <div className="min-h-screen bg-background">
      {!isParentRoute && <Navigation />}
      <main className={!isParentRoute ? 'md:ml-[260px]' : ''}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/register" element={<Register />} />
          <Route path="/students" element={<Students />} />
          <Route path="/logs" element={<Logs />} />
          <Route path="/parent" element={<ParentLogin />} />
          <Route path="/parent/dashboard" element={<ParentDashboard />} />
          <Route path="/seed" element={<SeedData />} />
          <Route path="/staff/register" element={<StaffRegister />} />
          <Route path="/staff/list" element={<StaffList />} />
          <Route path="/teachers/register" element={<TeacherRegister />} />
          <Route path="/teachers/list" element={<TeacherList />} />
          <Route path="/classes" element={<ClassManagement />} />
          <Route path="/admin" element={<AdminControls />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AppLayout />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
