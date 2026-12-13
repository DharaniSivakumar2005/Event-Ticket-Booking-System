import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import {
  AdminRoute,
  GuestOnlyRoute,
  ProtectedRoute,
} from './components/RouteGuards';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { EventsPage } from './pages/EventsPage';
import { MyBookingsPage } from './pages/MyBookingsPage';

function ProtectedShell({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <Navbar />
      {children}
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                <GuestOnlyRoute>
                  <AuthPage mode="login" />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <GuestOnlyRoute>
                  <AuthPage mode="register" />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedShell>
                  <EventsPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/bookings"
              element={
                <ProtectedShell>
                  <MyBookingsPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <Navbar />
                  <AdminPage />
                </AdminRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
