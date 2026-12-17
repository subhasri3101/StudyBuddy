import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import { CelebrationProvider } from './context/CelebrationContext'
import { SubjectsProvider } from './context/SubjectsContext'
import { SyllabusAlarmProvider } from './context/SyllabusAlarmContext'
import { LanguageProvider } from './i18n/LanguageContext'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import DashboardPage from './pages/planner/DashboardPage'
import NotesTasksPage from './pages/planner/NotesTasksPage'
import ProfilePage from './pages/planner/ProfilePage'
import RewardsBreakPage from './pages/planner/RewardsBreakPage'
import StudyPlanPage from './pages/planner/StudyPlanPage'
import SubjectsPage from './pages/planner/SubjectsPage'
import TimetablePage from './pages/planner/TimetablePage'

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <SubjectsProvider>
          <CelebrationProvider>
            <SyllabusAlarmProvider>
              <BrowserRouter>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />

                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <DashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/subjects"
                    element={
                      <ProtectedRoute>
                        <SubjectsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/timetable"
                    element={
                      <ProtectedRoute>
                        <TimetablePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/notes"
                    element={
                      <ProtectedRoute>
                        <NotesTasksPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/study-plan"
                    element={
                      <ProtectedRoute>
                        <StudyPlanPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/rewards"
                    element={
                      <ProtectedRoute>
                        <RewardsBreakPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <ProfilePage />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="/student/dashboard" element={<Navigate to="/dashboard" replace />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </BrowserRouter>
            </SyllabusAlarmProvider>
          </CelebrationProvider>
        </SubjectsProvider>
      </AuthProvider>
    </LanguageProvider>
  )
}
