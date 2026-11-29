import React from 'react';
import { LayoutDashboard, MapPin, Calendar, BarChart2, Settings, HelpCircle } from 'lucide-react';
import { IS_DEMO, REPO_URL } from './env';
import { replayIntro } from './onboarding/introTour';
import './Sidebar.css';

// Only the dashboard exists; the rest are marked so they do not look broken.
const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', active: true },
  { icon: MapPin, label: 'Venues', soon: true },
  { icon: Calendar, label: 'Events', soon: true },
  { icon: BarChart2, label: 'Reports', soon: true },
  { icon: Settings, label: 'Settings', soon: true },
];

const help = () => (IS_DEMO ? replayIntro() : window.open(`${REPO_URL}#readme`, '_blank', 'noopener'));

const Sidebar = () => (
  <aside className="sidebar" aria-label="Main navigation">
    <div className="sidebar__brand">
      <div className="sidebar__logo-mark" aria-hidden="true">C</div>
      <span className="sidebar__brand-name">CrowdView</span>
    </div>

    <nav className="sidebar__nav">
      <ul className="sidebar__nav-list" role="list">
        {navItems.map(({ icon: Icon, label, active, soon }) => (
          <li key={label} className={soon ? 'sidebar__soon-item' : undefined}>
            <button
              className={`sidebar__nav-item ${active ? 'sidebar__nav-item--active' : ''}`}
              aria-current={active ? 'page' : undefined}
              disabled={soon}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              {soon && <span className="sidebar__soon">Soon</span>}
            </button>
          </li>
        ))}
      </ul>
    </nav>

    <div className="sidebar__bottom">
      <button className="sidebar__nav-item" onClick={help}>
        <HelpCircle size={18} aria-hidden="true" />
        <span>Help</span>
      </button>
    </div>
  </aside>
);

export default Sidebar;
