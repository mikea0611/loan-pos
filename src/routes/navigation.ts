
import {
  LayoutDashboard,
  Users,
  FileText,
  Wallet,
  CalendarDays,
  Landmark,
  ChartColumn,
  Settings,
} from 'lucide-react'

export const navigationItems = [
  {
    title: 'Dashboard',
    path: '/',
    icon: LayoutDashboard,
  },
  {
    title: 'Borrowers',
    path: '/borrowers',
    icon: Users,
  },
  {
    title: 'Loans',
    path: '/loans',
    icon: FileText,
  },
  {
    title: 'Payments',
    path: '/payments',
    icon: Wallet,
  },
  {
    title: 'Collections',
    path: '/collections',
    icon: CalendarDays,
  },
  {
    title: 'Capital & Cash Flow',
    path: '/capital-cash-flow',
    icon: Landmark,
  },
  {
    title: 'Reports',
    path: '/reports',
    icon: ChartColumn,
  },
  {
    title: 'Settings',
    path: '/settings',
    icon: Settings,
  },
]
