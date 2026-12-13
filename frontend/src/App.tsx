import { DmDashboard } from './pages/DmDashboard';
import { PlayerDisplay } from './pages/PlayerDisplay';

export function App() {
  const path = window.location.pathname.toLowerCase();
  if (path === '/dm' || path.startsWith('/dm/')) {
    return <DmDashboard />;
  }
  return <PlayerDisplay />;
}

export default App;
