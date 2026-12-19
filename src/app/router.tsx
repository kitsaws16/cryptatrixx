import { createBrowserRouter } from 'react-router-dom'
import ModeratorLayout from '../layouts/ModeratorLayout'
import StudentLayout from '../layouts/StudentLayout'
import LoginPage from '../features/auth/pages/LoginPage'
import ModeratorLoginPage from '../features/auth/pages/ModeratorLoginPage'
import DashboardPage from '../features/student/pages/DashboardPage'
import LeaderboardPage from '../features/student/pages/LeaderboardPage'
import LevelPage from '../features/student/pages/LevelPage'
import ModeratorDashboardPage from '../features/moderator/pages/ModeratorDashboardPage'
import ModeratorLeaderboardPage from '../features/moderator/pages/ModeratorLeaderboardPage'
import ModeratorChallengesPage from '../features/moderator/pages/ModeratorChallengesPage'
import ModeratorParticipantsPage from '../features/moderator/pages/ModeratorParticipantsPage'
import LandingPage from '../features/landing/pages/LandingPage'
import StudentRouteGuard from '../features/auth/components/StudentRouteGuard'
import GuestRouteGuard from '../features/auth/components/GuestRouteGuard'
import ModeratorRouteGuard from '../features/auth/components/ModeratorRouteGuard'
import CompleteStudentProfilePage from '../features/auth/pages/CompleteStudentProfilePage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    element: <GuestRouteGuard />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },
  {
    element: <StudentRouteGuard />,
    children: [{
      element: <StudentLayout />,
      children: [
        { path: '/dashboard', element: <DashboardPage /> },
        { path: '/level/:levelId', element: <LevelPage /> },
        { path: '/leaderboard', element: <LeaderboardPage /> },
      ],
    }],
  },
  {
    element: <StudentRouteGuard mode="profile-completion" />,
    children: [{ path: '/complete-profile', element: <CompleteStudentProfilePage /> }],
  },
  {
    element: <ModeratorRouteGuard mode="login" />,
    children: [{ path: '/mod/login', element: <ModeratorLoginPage /> }],
  },
  {
    element: <ModeratorRouteGuard />,
    children: [{
      element: <ModeratorLayout />,
      children: [
        { path: '/mod/dashboard', element: <ModeratorDashboardPage /> },
        { path: '/mod/participants', element: <ModeratorParticipantsPage /> },
        { path: '/mod/challenges', element: <ModeratorChallengesPage /> },
        { path: '/mod/leaderboard', element: <ModeratorLeaderboardPage /> },
      ],
    }],
  },
  {
    path: '*',
    element: (
      <main className="not-found-page">
        <p className="eyebrow">Crypt@trix</p>
        <h1>Page not found</h1>
        <p>This address does not match an available page.</p>
        <a className="button button-primary" href="/login">Return to sign in</a>
      </main>
    ),
  },
])