import React from 'react';
import Dashboard from './Dashboard';
import Sidebar from './Sidebar';
import OnboardingGate from './onboarding/OnboardingGate';
import { IS_DEMO } from './env';
import './App.css';

const shell = (
  <div className="app-shell">
    <Sidebar />
    <Dashboard />
  </div>
);

// The first-run intro and tour appear on the public demo only.
function App() {
  return IS_DEMO ? <OnboardingGate>{shell}</OnboardingGate> : shell;
}

export default App;
