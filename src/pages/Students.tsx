import { StudentManagement } from '@/components/StudentManagement';

export default function Students() {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Students</h1>
        <p className="page-subtitle">View attendance by class with seat visualization</p>
      </div>
      <StudentManagement />
    </div>
  );
}
