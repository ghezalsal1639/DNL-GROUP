import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowRight, 
  Settings, 
  Users, 
  Image as ImageIcon, 
  Upload, 
  CheckCircle2, 
  Trash2, 
  Edit2, 
  Eye, 
  EyeOff,
  Building2,
  Map,
  Shield,
  ChevronLeft,
  X,
  Database,
  RefreshCw,
  DownloadCloud,
  Smartphone,
  Package,
  Terminal,
  ExternalLink,
  FileCode
} from 'lucide-react';
import { Office, SystemUser, UserRole } from '../types';
import CompanyLogo from '../components/CompanyLogo';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { 
  getSavedSupabaseConfig, 
  saveSupabaseConfig, 
  clearSupabaseConfig, 
  uploadLocalDataToSupabase, 
  downloadDataFromSupabase,
  syncCollectionBidirectional,
  saveSupabaseDoc,
  deleteSupabaseDoc,
  deleteSupabaseUser,
  fetchSupabaseSystemUsers,
  resetSupabaseClient,
  getSupabaseClient,
  autoCreateSupabaseTable,
  recordGlobalActivityLog
} from '../lib/supabase';

interface SettingsPageProps {
  onBack: () => void;
}

export default function SettingsPage({ onBack }: SettingsPageProps) {
  const rawRole = localStorage.getItem('active_role') || 'MANAGER';
  const activeRoleNorm = rawRole.toUpperCase();
  const isManager = activeRoleNorm !== 'WORKER';
  const [activeOperator, setActiveOperator] = useState(localStorage.getItem('active_operator') || '');
  
  const [tab, setTab] = useState<'users' | 'logo' | 'profile' | 'supabase'>('logo');
  const [companyLogo, setCompanyLogo] = useState<string | null>(localStorage.getItem('company_logo'));
  const [systemUsers, setSystemUsers] = useState<SystemUser[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('system_users') || '[]');
    } catch {
      return [];
    }
  });

  // Sync users list directly from database on mount and when storage/session updates occur
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const liveUsers = await fetchSupabaseSystemUsers();
        setSystemUsers(liveUsers);
      } catch (err) {
        console.warn('Error fetching system users from DB:', err);
      }
    };

    fetchUsers();

    const handleSyncEvent = () => fetchUsers();
    window.addEventListener('storage', handleSyncEvent);
    window.addEventListener('user_session_updated', handleSyncEvent);
    return () => {
      window.removeEventListener('storage', handleSyncEvent);
      window.removeEventListener('user_session_updated', handleSyncEvent);
    };
  }, []);

  // Supabase Config and Sync State
  const [supabaseConfig, setSupabaseConfig] = useState(() => {
    return getSavedSupabaseConfig() || {
      supabaseUrl: '',
      supabaseAnonKey: '',
      supabaseServiceKey: ''
    };
  });
  const [supabaseSyncStatus, setSupabaseSyncStatus] = useState('');
  const [supabaseSyncLoading, setSupabaseSyncLoading] = useState(false);
  const [supabaseSyncType, setSupabaseSyncType] = useState<'success' | 'error' | 'info'>('info');

  // Profile management state
  const currentUser = systemUsers.find(u => u.name === activeOperator);
  const [profileData, setProfileData] = useState({
    name: currentUser?.name || activeOperator,
    phone: currentUser?.phone || '',
    email: currentUser?.email || '',
  });
  const [passwordChange, setPasswordChange] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [profileMessage, setProfileMessage] = useState({ text: '', type: 'success' as 'success' | 'error' });

  // User form state
  const [newUser, setNewUser] = useState<{
    name: string;
    phone: string;
    email: string;
    password: string;
    office: Office;
    role: UserRole;
    permissions: string[];
  }>({ 
    name: '', 
    phone: '', 
    email: '', 
    password: '', 
    office: Office.TURKEY, 
    role: UserRole.WORKER,
    permissions: [] 
  });

  const availableModules = [
    { id: 'turkey', label: 'مكتب تركيا' },
    { id: 'warehouse', label: 'مخزن تركيا' },
    { id: 'passager-shipment-view', label: 'فيش الشحن' },
    { id: 'manager', label: 'الزبائن' },
    { id: 'passager', label: 'المسافرين' },
    { id: 'treasury', label: 'صندوق تركيا' },
    { id: 'arrival-confirmation', label: 'تأكيد الوصول' },
    { id: 'algeria-warehouse', label: 'مخزن الجزائر' },
    { id: 'dispatched', label: 'بضاعة مرسلة' },
    { id: 'algeria-treasury', label: 'صندوق الجزائر' },
    { id: 'passager-accounts', label: 'حسابات الباساجي' },
    { id: 'customer-accounts', label: 'حسابات الزبائن' },
    { id: 'transfers', label: 'الحوالات' },
    { id: 'passager-exchanges', label: 'حوالات الباساجي' },
    { id: 'accounting', label: 'إدارة المحاسبة' },
    { id: 'expenses', label: 'المصاريف' }
  ];

  const togglePermission = (moduleId: string) => {
    setNewUser(prev => {
      const perms = prev.permissions || [];
      if (perms.includes(moduleId)) {
        return { ...prev, permissions: perms.filter(p => p !== moduleId) };
      } else {
        return { ...prev, permissions: [...perms, moduleId] };
      }
    });
  };

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [userFormError, setUserFormError] = useState('');
  const [showUserModal, setShowUserModal] = useState(false);
  
  // User deletion state
  const [userToDelete, setUserToDelete] = useState<SystemUser | null>(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');

  const formatPermissionsList = (perms?: string[]) => {
    if (!perms || perms.length === 0) return 'لا توجد أزرار (فارغ)';
    const MODULE_NAMES_MAP: Record<string, string> = {
      'turkey': 'مكتب تركيا',
      'warehouse': 'مخزن تركيا',
      'passager-shipment-view': 'فيش الشحن',
      'manager': 'الزبائن',
      'passager': 'المسافرين',
      'treasury': 'صندوق تركيا',
      'arrival-confirmation': 'تأكيد الوصول',
      'algeria-warehouse': 'مخزن الجزائر',
      'dispatched': 'بضاعة مرسلة',
      'algeria-treasury': 'صندوق الجزائر',
      'passager-accounts': 'حسابات الباساجي',
      'customer-accounts': 'حسابات الزبائن',
      'transfers': 'الحوالات',
      'passager-exchanges': 'حوالات الباساجي',
      'accounting': 'إدارة المحاسبة',
      'expenses': 'المصاريف'
    };
    return perms.map(p => MODULE_NAMES_MAP[p] || p).join('، ');
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormError('');
    
    const cleanName = (newUser.name || '').trim();
    const cleanEmail = (newUser.email || '').trim().toLowerCase();
    const cleanPhone = (newUser.phone || '').trim();
    const cleanPassword = (newUser.password || '').trim();

    if (!cleanName || !cleanPassword) {
      setUserFormError('يرجى إدخال الاسم الكامل وكلمة المرور');
      return;
    }
    if (!cleanEmail && !cleanPhone) {
      setUserFormError('يجب إدخال البريد الإلكتروني أو رقم الهاتف');
      return;
    }

    // Validate duplicate check among active non-deleted users
    const existingUsers = systemUsers.filter(u => !u.isDeleted && u.id !== editingUserId);

    if (existingUsers.some(u => (u.name || '').trim().toLowerCase() === cleanName.toLowerCase())) {
      setUserFormError('اسم المستخدم مستخدم بالفعل. يرجى إدخال اسم آخر.');
      return;
    }

    if (cleanEmail && existingUsers.some(u => (u.email || '').trim().toLowerCase() === cleanEmail)) {
      setUserFormError('البريد الإلكتروني مستخدم بالفعل لمستخدم آخر.');
      return;
    }

    if (cleanPhone && existingUsers.some(u => (u.phone || '').trim() === cleanPhone)) {
      setUserFormError('رقم الهاتف مستخدم بالفعل لمستخدم آخر.');
      return;
    }
    
    const now = Date.now();
    const userId = editingUserId || `user_${now}_${Math.random().toString(36).substring(2, 8)}`;
    let updatedUsers: SystemUser[];
    
    const userToSave: SystemUser = {
      id: userId,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      password: cleanPassword,
      office: newUser.office || Office.TURKEY,
      role: newUser.role || UserRole.WORKER,
      permissions: newUser.permissions || [],
      isDeleted: false,
      createdAt: editingUserId ? (systemUsers.find(u => u.id === editingUserId)?.createdAt || now) : now,
      updatedAt: now
    } as SystemUser;

    const oldUser = editingUserId ? systemUsers.find(u => u.id === editingUserId) : undefined;

    // Save directly to Supabase and perform sync
    try {
      await saveSupabaseDoc('system_users', userToSave);
      const liveUsers = await fetchSupabaseSystemUsers();
      setSystemUsers(liveUsers);
      
      if (editingUserId) {
        const oldPermsSorted = JSON.stringify((oldUser?.permissions || []).slice().sort());
        const newPermsSorted = JSON.stringify((userToSave.permissions || []).slice().sort());
        const isPermsChanged = oldUser && oldPermsSorted !== newPermsSorted;

        if (isPermsChanged) {
          const oldP = oldUser?.permissions || [];
          const newP = userToSave.permissions || [];
          const added = newP.filter(p => !oldP.includes(p));
          const removed = oldP.filter(p => !newP.includes(p));

          const MODULE_NAMES_MAP: Record<string, string> = {
            'turkey': 'مكتب تركيا',
            'warehouse': 'مخزن تركيا',
            'passager-shipment-view': 'فيش الشحن',
            'manager': 'الزبائن',
            'passager': 'المسافرين',
            'treasury': 'صندوق تركيا',
            'arrival-confirmation': 'تأكيد الوصول',
            'algeria-warehouse': 'مخزن الجزائر',
            'dispatched': 'بضاعة مرسلة',
            'algeria-treasury': 'صندوق الجزائر',
            'passager-accounts': 'حسابات الباساجي',
            'customer-accounts': 'حسابات الزبائن',
            'transfers': 'الحوالات',
            'passager-exchanges': 'حوالات الباساجي',
            'accounting': 'إدارة المحاسبة',
            'expenses': 'المصاريف'
          };
          const getPermName = (p: string) => MODULE_NAMES_MAP[p] || p;
          
          let diffParts: string[] = [];
          if (added.length > 0) diffParts.push(`إضافة: [${added.map(getPermName).join('، ')}]`);
          if (removed.length > 0) diffParts.push(`إزالة: [${removed.map(getPermName).join('، ')}]`);
          
          const diffText = diffParts.length > 0 ? ` . ${diffParts.join(' . ')}` : '';

          recordGlobalActivityLog(
            'تعديل أزرار صلاحيات الأزرار', 
            `تم تعديل الأزرار (الأقسام) التي تظهر للموظف "${userToSave.name}"${diffText}`,
            JSON.stringify({ permissions: oldP }),
            JSON.stringify({ permissions: newP })
          );
        } else {
          recordGlobalActivityLog(
            'تعديل مستخدم', 
            `تم تعديل بيانات المستخدم "${userToSave.name}" (الدور: ${userToSave.role === 'MANAGER' ? 'مدير' : 'عامل'} - المكتب: ${userToSave.office === 'turkey' ? 'تركيا' : 'الجزائر'})`,
            oldUser ? JSON.stringify(oldUser) : undefined,
            JSON.stringify(userToSave)
          );
        }
      } else {
        recordGlobalActivityLog(
          'إضافة مستخدم', 
          `تم إضافة مستخدم جديد باسم "${userToSave.name}" (الدور: ${userToSave.role === 'MANAGER' ? 'مدير' : 'عامل'} - المكتب: ${userToSave.office === 'turkey' ? 'تركيا' : 'الجزائر'}) مع منح الأزرار التالية: [${formatPermissionsList(userToSave.permissions)}]`,
          undefined,
          JSON.stringify(userToSave)
        );
      }
    } catch (err) {
      console.warn('Error saving user to cloud:', err);
    }

    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new Event('user_session_updated'));

    // Update current active user session ONLY if editing the currently logged-in user
    const currentActiveId = currentUser?.id;
    
    if (editingUserId && currentActiveId && editingUserId === currentActiveId) {
      localStorage.setItem('active_operator', userToSave.name);
      localStorage.setItem('active_role', userToSave.role || UserRole.WORKER);
      localStorage.setItem('active_office', userToSave.office || Office.TURKEY);
      localStorage.setItem('active_permissions', JSON.stringify(userToSave.permissions || []));
      localStorage.setItem('active_user_password', userToSave.password);
      localStorage.setItem('current_user', JSON.stringify(userToSave));
      window.dispatchEvent(new Event('user_session_updated'));
    }

    setNewUser({ name: '', phone: '', email: '', password: '', office: Office.TURKEY, role: UserRole.WORKER, permissions: [] });
    setEditingUserId(null);
    setUserFormError('');
    setShowUserModal(false);
  };

  const handleEditUser = (user: SystemUser) => {
    setNewUser({ 
      name: user.name, 
      phone: user.phone || '', 
      email: user.email || '', 
      password: user.password || '', 
      office: user.office,
      role: user.role || UserRole.WORKER,
      permissions: user.permissions || []
    });
    setEditingUserId(user.id);
    setUserFormError('');
    setShowUserModal(true);
  };

  const confirmDeleteUser = async () => {
    if (userToDelete && deleteConfirmName.trim() === userToDelete.name.trim()) {
      const deletedId = userToDelete.id;
      const deletedEmail = (userToDelete.email || '').trim().toLowerCase();
      const deletedName = (userToDelete.name || '').trim().toLowerCase();

      try {
        await deleteSupabaseDoc('system_users', deletedId);
        await deleteSupabaseUser(deletedId);

        // Remove deleted user from local storage immediately
        try {
          const rawLocal = localStorage.getItem('system_users');
          if (rawLocal) {
            const parsed = JSON.parse(rawLocal);
            const filtered = parsed.filter((u: any) => String(u.id) !== String(deletedId));
            localStorage.setItem('system_users', JSON.stringify(filtered));
          }
        } catch {}

        const liveUsers = await fetchSupabaseSystemUsers();
        setSystemUsers(liveUsers);
        recordGlobalActivityLog(
          'حذف مستخدم', 
          `تم حذف المستخدم "${userToDelete.name}" (${userToDelete.email || userToDelete.phone || 'بدون بريد/هاتف'})`,
          JSON.stringify(userToDelete),
          undefined
        );
      } catch (err) {
        console.warn('Error deleting user:', err);
      }

      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new Event('user_session_updated'));

      // If active operator is deleted, force logout
      const currentActiveName = (localStorage.getItem('active_operator') || '').trim().toLowerCase();
      if (deletedName === currentActiveName || deletedEmail === currentActiveName || userToDelete.id === currentUser?.id) {
        localStorage.removeItem('active_operator');
        localStorage.removeItem('active_office');
        localStorage.removeItem('active_role');
        localStorage.removeItem('active_permissions');
        localStorage.removeItem('current_user');
        localStorage.removeItem('active_user_password');
        window.dispatchEvent(new Event('user_session_updated'));
      }

      if (editingUserId === deletedId) {
        setEditingUserId(null);
        setNewUser({ name: '', phone: '', email: '', password: '', office: Office.TURKEY, role: UserRole.WORKER, permissions: [] });
      }
      setUserToDelete(null);
      setDeleteConfirmName('');
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage({ text: '', type: 'success' });

    const cleanName = (profileData.name || '').trim();
    const cleanEmail = (profileData.email || '').trim().toLowerCase();
    const cleanPhone = (profileData.phone || '').trim();

    if (!cleanName) {
      setProfileMessage({ text: 'يرجى إدخال الاسم الكامل', type: 'error' });
      return;
    }

    const targetUser = systemUsers.find(u => u.name === activeOperator || (currentUser && u.id === currentUser.id));
    const targetUserId = targetUser?.id;

    const existingUsers = systemUsers.filter(u => !u.isDeleted && u.id !== targetUserId);

    if (existingUsers.some(u => (u.name || '').trim().toLowerCase() === cleanName.toLowerCase())) {
      setProfileMessage({ text: 'اسم المستخدم مستخدم بالفعل. يرجى اختيار اسم آخر.', type: 'error' });
      return;
    }

    if (cleanEmail && existingUsers.some(u => (u.email || '').trim().toLowerCase() === cleanEmail)) {
      setProfileMessage({ text: 'البريد الإلكتروني مستخدم بالفعل لمستخدم آخر.', type: 'error' });
      return;
    }

    if (cleanPhone && existingUsers.some(u => (u.phone || '').trim() === cleanPhone)) {
      setProfileMessage({ text: 'رقم الهاتف مستخدم بالفعل لمستخدم آخر.', type: 'error' });
      return;
    }

    const now = Date.now();
    const oldProfileUser = systemUsers.find(u => u.name === activeOperator || (currentUser && u.id === currentUser.id));
    const updatedUsers = systemUsers.map(u => {
      if (u.name === activeOperator || (currentUser && u.id === currentUser.id)) {
        return { ...u, name: cleanName, email: cleanEmail, phone: cleanPhone, updatedAt: now };
      }
      return u;
    });

    setSystemUsers(updatedUsers);
    localStorage.setItem('system_users', JSON.stringify(updatedUsers));
    const newProfileUser = updatedUsers.find(u => u.name === cleanName || (currentUser && u.id === currentUser.id));
    if (oldProfileUser && newProfileUser && JSON.stringify(oldProfileUser) !== JSON.stringify(newProfileUser)) {
      recordGlobalActivityLog('تعديل الملف الشخصي', `تم تحديث الملف الشخصي للمستخدم ${cleanName}`, JSON.stringify(oldProfileUser), JSON.stringify(newProfileUser));
    }
    
    try {
      await syncCollectionBidirectional('system_users');
      setProfileMessage({ text: 'تم تحديث المعلومات الشخصية ومزامنتها بنجاح مع السحابة', type: 'success' });
    } catch {
      setProfileMessage({ text: 'تم تحديث المعلومات بنجاح', type: 'success' });
    }

    localStorage.setItem('active_operator', profileData.name);
    setActiveOperator(profileData.name);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage({ text: '', type: 'success' });

    if (passwordChange.newPassword !== passwordChange.confirmPassword) {
      setProfileMessage({ text: 'كلمة المرور الجديدة غير متطابقة', type: 'error' });
      return;
    }

    const targetUser = systemUsers.find(u => u.name === activeOperator || (currentUser && u.id === currentUser.id));
    if (targetUser && targetUser.password && targetUser.password !== passwordChange.oldPassword) {
      setProfileMessage({ text: 'كلمة المرور القديمة غير صحيحة', type: 'error' });
      return;
    }

    const now = Date.now();
    const oldPasswordUser = systemUsers.find(u => u.name === activeOperator || (targetUser && u.id === targetUser.id));
    const updatedUsers = systemUsers.map(u => {
      if (u.name === activeOperator || (targetUser && u.id === targetUser.id)) {
        return { ...u, password: passwordChange.newPassword, updatedAt: now };
      }
      return u;
    });

    setSystemUsers(updatedUsers);
    localStorage.setItem('system_users', JSON.stringify(updatedUsers));
    const newPasswordUser = updatedUsers.find(u => u.name === activeOperator || (targetUser && u.id === targetUser.id));
    if (oldPasswordUser && newPasswordUser) {
      recordGlobalActivityLog('تغيير كلمة المرور', `تم تغيير كلمة المرور للمستخدم ${oldPasswordUser.name}`, JSON.stringify(oldPasswordUser), JSON.stringify(newPasswordUser));
    }
    localStorage.setItem('active_user_password', passwordChange.newPassword);
    window.dispatchEvent(new Event('user_session_updated'));

    try {
      await syncCollectionBidirectional('system_users');
      setProfileMessage({ text: 'تم تغيير كلمة المرور ومزامنتها بنجاح مع قاعدة البيانات السحابية', type: 'success' });
    } catch {
      setProfileMessage({ text: 'تم تغيير كلمة المرور محلياً، ستتم المزامنة عند الاتصال', type: 'success' });
    }

    setPasswordChange({ oldPassword: '', newPassword: '', confirmPassword: '' });
  };

  const downloadGeneratedIcon = (size: number, isMaskable: boolean, filename: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background Navy
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, 0, size, size);

    const generateAndDownload = (img?: HTMLImageElement) => {
      if (img) {
        const padding = isMaskable ? size * 0.22 : size * 0.12;
        const drawArea = size - (padding * 2);
        const aspect = (img.naturalWidth && img.naturalHeight) ? (img.naturalWidth / img.naturalHeight) : 1;
        let dw = drawArea;
        let dh = drawArea;
        if (aspect > 1) {
          dh = drawArea / aspect;
        } else {
          dw = drawArea * aspect;
        }
        const dx = (size - dw) / 2;
        const dy = (size - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
      } else {
        const cx = size / 2;
        const cy = size / 2;
        const badgeW = size * (isMaskable ? 0.45 : 0.52);
        const badgeH = size * (isMaskable ? 0.45 : 0.52);
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        const ctxAny = ctx as any;
        if (typeof ctxAny.roundRect === 'function') {
          ctxAny.roundRect(cx - badgeW / 2, cy - badgeH / 2, badgeW, badgeH, size * 0.1);
        } else {
          ctxAny.rect(cx - badgeW / 2, cy - badgeH / 2, badgeW, badgeH);
        }
        ctx.fill();

        ctx.strokeStyle = '#FCD34D';
        ctx.lineWidth = Math.max(2, size * 0.02);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        const barW = size * 0.30;
        const barH = size * 0.07;
        ctx.fillRect(cx - barW / 2, cy - barH / 2, barW, barH);

        const vBarW = size * 0.07;
        const vBarH = size * 0.24;
        ctx.fillRect(cx - size * 0.09 - vBarW / 2, cy - vBarH / 2, vBarW, vBarH);
        ctx.fillRect(cx + size * 0.09 - vBarW / 2, cy - vBarH / 2, vBarW, vBarH);
      }

      const a = document.createElement('a');
      a.download = filename;
      a.href = canvas.toDataURL('image/png');
      a.click();
    };

    if (companyLogo) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => generateAndDownload(img);
      img.onerror = () => generateAndDownload();
      img.src = companyLogo;
    } else {
      generateAndDownload();
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const result = event.target?.result as string;
        const now = Date.now();
        localStorage.setItem('company_logo', result);
        localStorage.setItem('company_logo_updatedAt', String(now));
        setCompanyLogo(result);
        recordGlobalActivityLog('تعديل شعار الشركة', 'تم رفع شعار جديد للشركة');
        window.dispatchEvent(new Event('company_logo_updated'));
        window.dispatchEvent(new Event('storage'));
        
        try {
          await saveSupabaseDoc('system_config', { id: 'company_logo', value: result, updatedAt: now });
        } catch (err) {
          console.error("Error saving logo to cloud:", err);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const removeLogo = async () => {
    const now = Date.now();
    localStorage.removeItem('company_logo');
    localStorage.setItem('company_logo_updatedAt', String(now));
    setCompanyLogo(null);
    recordGlobalActivityLog('حذف شعار الشركة', 'تم حذف شعار الشركة');
    window.dispatchEvent(new Event('company_logo_updated'));
    window.dispatchEvent(new Event('storage'));
    
    try {
      await saveSupabaseDoc('system_config', { id: 'company_logo', value: '', updatedAt: now });
    } catch (err) {
      console.error("Error removing logo from cloud:", err);
    }
  };

  const [showServiceKey, setShowServiceKey] = useState(false);

  const handleAutoCreateDatabase = async () => {
    if (!supabaseConfig.supabaseServiceKey) {
      setSupabaseSyncType('error');
      setSupabaseSyncStatus('يرجى إدخال Service Role Key أولاً.');
      return;
    }
    
    // Save current inputs and reset client to ensure we use the Service Role Key
    saveSupabaseConfig(supabaseConfig);
    resetSupabaseClient();
    
    setSupabaseSyncLoading(true);
    setSupabaseSyncType('info');
    setSupabaseSyncStatus('جاري محاولة إنشاء وتجهيز الجداول تلقائياً...');
    
    try {
      const result = await autoCreateSupabaseTable();
      if (result.success) {
        setSupabaseSyncType('success');
        setSupabaseSyncStatus(result.message);
      } else {
        setSupabaseSyncType('error');
        setSupabaseSyncStatus(result.message);
      }
    } catch (err: any) {
      setSupabaseSyncType('error');
      setSupabaseSyncStatus(`خطأ: ${err.message}`);
    } finally {
      setSupabaseSyncLoading(false);
    }
  };

  const handleSaveSupabaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseConfig.supabaseUrl || !supabaseConfig.supabaseAnonKey) {
      setSupabaseSyncType('error');
      setSupabaseSyncStatus('يرجى ملء الحقول الأساسية (Supabase URL و Anon Key) على الأقل.');
      return;
    }
    saveSupabaseConfig(supabaseConfig);
    resetSupabaseClient();
    setSupabaseSyncType('success');
    setSupabaseSyncStatus('تم حفظ إعدادات Supabase بنجاح!');
  };

  const handleClearSupabaseConfig = () => {
    if (window.confirm('هل أنت متأكد من رغبتك في إزالة إعدادات Supabase الحالية؟')) {
      clearSupabaseConfig();
      resetSupabaseClient();
      setSupabaseConfig({
        supabaseUrl: '',
        supabaseAnonKey: '',
        supabaseServiceKey: ''
      });
      setSupabaseSyncType('info');
      setSupabaseSyncStatus('تم إزالة إعدادات Supabase من الذاكرة المحلية.');
    }
  };

  const handleUploadToSupabase = async () => {
    setSupabaseSyncLoading(true);
    setSupabaseSyncType('info');
    setSupabaseSyncStatus('بدء رفع البيانات...');
    try {
      await uploadLocalDataToSupabase((progressMessage) => {
        setSupabaseSyncStatus(progressMessage);
      });
      setSupabaseSyncType('success');
      setSupabaseSyncStatus('تم رفع ومزامنة كافة البيانات المحلية إلى Supabase بنجاح! 🚀');
    } catch (err: any) {
      setSupabaseSyncType('error');
      setSupabaseSyncStatus(`خطأ أثناء الرفع: ${err.message}`);
    } finally {
      setSupabaseSyncLoading(false);
    }
  };

  const handleDownloadFromSupabase = async () => {
    if (!window.confirm('تنبيه هام: تحميل البيانات من Supabase سيقوم باستبدال كافة البيانات المحلية الحالية في هذا المتصفح. هل تريد المتابعة؟')) {
      return;
    }
    setSupabaseSyncLoading(true);
    setSupabaseSyncType('info');
    setSupabaseSyncStatus('بدء تحميل واستيراد البيانات من Supabase...');
    try {
      await downloadDataFromSupabase((progressMessage) => {
        setSupabaseSyncStatus(progressMessage);
      });
      setSupabaseSyncType('success');
      setSupabaseSyncStatus('تم تحميل واستعادة كافة البيانات من Supabase بنجاح! يرجى إعادة تحميل الصفحة لتحديث العرض.');
    } catch (err: any) {
      setSupabaseSyncType('error');
      setSupabaseSyncStatus(`خطأ أثناء التحميل: ${err.message}`);
    } finally {
      setSupabaseSyncLoading(false);
    }
  };

  const handleResetAppEntirely = async () => {
    const confirm1 = window.confirm(
      "⚠️ تنبيه خطير جداً:\n\n" +
      "هذا الإجراء سيقوم بحذف وتصفير كافة البيانات في التطبيق تماماً (الزبائن، البضائع، المخزن، المسافرين، الفيشات، التحويلات المالية، العمليات المالية، والنشاطات)!\n\n" +
      "سيتم الإبقاء فقط على حسابك الشخصي (المدير الحالي) لكي تتمكن من مواصلة تسجيل الدخول.\n\n" +
      "هل أنت متأكد تماماً وتريد تصفير كل شيء والبدء من جديد؟"
    );
    if (!confirm1) return;

    const confirm2 = window.confirm(
      "تأكيد أخير:\n\n" +
      "هل تريد فعلاً مسح كل شيء من قاعدة البيانات السحابية (Supabase) والمحلية بشكل نهائي ولا يمكن استرجاعه؟"
    );
    if (!confirm2) return;

    setSupabaseSyncLoading(true);
    setSupabaseSyncType('info');
    setSupabaseSyncStatus('جاري تصفير قاعدة البيانات ومسح السجلات...');

    try {
      // 1. Clear Supabase (wrapped in try-catch to keep local reset working even if Supabase is offline/unconfigured/has RLS error)
      try {
        const supabase = getSupabaseClient();
        if (supabase) {
          // Delete all collections except system_users
          const { error: err1 } = await supabase
            .from('dnl_sync_data')
            .delete()
            .neq('collection', 'system_users');

          if (err1) {
            console.warn('Error deleting non-user tables from Supabase:', err1);
          }

          // Also update nextId to '1' in system_config
          try {
            await supabase.from('dnl_sync_data').upsert({
              collection: 'system_config',
              id: 'nextId',
              data: { value: '1' },
              updated_at: Date.now()
            }, { onConflict: 'collection,id' });
          } catch (e) {}

          // Keep all active system_users in Supabase under system_users
          let systemUsersRaw: any[] = [];
          try {
            systemUsersRaw = JSON.parse(localStorage.getItem('system_users') || '[]');
          } catch {}
          let usersToKeep = systemUsersRaw.filter((u: any) => u && !u.isDeleted);
          
          if (supabase) {
            // Upsert all active users back to Supabase
            for (const usr of usersToKeep) {
              try {
                await supabase.from('dnl_sync_data').upsert({
                  collection: 'system_users',
                  id: usr.id,
                  data: usr,
                  updated_at: Date.now()
                }, { onConflict: 'collection,id' });
              } catch (e) {}
            }
          }
        }
      } catch (sbErr) {
        console.warn('Supabase not configured or failed during reset:', sbErr);
      }

      // 2. Clear localStorage (data collections only, keeping system_users)
      const collectionsToWipe = [
        'customers',
        'goods',
        'passagers',
        'passagerShipments',
        'treasuryTransactions',
        'dispatches',
        'transfers',
        'passagerExchanges',
        'saisieRows',
        'activityLogs'
      ];
      collectionsToWipe.forEach(col => {
        localStorage.removeItem(col);
      });

      // Clear tombstones except system_users
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        if (key.startsWith('tombstone_') && !key.includes('system_users')) {
          localStorage.removeItem(key);
        }
      });

      // 3. Keep all active users in system_users local storage
      let systemUsersLocal: any[] = [];
      try {
        systemUsersLocal = JSON.parse(localStorage.getItem('system_users') || '[]');
      } catch {}

      let activeUsersLocal = systemUsersLocal.filter((u: any) => u && !u.isDeleted);
      
      localStorage.setItem('system_users', JSON.stringify(activeUsersLocal));

      const currentUserRaw = localStorage.getItem('current_user');
      let currentUserObj: any = null;
      if (currentUserRaw) {
        try { currentUserObj = JSON.parse(currentUserRaw); } catch {}
      }
      const activeUserToKeep = currentUserObj && activeUsersLocal.some((m: any) => m.id === currentUserObj.id) 
        ? currentUserObj 
        : (activeUsersLocal[0] || currentUser);

      if (activeUserToKeep) {
        localStorage.setItem('active_operator', activeUserToKeep.name || 'المدير');
        localStorage.setItem('active_office', activeUserToKeep.office || Office.ADMIN);
        localStorage.setItem('active_role', activeUserToKeep.role || UserRole.MANAGER);
        localStorage.setItem('active_permissions', JSON.stringify(activeUserToKeep.permissions || []));
        localStorage.setItem('current_user', JSON.stringify(activeUserToKeep));
        if (activeUserToKeep.password) {
          localStorage.setItem('active_user_password', activeUserToKeep.password);
        }
      }

      // Reset nextId locally
      localStorage.setItem('nextId', '1');
      recordGlobalActivityLog('تفريغ قاعدة البيانات', 'تم تفريغ وحذف جميع بيانات وتاريخ التطبيق من قبل المدير');

      setSupabaseSyncType('success');
      setSupabaseSyncStatus('تم تصفير التطبيق بنجاح ومسح كافة البيانات! سيتم إعادة تحميل الصفحة الآن لتبدأ بسجل نظيف.');
      
      setTimeout(() => {
        window.location.reload();
      }, 2500);

    } catch (err: any) {
      setSupabaseSyncType('error');
      setSupabaseSyncStatus(`حدث خطأ أثناء التصفير: ${err.message}`);
    } finally {
      setSupabaseSyncLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50/50 pb-20" dir="rtl">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-xl border-b border-neutral-200/60 sticky top-0 z-40 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="p-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-600 rounded-xl transition-all"
            >
              <ArrowRight size={22} />
            </button>
            <div>
              <h1 className="text-2xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                <Settings size={24} className="text-blue-600" />
                إعدادات النظام
              </h1>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 pt-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Sidebar Tabs */}
          <div className="space-y-2">
            {isManager && (
              <>
                <button
                  onClick={() => setTab('logo')}
                  className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl font-bold transition-all ${
                    tab === 'logo' 
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' 
                    : 'bg-white text-neutral-500 hover:bg-neutral-100 border border-neutral-100'
                  }`}
                >
                  <ImageIcon size={20} />
                  الشعار وأيقونات التطبيق
                </button>
                <button
                  onClick={() => setTab('users')}
                  className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl font-bold transition-all ${
                    tab === 'users' 
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' 
                    : 'bg-white text-neutral-500 hover:bg-neutral-100 border border-neutral-100'
                  }`}
                >
                  <Users size={20} />
                  المستخدمين
                </button>
                <button
                  onClick={() => setTab('supabase')}
                  className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl font-bold transition-all ${
                    tab === 'supabase' 
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' 
                    : 'bg-white text-neutral-500 hover:bg-neutral-100 border border-neutral-100'
                  }`}
                >
                  <Database size={20} />
                  سحابة Supabase
                </button>
              </>
            )}
            <button
              onClick={() => setTab('profile')}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl font-bold transition-all ${
                tab === 'profile' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' 
                : 'bg-white text-neutral-500 hover:bg-neutral-100 border border-neutral-100'
              }`}
            >
              <Shield size={20} />
              الملف الشخصي
            </button>
          </div>

          {/* Content Area */}
          <div className="md:col-span-3 space-y-6">
            {tab === 'users' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between px-2">
                  <h3 className="text-xl font-black text-neutral-800">إدارة المستخدمين</h3>
                  <button
                    onClick={() => {
                      setEditingUserId(null);
                      setNewUser({ name: '', phone: '', email: '', password: '', office: Office.TURKEY, role: UserRole.WORKER });
                      setShowUserModal(true);
                    }}
                    className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-500/20 transition-all active:scale-95"
                  >
                    <Users size={18} />
                    إضافة مستخدم جديد
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {systemUsers.map(user => (
                    <div key={user.id} className="bg-white p-5 rounded-[2rem] border border-neutral-100 shadow-sm flex items-center justify-between group hover:border-neutral-200 transition-all">
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                          user.office === Office.TURKEY ? 'bg-blue-50 text-blue-600' :
                          user.office === Office.ALGERIA ? 'bg-emerald-50 text-emerald-600' :
                          'bg-rose-50 text-rose-600'
                        }`}>
                          {user.office === Office.TURKEY ? <Building2 size={24} /> :
                           user.office === Office.ALGERIA ? <Map size={24} /> :
                           <Shield size={24} />}
                        </div>
                        <div>
                          <p className="font-black text-neutral-900">{user.name}</p>
                          <p className="text-xs font-bold text-neutral-500 mt-0.5">
                            {user.role === UserRole.MANAGER ? 'مدير' : 'موظف'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEditUser(user)}
                          className="p-2.5 text-blue-500 hover:text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-all"
                          title="تعديل"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button
                          onClick={() => setUserToDelete(user)}
                          className="p-2.5 text-rose-500 hover:text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-all"
                          title="حذف"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Empty State */}
                {systemUsers.length === 0 && (
                  <div className="bg-white rounded-[2rem] p-12 border border-dashed border-neutral-200 text-center space-y-4">
                    <div className="w-16 h-16 bg-neutral-50 rounded-2xl flex items-center justify-center text-neutral-300 mx-auto">
                      <Users size={32} />
                    </div>
                    <p className="text-neutral-500 font-bold">لا يوجد مستخدمين مضافين حالياً</p>
                  </div>
                )}
              </div>
            )}

            {tab === 'profile' && (
              <div className="space-y-6">
                {profileMessage.text && (
                  <div className={`p-4 rounded-2xl text-sm font-bold text-center border ${
                    profileMessage.type === 'success' 
                    ? 'bg-emerald-50 border-emerald-100 text-emerald-600' 
                    : 'bg-rose-50 border-rose-100 text-rose-600'
                  }`}>
                    {profileMessage.text}
                  </div>
                )}

                <div className="bg-white rounded-[2rem] p-8 border border-neutral-100 shadow-sm">
                  <h3 className="text-xl font-black text-neutral-800 mb-6 flex items-center gap-2">
                    <Users size={22} className="text-blue-500" />
                    المعلومات الشخصية
                  </h3>
                  <form onSubmit={handleUpdateProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-sm font-bold text-neutral-700 mr-2">الاسم الكامل</label>
                        <input
                          type="text"
                          value={profileData.name}
                          onChange={(e) => setProfileData({...profileData, name: e.target.value})}
                          className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-bold text-neutral-700 mr-2">رقم الهاتف</label>
                        <input
                          type="tel"
                          value={profileData.phone}
                          onChange={(e) => setProfileData({...profileData, phone: e.target.value})}
                          className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-2 space-y-1.5">
                        <label className="text-sm font-bold text-neutral-700 mr-2">البريد الإلكتروني</label>
                        <input
                          type="email"
                          value={profileData.email}
                          onChange={(e) => setProfileData({...profileData, email: e.target.value})}
                          className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-left"
                          dir="ltr"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-sm shadow-lg shadow-blue-500/20 transition-all active:scale-95 flex items-center gap-2"
                      >
                        <CheckCircle2 size={18} />
                        حفظ التعديلات
                      </button>
                    </div>
                  </form>
                </div>

                <div className="bg-white rounded-[2rem] p-8 border border-neutral-100 shadow-sm">
                  <h3 className="text-xl font-black text-neutral-800 mb-6 flex items-center gap-2">
                    <Shield size={22} className="text-rose-500" />
                    تغيير كلمة المرور
                  </h3>
                  <form onSubmit={handleChangePassword} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-neutral-700 mr-2">كلمة المرور القديمة</label>
                      <input
                        type="password"
                        value={passwordChange.oldPassword}
                        onChange={(e) => setPasswordChange({...passwordChange, oldPassword: e.target.value})}
                        className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-left"
                        dir="ltr"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-sm font-bold text-neutral-700 mr-2">كلمة المرور الجديدة</label>
                        <input
                          type="password"
                          value={passwordChange.newPassword}
                          onChange={(e) => setPasswordChange({...passwordChange, newPassword: e.target.value})}
                          className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-left"
                          dir="ltr"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-bold text-neutral-700 mr-2">تأكيد كلمة المرور الجديدة</label>
                        <input
                          type="password"
                          value={passwordChange.confirmPassword}
                          onChange={(e) => setPasswordChange({...passwordChange, confirmPassword: e.target.value})}
                          className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-left"
                          dir="ltr"
                          required
                        />
                      </div>
                    </div>
                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        className="px-8 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black text-sm shadow-lg shadow-rose-500/20 transition-all active:scale-95 flex items-center gap-2"
                      >
                        <Edit2 size={18} />
                        تحديث كلمة المرور
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {tab === 'logo' && (
              <div className="space-y-8">
                <div className="bg-white rounded-[2rem] p-8 border border-neutral-100 shadow-sm space-y-8">
                  <div className="text-right">
                    <h2 className="text-2xl font-black text-neutral-900 tracking-tight">شعار المؤسسة</h2>
                    <p className="text-neutral-500 font-bold mt-1">هذا الشعار سيظهر في واجهة الدخول والتقارير</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 items-center">
                    <div className="space-y-4">
                      <div className="relative group cursor-pointer">
                        <input 
                          type="file" 
                          accept="image/*" 
                          onChange={handleLogoUpload}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                        <div className="p-8 bg-neutral-50 rounded-[2.5rem] border-2 border-dashed border-neutral-200 group-hover:border-blue-400 group-hover:bg-blue-50/50 transition-all text-center space-y-4">
                          <div className="w-16 h-16 rounded-[1.5rem] bg-white shadow-sm flex items-center justify-center text-blue-500 mx-auto group-hover:scale-110 transition-transform">
                            <Upload size={28} />
                          </div>
                          <div>
                            <p className="font-black text-neutral-700">رفع شعار جديد</p>
                            <p className="text-xs text-neutral-400 font-bold mt-1">PNG, JPG, SVG (يفضل خلفية شفافة)</p>
                          </div>
                        </div>
                      </div>
                      {companyLogo && (
                        <button
                          onClick={removeLogo}
                          className="w-full py-3 text-rose-500 font-black text-sm hover:bg-rose-50 rounded-xl transition-colors flex items-center justify-center gap-2"
                        >
                          <Trash2 size={16} />
                          حذف الشعار الحالي
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col items-center justify-center p-8 bg-neutral-50/50 rounded-[2.5rem] border border-neutral-100 min-h-[200px]">
                      {companyLogo ? (
                        <img src={companyLogo} alt="Company Logo" className="max-w-full max-h-[120px] object-contain mix-blend-multiply drop-shadow-sm" />
                      ) : (
                        <CompanyLogo size="lg" className="opacity-40 grayscale" />
                      )}
                      <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mt-6">المعاينة الحالية</p>
                    </div>
                  </div>
                </div>

                {/* PWA Icon Export / Generator Section */}
                <div className="bg-white rounded-[2rem] p-8 border border-neutral-100 shadow-sm space-y-6 text-right" dir="rtl">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-2 bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-full text-xs font-bold">
                        <DownloadCloud size={14} className="text-amber-600" />
                        <span>تصدير أيقونات PWA مطابقة للمواصفات العالمية</span>
                      </div>
                      <h3 className="text-2xl font-black text-neutral-900 tracking-tight mt-2">تحميل أيقونات التطبيق (PNG Icons)</h3>
                      <p className="text-sm text-neutral-500 font-bold max-w-2xl leading-relaxed">
                        يمكنك بضغطة زر توليد وتحميل أيقونات PNG سليمة 100% ومصممة مباشرة من شعار المؤسسة بأبعاد <span className="font-mono text-indigo-600 font-black">192x192</span> و <span className="font-mono text-indigo-600 font-black">512x512</span> لاستخدامها في Vercel أو PWABuilder!
                      </p>
                    </div>
                    <div className="w-14 h-14 rounded-[1.5rem] bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 shrink-0">
                      <ImageIcon size={28} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                    <button
                      onClick={() => downloadGeneratedIcon(192, false, 'icon-192.png')}
                      className="p-4 bg-neutral-50 hover:bg-amber-50/60 border border-neutral-200 hover:border-amber-300 rounded-2xl transition-all flex items-center justify-between group text-right cursor-pointer shadow-sm"
                    >
                      <div className="space-y-0.5">
                        <p className="font-black text-xs text-neutral-900">icon-192.png</p>
                        <p className="text-[11px] text-neutral-400 font-semibold">192x192 PNG (standard)</p>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-white shadow-sm flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform">
                        <DownloadCloud size={18} />
                      </div>
                    </button>

                    <button
                      onClick={() => downloadGeneratedIcon(512, false, 'icon-512.png')}
                      className="p-4 bg-neutral-50 hover:bg-amber-50/60 border border-neutral-200 hover:border-amber-300 rounded-2xl transition-all flex items-center justify-between group text-right cursor-pointer shadow-sm"
                    >
                      <div className="space-y-0.5">
                        <p className="font-black text-xs text-neutral-900">icon-512.png</p>
                        <p className="text-[11px] text-neutral-400 font-semibold">512x512 PNG (standard)</p>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-white shadow-sm flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform">
                        <DownloadCloud size={18} />
                      </div>
                    </button>

                    <button
                      onClick={() => downloadGeneratedIcon(192, true, 'icon-maskable-192.png')}
                      className="p-4 bg-neutral-50 hover:bg-blue-50/60 border border-neutral-200 hover:border-blue-300 rounded-2xl transition-all flex items-center justify-between group text-right cursor-pointer shadow-sm"
                    >
                      <div className="space-y-0.5">
                        <p className="font-black text-xs text-neutral-900">icon-maskable-192.png</p>
                        <p className="text-[11px] text-neutral-400 font-semibold">192x192 PNG (maskable)</p>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-white shadow-sm flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                        <DownloadCloud size={18} />
                      </div>
                    </button>

                    <button
                      onClick={() => downloadGeneratedIcon(512, true, 'icon-maskable-512.png')}
                      className="p-4 bg-neutral-50 hover:bg-blue-50/60 border border-neutral-200 hover:border-blue-300 rounded-2xl transition-all flex items-center justify-between group text-right cursor-pointer shadow-sm"
                    >
                      <div className="space-y-0.5">
                        <p className="font-black text-xs text-neutral-900">icon-maskable-512.png</p>
                        <p className="text-[11px] text-neutral-400 font-semibold">512x512 PNG (maskable)</p>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-white shadow-sm flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                        <DownloadCloud size={18} />
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'supabase' && (
              <div className="space-y-6">
                {/* Supabase Status & Actions */}
                <div className="bg-white rounded-[2rem] p-8 border border-neutral-100 shadow-sm space-y-6">
                  <div className="text-right">
                    <h3 className="text-xl font-black text-neutral-800 flex items-center gap-2">
                      <Database size={22} className="text-emerald-600" />
                      إدارة السحابة (Supabase)
                    </h3>
                    <p className="text-sm font-bold text-neutral-400 mt-1">
                      تم ربط التطبيق تلقائياً بقاعدة البيانات السحابية لضمان مزامنة البيانات بين كافة الأجهزة. يمكنك استخدام الخيارات أدناه للتحكم اليدوي إذا لزم الأمر.
                    </p>
                  </div>

                  {supabaseSyncStatus && (
                    <div className={`p-4 rounded-2xl text-sm font-bold text-center border ${
                      supabaseSyncType === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' :
                      supabaseSyncType === 'error' ? 'bg-rose-50 border-rose-100 text-rose-600' :
                      'bg-blue-50 border-blue-100 text-blue-600'
                    }`}>
                      {supabaseSyncStatus}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button
                      onClick={handleUploadToSupabase}
                      disabled={supabaseSyncLoading}
                      className="p-6 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-[2rem] flex flex-col items-center gap-3 transition-all group disabled:opacity-50"
                    >
                      <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-emerald-600 shadow-sm group-hover:scale-110 transition-transform">
                        <Upload size={24} />
                      </div>
                      <div className="text-center">
                        <p className="font-black text-emerald-900">رفع البيانات للسحابة</p>
                        <p className="text-[10px] text-emerald-600 font-bold mt-0.5">إرسال كافة البيانات المحلية للسيرفر</p>
                      </div>
                    </button>
                    <button
                      onClick={handleDownloadFromSupabase}
                      disabled={supabaseSyncLoading}
                      className="p-6 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-[2rem] flex flex-col items-center gap-3 transition-all group disabled:opacity-50"
                    >
                      <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-blue-600 shadow-sm group-hover:scale-110 transition-transform">
                        <DownloadCloud size={24} />
                      </div>
                      <div className="text-center">
                        <p className="font-black text-blue-900">تحميل من السحابة</p>
                        <p className="text-[10px] text-blue-600 font-bold mt-0.5">استرجاع البيانات من السيرفر لهذا الجهاز</p>
                      </div>
                    </button>
                  </div>

                  <div className="bg-amber-50 rounded-2xl p-6 border border-amber-200">
                    <h4 className="font-bold text-amber-900 mb-2 flex items-center gap-2">
                      <Shield size={18} />
                      تفعيل المزامنة الفورية (Realtime)
                    </h4>
                    <p className="text-sm text-amber-800 mb-4 font-medium leading-relaxed">
                      لتعمل المزامنة الفورية بشكل صحيح، يجب تفعيل خاصية Realtime لجدول <code>dnl_sync_data</code>. 
                      قم بنسخ الكود التالي وتشغيله في <strong>SQL Editor</strong> داخل لوحة تحكم Supabase الخاصة بك:
                    </p>
                    <div className="bg-amber-950/90 p-4 rounded-xl relative group">
                      <code className="text-amber-100 text-sm font-mono text-left block" dir="ltr">
                        begin;<br/>
                        drop publication if exists supabase_realtime;<br/>
                        create publication supabase_realtime;<br/>
                        commit;<br/>
                        alter publication supabase_realtime add table dnl_sync_data;
                      </code>
                    </div>
                  </div>
                  <div className="pt-6 border-t border-neutral-100">
                    <button
                      onClick={handleResetAppEntirely}
                      disabled={supabaseSyncLoading}
                      className="w-full p-4 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-2xl font-black text-sm flex items-center justify-center gap-3 transition-all border border-rose-100"
                    >
                      <Trash2 size={20} />
                      تصفير قاعدة البيانات بالكامل (خطر)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete User Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 bg-neutral-900/40 backdrop-blur-md"
            onClick={() => setUserToDelete(null)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="relative w-full max-w-md bg-white rounded-[3rem] p-10 shadow-2xl overflow-hidden text-right border border-neutral-100"
          >
            <div className="flex flex-col items-center text-center gap-8">
              <div className="w-24 h-24 rounded-[2rem] bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shadow-inner">
                <Trash2 size={48} />
              </div>
              
              <div className="space-y-4">
                <h2 className="text-3xl font-black text-neutral-900 tracking-tight">تأكيد حذف المستخدم</h2>
                <p className="text-neutral-500 font-bold leading-relaxed text-lg px-2">
                  هل أنت متأكد من حذف حساب <span className="text-neutral-900">{userToDelete.name}</span>؟
                  <br />
                  يرجى كتابة اسم المستخدم للتأكيد.
                </p>
              </div>

              <input
                type="text"
                value={deleteConfirmName}
                onChange={(e) => setDeleteConfirmName(e.target.value)}
                placeholder={userToDelete.name}
                className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-lg rounded-2xl focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 block px-6 py-4 outline-none font-black text-center"
              />

              <div className="grid grid-cols-2 gap-4 w-full">
                <button
                  onClick={() => setUserToDelete(null)}
                  className="py-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-600 rounded-2xl font-black text-lg transition-all"
                >
                  إلغاء
                </button>
                <button
                  onClick={confirmDeleteUser}
                  disabled={deleteConfirmName !== userToDelete.name}
                  className="py-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-2xl font-black shadow-lg shadow-rose-200 transition-all active:scale-95 text-lg"
                >
                  حذف نهائي
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* User Add/Edit Modal */}
      <AnimatePresence>
        {showUserModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-neutral-900/40 backdrop-blur-md"
              onClick={() => setShowUserModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border border-neutral-100 my-auto"
            >
              <div className="p-8 sm:p-10">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-2xl font-black text-neutral-900 tracking-tight flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${editingUserId ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>
                      {editingUserId ? <Edit2 size={24} /> : <Users size={24} />}
                    </div>
                    {editingUserId ? 'تعديل بيانات المستخدم' : 'إضافة مستخدم جديد'}
                  </h2>
                  <button
                    onClick={() => setShowUserModal(false)}
                    className="p-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-500 rounded-2xl transition-all"
                  >
                    <X size={20} />
                  </button>
                </div>

                <form onSubmit={handleAddUser} className="space-y-6">
                  {userFormError && (
                    <div className="p-4 bg-rose-50 border border-rose-100 text-rose-600 text-sm font-bold rounded-2xl text-center">
                      {userFormError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-neutral-700 mr-2">الاسم الكامل</label>
                      <input
                        type="text"
                        value={newUser.name}
                        onChange={(e) => setNewUser({...newUser, name: e.target.value})}
                        placeholder="الاسم كامل"
                        className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 block px-4 py-3 outline-none font-medium"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-neutral-700 mr-2">رقم الهاتف</label>
                      <input
                        type="tel"
                        value={newUser.phone}
                        onChange={(e) => setNewUser({...newUser, phone: e.target.value})}
                        placeholder="0x xx xx xx xx"
                        className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 block px-4 py-3 outline-none font-medium"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-neutral-700 mr-2">البريد الإلكتروني / اسم الدخول</label>
                      <input
                        type="text"
                        value={newUser.email}
                        onChange={(e) => setNewUser({...newUser, email: e.target.value})}
                        placeholder="user@example.com"
                        className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 block px-4 py-3 outline-none font-medium text-left"
                        dir="ltr"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-neutral-700 mr-2">كلمة المرور</label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={newUser.password}
                          onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                          placeholder="••••••••"
                          className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 block px-4 py-3 pl-12 outline-none font-medium text-left"
                          dir="ltr"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute inset-y-0 left-0 pl-4 flex items-center text-neutral-400 hover:text-neutral-600 transition-colors"
                        >
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>
                    <div className="col-span-1 sm:col-span-2 space-y-1.5">
                      <label className="text-sm font-bold text-neutral-700 mr-2">الصلاحية</label>
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { id: UserRole.MANAGER, label: 'مدير (صلاحية كاملة)', icon: Shield },
                          { id: UserRole.WORKER, label: 'موظف (صلاحية محدودة)', icon: Users }
                        ].map((roleOpt) => (
                          <button
                            key={roleOpt.id}
                            type="button"
                            onClick={() => setNewUser({...newUser, role: roleOpt.id})}
                            className={`flex items-center justify-center gap-2 p-3 rounded-2xl border transition-all ${
                              newUser.role === roleOpt.id
                              ? 'bg-blue-50 border-blue-200 text-blue-600'
                              : 'bg-white border-neutral-100 text-neutral-400 hover:border-neutral-200'
                            }`}
                          >
                            <roleOpt.icon size={18} />
                            <span className="text-xs font-black">{roleOpt.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="col-span-1 sm:col-span-2 space-y-1.5">
                      <label className="text-sm font-bold text-neutral-700 mr-2">مكان العمل (المكتب)</label>
                      <div className="grid grid-cols-3 gap-3">
                        {[
                          { id: Office.TURKEY, label: 'مكتب تركيا', icon: Building2 },
                          { id: Office.ALGERIA, label: 'مكتب الجزائر', icon: Map },
                          { id: Office.ADMIN, label: 'الإدارة العامة', icon: Shield }
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setNewUser({...newUser, office: opt.id})}
                            className={`flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all ${
                              newUser.office === opt.id
                              ? 'bg-blue-50 border-blue-200 text-blue-600'
                              : 'bg-white border-neutral-100 text-neutral-400 hover:border-neutral-200'
                            }`}
                          >
                            <opt.icon size={20} />
                            <span className="text-xs font-black">{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {newUser.role === UserRole.WORKER && (
                      <div className="col-span-1 sm:col-span-2 space-y-3 pt-4 border-t border-neutral-100">
                        <label className="text-sm font-black text-neutral-800 mr-2">الأزرار (الأقسام) التي تظهر للموظف</label>
                        <p className="text-[10px] font-bold text-neutral-400 mr-2 -mt-2">اختر الأقسام التي سيسمح للموظف بالوصول إليها من القائمة الرئيسية</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {availableModules.map((module) => (
                            <button
                              key={module.id}
                              type="button"
                              onClick={() => togglePermission(module.id)}
                              className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-[11px] font-black transition-all ${
                                (newUser.permissions || []).includes(module.id)
                                ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-200'
                                : 'bg-neutral-50 border-neutral-100 text-neutral-500 hover:border-neutral-200'
                              }`}
                            >
                              <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                                (newUser.permissions || []).includes(module.id) ? 'bg-white text-blue-600' : 'bg-neutral-200 text-transparent'
                              }`}>
                                <CheckCircle2 size={10} />
                              </div>
                              <span className="truncate">{module.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-4 pt-4">
                    <button
                      type="submit"
                      className="flex-1 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
                    >
                      {editingUserId ? <Edit2 size={18} /> : <CheckCircle2 size={18} />}
                      {editingUserId ? 'حفظ التعديلات' : 'إضافة المستخدم'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowUserModal(false)}
                      className="px-8 py-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-600 rounded-2xl font-black transition-all"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
