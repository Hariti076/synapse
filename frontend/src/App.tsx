import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { AuthProvider } from './lib/auth'
import { Graph } from './pages/Graph'
import { Handover } from './pages/Handover'
import { Incidents } from './pages/Incidents'
import { Landing } from './pages/Landing'
import { LearningLab } from './pages/LearningLab'
import { Memories } from './pages/Memories'
import { AgentConsole } from './pages/AgentConsole'
import { Overview } from './pages/Overview'
import { Preflight } from './pages/Preflight'
import { Settings } from './pages/Settings'
import { SignIn } from './pages/SignIn'
import { SignUp } from './pages/SignUp'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<AgentConsole />} />
            <Route path="overview" element={<Overview />} />
            <Route path="memories" element={<Memories />} />
            <Route path="incidents" element={<Incidents />} />
            <Route path="preflight" element={<Preflight />} />
            <Route path="graph" element={<Graph />} />
            <Route path="handover" element={<Handover />} />
            <Route path="learning-lab" element={<LearningLab />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
