import { CalendarDays, Ellipsis, Landmark, PiggyBank, ReceiptText, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import './AppNav.css';

interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/paycheck', label: 'Paycheck', icon: CalendarDays },
  { path: '/bills', label: 'Bills', icon: ReceiptText },
  { path: '/debts', label: 'Debts', icon: Landmark },
  { path: '/savings', label: 'Savings', icon: PiggyBank },
  { path: '/allowances', label: 'Allowances', icon: Wallet },
  { path: '/more', label: 'More', icon: Ellipsis },
];

function isCurrentPath(itemPath: string, location: string): boolean {
  if (itemPath === '/paycheck' && location === '/') return true;
  return location === itemPath || location.startsWith(`${itemPath}/`);
}

export function AppNav() {
  const [location] = useLocation();
  return (
    <nav aria-label="Main" className="app-nav">
      <ul className="app-nav__list">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
          const isCurrent = isCurrentPath(path, location);
          return (
            <li key={path}>
              <Link
                href={path}
                className="app-nav__link"
                aria-current={isCurrent ? 'page' : undefined}
              >
                <Icon aria-hidden="true" size={22} strokeWidth={isCurrent ? 2.4 : 1.8} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
