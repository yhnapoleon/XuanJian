import { Routes, Route } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import AuthGate from './components/auth/AuthGate';
import ChatContainer from './components/chat/ChatContainer';
import Divination from './pages/Divination';
import History from './pages/History';

export default function App() {
  return (
    <AuthGate>
      <AppShell>
        <Routes>
          <Route path="/" element={<ChatContainer />} />
          <Route path="/divination" element={<Divination />} />
          <Route path="/history" element={<History />} />
        </Routes>
      </AppShell>
    </AuthGate>
  );
}
