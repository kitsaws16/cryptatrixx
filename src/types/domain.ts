export interface StudentProfile {
  name: string
  className: string
  section: string
  schoolEmail: string
}

export interface LeaderboardEntry {
  rank: number
  name: string
  className: string
  section: string
  points: number
  levelsSolved: number
  isCurrentStudent?: boolean
}

export interface CompetitionSummary {
  title: string
  status: 'upcoming' | 'live' | 'ended'
  endsAt: string
  participants: number
  levels: number
}