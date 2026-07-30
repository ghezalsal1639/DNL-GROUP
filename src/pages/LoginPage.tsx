import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { LogIn, ArrowRight, Lock, Truck, Package, Globe, Anchor, User as UserIcon, Eye, EyeOff, Shield, RefreshCw } from 'lucide-react';
import { Office, UserRole } from '../types';
import CompanyLogo from '../components/CompanyLogo';
import { fetchSupabaseSystemUsers, syncCollectionBidirectional, saveSupabaseDoc, recordGlobalActivityLog, getDeviceSummary } from '../lib/supabase';

interface LoginPageProps {
  onLogin: () => void;
  onBack: () => void;
}

export default function LoginPage({ onLogin, onBack }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [companyLogo, setCompanyLogo] = useState(localStorage.getItem('company_logo'));
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    const savedRemember = localStorage.getItem('remember_me') === 'true';
    if (savedRemember) {
      setRememberMe(true);
      const savedEmail = localStorage.getItem('remembered_email');
      const savedPass = localStorage.getItem('remembered_password');
      if (savedEmail) setEmail(savedEmail);
      if (savedPass) setPassword(savedPass);
    }

    // Initial sync of system_users and system_config from Firestore on mount
    syncCollectionBidirectional('system_users').catch(err => {
      console.warn('Login page initial sync notice:', err);
    });
    syncCollectionBidirectional('system_config').then((items) => {
      const logoRow = items?.find((r: any) => r.id === 'company_logo');
      if (logoRow && logoRow.value) {
        localStorage.setItem('company_logo', logoRow.value);
        if (logoRow.updatedAt) localStorage.setItem('company_logo_updatedAt', String(logoRow.updatedAt));
        setCompanyLogo(logoRow.value);
      }
    }).catch(err => {
      console.warn('Login page config sync notice:', err);
    });

    const checkLogo = () => {
      const latestLogo = localStorage.getItem('company_logo');
      if (latestLogo !== companyLogo) {
        setCompanyLogo(latestLogo);
      }
    };
    window.addEventListener('storage', checkLogo);
    window.addEventListener('company_logo_updated', checkLogo);

    const interval = setInterval(checkLogo, 1000);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', checkLogo);
      window.removeEventListener('company_logo_updated', checkLogo);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setLoginError(null);

    const searchInput = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!searchInput || !cleanPassword) {
      setLoginError('يرجى كتابة البريد الإلكتروني أو رقم الهاتف وكلمة المرور');
      setLoading(false);
      return;
    }

    // Fetch active users directly from Supabase
    const liveSystemUsers = await fetchSupabaseSystemUsers();

    const user = liveSystemUsers.find((u: any) => {
      if (!u || u.isDeleted === true) return false;
      
      const uEmail = (u.email || '').trim().toLowerCase();
      const uPhone = (u.phone || '').trim().toLowerCase();
      const uName = (u.name || '').trim().toLowerCase();
      const uUsername = (u.username || '').trim().toLowerCase();
      const uId = String(u.id || '').trim().toLowerCase();
      
      const isUserMatch = 
        (uEmail !== '' && uEmail === searchInput) ||
        (uPhone !== '' && uPhone === searchInput) ||
        (uName !== '' && uName === searchInput) ||
        (uUsername !== '' && uUsername === searchInput) ||
        (uId !== '' && uId === searchInput);

      const isPasswordMatch = String(u.password || '').trim() === cleanPassword;
      
      return isUserMatch && isPasswordMatch;
    });

    if (user && !user.isDeleted) {
      if (rememberMe) {
        localStorage.setItem('remember_me', 'true');
        localStorage.setItem('remembered_email', email.trim());
        localStorage.setItem('remembered_password', password.trim());
      } else {
        localStorage.removeItem('remember_me');
        localStorage.removeItem('remembered_email');
        localStorage.removeItem('remembered_password');
      }
      localStorage.setItem('active_operator', user.name);
      localStorage.setItem('active_office', user.office || Office.TURKEY);
      localStorage.setItem('active_role', user.role || UserRole.WORKER);
      localStorage.setItem('active_permissions', JSON.stringify(user.permissions || []));
      localStorage.setItem('current_user', JSON.stringify(user));
      localStorage.setItem('active_user_password', String(user.password || '').trim());
      
      const devName = getDeviceSummary();
      recordGlobalActivityLog(
        'تسجيل دخول',
        `تم تسجيل الدخول إلى التطبيق بنجاح بواسطة الموظف: ${user.name}`
      );

      window.dispatchEvent(new Event('user_session_updated'));
      setLoading(false);
      onLogin();
      return;
    }

    setLoading(false);
    setLoginError('حساب غير مسجل في النظام أو كلمة المرور غير صحيحة');
  };

  return (
    <div className="min-h-screen bg-white flex flex-col md:flex-row font-sans" dir="rtl">
      {/* Left side - Login Form */}
      <div className="flex-1 flex flex-col justify-center p-8 sm:p-12 md:p-20 lg:p-24 bg-white relative z-10">

        <div className="max-w-md w-full mx-auto space-y-12">
          {/* Logo Section */}
          <div className="flex justify-center">
            {companyLogo ? (
              <img 
                src={companyLogo} 
                alt="Company Logo" 
                className="h-40 w-auto object-contain" 
                referrerPolicy="no-referrer"
              />
            ) : (
              <CompanyLogo size="xl" />
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-bold text-neutral-700">البريد الإلكتروني أو الهاتف</label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-neutral-400">
                    <UserIcon size={20} />
                  </div>
                  <input
                    type="text"
                    name="username"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl focus:ring-2 focus:ring-[#FF8A00]/20 focus:border-[#FF8A00] block pl-4 pr-12 py-3.5 transition-all outline-none font-bold text-left"
                    placeholder="example@email.com"
                    required
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-neutral-700">كلمة المرور</label>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-neutral-400">
                    <Lock size={20} />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl focus:ring-2 focus:ring-[#FF8A00]/20 focus:border-[#FF8A00] block px-12 py-3.5 transition-all outline-none font-bold text-left"
                    placeholder="••••••••"
                    required
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 left-0 pl-4 flex items-center text-neutral-400 hover:text-neutral-600 transition-colors"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative flex items-center justify-center">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="peer appearance-none w-5 h-5 border-2 border-neutral-200 rounded-lg checked:bg-[#FF8A00] checked:border-[#FF8A00] transition-all cursor-pointer"
                  />
                  <LogIn size={12} className="absolute text-white opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none" />
                </div>
                <span className="text-sm font-bold text-neutral-600 group-hover:text-neutral-900 transition-colors">تذكرني</span>
              </label>
            </div>

            {loginError && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 font-bold text-sm text-center">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-neutral-900 hover:bg-black text-white rounded-xl font-black text-lg shadow-xl shadow-neutral-200 transition-all active:scale-[0.98] flex items-center justify-center gap-3 group disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <RefreshCw size={20} className="animate-spin text-[#FF8A00]" />
                  <span>جاري التحقق والمزامنة...</span>
                </>
              ) : (
                <>
                  <span>تسجيل الدخول</span>
                  <ArrowRight size={20} className="group-hover:-translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Right side - Visual/Branding */}
      <div className="hidden md:flex flex-1 bg-neutral-900 relative overflow-hidden items-center justify-center p-20">
        <div className="absolute inset-0 bg-gradient-to-br from-[#FF8A00]/20 via-transparent to-transparent opacity-50" />
        
        {/* Animated background elements */}
        <div className="absolute top-1/4 -right-20 w-80 h-80 bg-[#FF8A00]/10 rounded-full blur-[100px] animate-pulse" />
        <div className="absolute bottom-1/4 -left-20 w-60 h-60 bg-blue-500/10 rounded-full blur-[80px] animate-pulse delay-700" />
        
        <div className="relative z-10 text-center space-y-12 w-full max-w-lg">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8 }}
            className="mb-12"
          >
            {companyLogo ? (
              <img src={companyLogo} alt="Company Logo" className="h-48 w-auto mx-auto object-contain brightness-0 invert opacity-90" />
            ) : (
              <div className="flex flex-col items-center select-none" dir="ltr">
                <h1 className="text-9xl font-black text-white tracking-tighter" style={{ fontFamily: 'Impact, sans-serif' }}>
                  DNL
                </h1>
                <div className="text-[#FF8A00] font-black text-lg tracking-[0.6em] mt-1 ml-4">
                  GROUP
                </div>
              </div>
            )}
          </motion.div>

          <div className="space-y-6">
            <h2 className="text-3xl font-black text-white tracking-tight leading-tight">
              نظام إدارة الشحن اللوجستي المتكامل
            </h2>
            <p className="text-neutral-400 font-bold text-lg leading-relaxed">
              حلول ذكية لإدارة عملياتك من تركيا إلى الجزائر بكل سهولة وأمان
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 pt-12 border-t border-white/10">
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-[#FF8A00] mx-auto">
                <Globe size={24} />
              </div>
              <p className="text-xs font-black text-white uppercase tracking-wider">مكاتب دولية</p>
            </div>
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-[#FF8A00] mx-auto">
                <Truck size={24} />
              </div>
              <p className="text-xs font-black text-white uppercase tracking-wider">تتبع ذكي</p>
            </div>
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-[#FF8A00] mx-auto">
                <Shield size={24} />
              </div>
              <p className="text-xs font-black text-white uppercase tracking-wider">أمان عالٍ</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
