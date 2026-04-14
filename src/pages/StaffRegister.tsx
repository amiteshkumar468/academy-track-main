import { StaffRegistration } from '@/components/StaffRegistration';

export default function StaffRegister() {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Register Staff</h1>
        <p className="page-subtitle">Add a new staff member and generate their QR code</p>
      </div>
      <StaffRegistration />
    </div>
  );
}
