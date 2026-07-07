import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { Web3Provider } from './contexts/Web3Context';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import TopNav from './components/navigation/TopNav';
import BottomNav from './components/navigation/BottomNav';
import Sidebar from './components/navigation/Sidebar';
import RightSidebar from './components/navigation/RightSidebar';
import ProtectedRoute from './components/common/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import AuthCallback from './pages/AuthCallback';
import Marketplace from './pages/Marketplace';
import CreatePost from './pages/CreatePost';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Dashboard from './pages/Dashboard';
import Messages from './pages/Messages';
import Premium from './pages/Premium';
import Search from './pages/Search';
import Explore from './pages/Explore';

// X-style 3-column shell: left sidebar | main column | right sidebar
const Layout = () => {
  const location = useLocation();
  const isAuthPage = ['/login', '/auth/callback'].includes(location.pathname);
  const isMessages = location.pathname.startsWith('/messages');

  if (isAuthPage) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
      </Routes>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black">
      <TopNav />

      <div className="max-w-7xl mx-auto flex">
        <Sidebar />

        <main
          className={`flex-1 min-w-0 min-h-screen border-x border-gray-200 dark:border-dark-700 pt-14 md:pt-0 pb-20 md:pb-0 ${
            isMessages ? '' : 'max-w-[640px]'
          }`}
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route
              path="/create"
              element={
                <ProtectedRoute>
                  <CreatePost />
                </ProtectedRoute>
              }
            />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/:address" element={<Profile />} />
            <Route
              path="/messages"
              element={
                <ProtectedRoute>
                  <Messages />
                </ProtectedRoute>
              }
            />
            <Route
              path="/messages/:conversationId"
              element={
                <ProtectedRoute>
                  <Messages />
                </ProtectedRoute>
              }
            />
            <Route path="/premium" element={<Premium />} />
            <Route path="/search" element={<Search />} />
            <Route path="/explore" element={<Explore />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
          </Routes>
        </main>

        {!isMessages && <RightSidebar />}
      </div>

      <BottomNav />
    </div>
  );
};

function App() {
  return (
    <ThemeProvider>
      <Web3Provider>
        <AuthProvider>
          <Router>
            <Layout />
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 3000,
                className: 'dark:bg-dark-800 dark:text-white',
                style: {
                  background: '#1f2937',
                  color: '#fff',
                  border: '1px solid #374151',
                },
              }}
            />
          </Router>
        </AuthProvider>
      </Web3Provider>
    </ThemeProvider>
  );
}

export default App;
