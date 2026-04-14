import { TeacherRegistration } from '@/components/TeacherRegistration';

export default function TeacherRegister() {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Register Teacher</h1>
        <p className="page-subtitle">Add a new faculty member and generate their QR code</p>
      </div>
      <TeacherRegistration />
    </div>
  );
}
