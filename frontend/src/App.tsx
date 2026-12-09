import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import DisplayPage from './pages/display/DisplayPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import LandingPage from './pages/landing/LandingPage';
import LoginPage from './pages/auth/LoginPage';

import { isAuthenticated } from './services/authService';

function ProtectedAdmin() {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  return <AdminDashboard />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />

        <Route path="/display" element={<DisplayPage />} />

        <Route path="/login" element={<LoginPage />} />

        <Route path="/admin" element={<ProtectedAdmin />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
