import type {
  CompetitionSummary,
  LeaderboardEntry,
  StudentProfile,
} from '../types/domain'

export const studentProfile: StudentProfile = {
  name: 'Aanya Sharma',
  className: '9',
  section: 'B',
  schoolEmail: 'aanya.sharma@school.edu',
}

export const leaderboard: LeaderboardEntry[] = [
  { rank: 1, name: 'Rohan Mehta', className: '9', section: 'A', points: 3400, levelsSolved: 4 },
  { rank: 2, name: 'Sara Iyer', className: '10', section: 'C', points: 3200, levelsSolved: 4 },
  { rank: 3, name: 'Aanya Sharma', className: '9', section: 'B', points: 2700, levelsSolved: 3, isCurrentStudent: true },
  { rank: 4, name: 'Kabir Das', className: '9', section: 'A', points: 2400, levelsSolved: 3 },
  { rank: 5, name: 'Mira Thomas', className: '8', section: 'B', points: 2200, levelsSolved: 3 },
]

export const competition: CompetitionSummary = {
  title: 'Crypt@trix 2026',
  status: 'live',
  endsAt: 'Today, 4:00 PM',
  participants: 128,
  levels: 5,
}

export const recentParticipants = [
  { name: 'Rohan Mehta', className: '9A', levelsSolved: 4, points: 3400, status: 'Active' },
  { name: 'Sara Iyer', className: '10C', levelsSolved: 4, points: 3200, status: 'Active' },
  { name: 'Aanya Sharma', className: '9B', levelsSolved: 3, points: 2700, status: 'Active' },
  { name: 'Kabir Das', className: '9A', levelsSolved: 3, points: 2400, status: 'Active' },
]