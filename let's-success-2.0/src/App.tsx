import React from 'react';
import { Crown, BookOpen, AlertCircle, Sparkles, LogOut, LayoutGrid, X } from 'lucide-react';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomeView from './components/HomeView';
import AboutView from './components/AboutView';
import PackagesView from './components/PackagesView';
import ContactView from './components/ContactView';
import FAQView from './components/FAQView';
import AuthView from './components/AuthView';
import DashboardView from './components/DashboardView';
import AdminView from './components/AdminView';
import PrivacyView from './components/PrivacyView';
import TermsView from './components/TermsView';

import { User, Package, Course } from './types';

export default function App() {
  const [user, setUser] = React.useState<User | null>(null);
  const [token, setToken] = React.useState<string | null>(localStorage.getItem('lets_success_token'));
  const [currentTab, setCurrentTab] = React.useState<string>('home');
  
  // Dynamic server variables
  const [packages, setPackages] = React.useState<Package[]>([]);
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Authentication Popup
  const [authModalOpen, setAuthModalOpen] = React.useState(false);
  const [isRegisterInModal, setIsRegisterInModal] = React.useState(false);

  // Gating target selected for buy
  const [preselectedPackageForPurchase, setPreselectedPackageForPurchase] = React.useState<string | null>(null);

  // FETCH CORE GENERAL DATA (PACKS & COURSES) ON LOAD
  const fetchGeneralContent = async () => {
    try {
      setLoading(true);
      
      const pacRes = await fetch('/api/packages');
      const pacData = await pacRes.json();
      if (pacRes.ok && pacData.packages) {
        setPackages(pacData.packages);
      }

      const couRes = await fetch('/api/courses');
      const couData = await couRes.json();
      if (couRes.ok && couData.courses) {
        setCourses(couData.courses);
      }
    } catch (err) {
      console.error("Error during basic layout retrieval", err);
    } finally {
      setLoading(false);
    }
  };

  // CHECK LOGGED IN SESSION WITH SERVER ON START
  const verifySession = async (savedToken: string) => {
    try {
      const response = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${savedToken}` }
      });
      const data = await response.json();
      if (response.ok && data.user) {
        setUser(data.user);
      } else {
        // Stale or expired token
        handleLogout();
      }
    } catch (err) {
      console.error("Session verification failed", err);
      handleLogout();
    }
  };

  React.useEffect(() => {
    fetchGeneralContent();

    if (token) {
      verifySession(token);
    }

    // Scroll back to page top on tab change
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  }, [currentTab]);

  const handleAuthSuccess = (newToken: string, authenticatedUser: User) => {
    localStorage.setItem('lets_success_token', newToken);
    setToken(newToken);
    setUser(authenticatedUser);
    setAuthModalOpen(false);
    
    // Redirect cleanly
    if (preselectedPackageForPurchase) {
      setCurrentTab('dashboard');
    } else {
      setCurrentTab('dashboard');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('lets_success_token');
    setToken(null);
    setUser(null);
    setCurrentTab('home');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between relative selection:bg-cyan-500 selection:text-slate-950">
      
      {/* Background decoration elements */}
      <div className="absolute top-0 right-10 w-[450px] h-[450px] bg-cyan-500/5 rounded-full blur-[140px] pointer-events-none z-0"></div>
      <div className="absolute top-1/2 left-5 w-[350px] h-[350px] bg-yellow-500/3 rounded-full blur-[120px] pointer-events-none z-0"></div>

      <div className="relative z-10">
        
        {/* TOP LEVEL NAVIGATION BRAND BAR */}
        <Navbar 
          user={user}
          onLogout={handleLogout}
          currentTab={currentTab}
          setCurrentTab={setCurrentTab}
          openLoginModal={() => {
            setIsRegisterInModal(false);
            setAuthModalOpen(true);
          }}
        />

        {/* LOADING SHIM */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-cyan-400"></div>
            <p className="text-xs text-slate-500 font-mono mt-3">Booting Let's Success 2.0 Engine...</p>
          </div>
        )}

        {/* PAGE SCREEN CONTENT */}
        {!loading && (
          <main className="py-8">
            {currentTab === 'home' && (
              <HomeView 
                packages={packages}
                user={user}
                setCurrentTab={setCurrentTab}
                openLoginModal={() => {
                  setIsRegisterInModal(false);
                  setAuthModalOpen(true);
                }}
              />
            )}

            {currentTab === 'about' && <AboutView />}

            {currentTab === 'packages' && (
              <PackagesView 
                packages={packages}
                user={user}
                setCurrentTab={setCurrentTab}
                openLoginModal={() => {
                  setIsRegisterInModal(false);
                  setAuthModalOpen(true);
                }}
                setSelectedPackageForPurhase={(pkgId) => {
                  setPreselectedPackageForPurchase(pkgId);
                }}
              />
            )}

            {currentTab === 'contact' && <ContactView />}

            {currentTab === 'faq' && <FAQView />}

            {currentTab === 'privacy' && <PrivacyView />}

            {currentTab === 'terms' && <TermsView />}

            {/* REGISTER GATED PAGE */}
            {currentTab === 'register' && (
              <AuthView 
                onAuthSuccess={handleAuthSuccess}
                isRegisterInitial={true}
              />
            )}

            {/* DASHBOARD VIEW */}
            {currentTab === 'dashboard' && user && token && (
              <DashboardView 
                user={user}
                packages={packages}
                courses={courses}
                token={token}
                onProfileUpdated={(updated) => setUser(updated)}
                selectedPackageForPurhase={preselectedPackageForPurchase || undefined}
                clearPreselectedPackage={() => setPreselectedPackageForPurchase(null)}
              />
            )}

            {/* ADMIN CONSOLE GATED VIEW */}
            {currentTab === 'admin' && user && token && user.role === 'admin' && (
              <AdminView 
                token={token}
                packages={packages}
                courses={courses}
                refreshCourses={fetchGeneralContent}
              />
            )}
          </main>
        )}

      </div>

      {/* FOOTER BAR */}
      <Footer setCurrentTab={setCurrentTab} />

      {/* AUTH POPUP / SIGN-IN MODAL BOX */}
      {authModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="relative max-w-md w-full">
            <button
              onClick={() => {
                setAuthModalOpen(false);
                setIsRegisterInModal(false);
              }}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white transition cursor-pointer z-[110]"
            >
              <X className="h-5 w-5" />
            </button>
            
            <AuthView 
              onAuthSuccess={handleAuthSuccess}
              isRegisterInitial={isRegisterInModal}
            />
          </div>
        </div>
      )}

    </div>
  );
}
