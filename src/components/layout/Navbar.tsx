import { 
  Users, 
  Building2, 
  Package, 
  User, 
  FileText, 
  AlertCircle,
  Home
} from 'lucide-react';
import { motion } from 'motion/react';

interface NavbarProps {
  currentView: string;
  onViewChange: (view: any) => void;
}

export default function Navbar({ currentView, onViewChange }: NavbarProps) {
  const tabs = [
    { id: 'home', label: 'الرئيسية', icon: Home, color: 'neutral' },
    { id: 'manager', label: 'الزبائن', icon: Users, color: 'blue' },
    { id: 'turkey', label: 'مكتب تركيا', icon: Building2, color: 'red' },
    { id: 'warehouse', label: 'المخزن', icon: Package, color: 'amber' },
    { id: 'passager', label: 'باساجي', icon: User, color: 'cyan' },
    { id: 'passager-shipment-view', label: 'الفيش', icon: FileText, color: 'indigo' },
    { id: 'shortages-view', label: 'النواقص', icon: AlertCircle, color: 'rose' },
  ];

  return (
    <nav className="bg-white border-b border-neutral-100 sticky top-0 z-40 px-4" dir="rtl">
      <div className="max-w-7xl mx-auto flex items-center justify-center gap-1 sm:gap-2 h-16 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentView === tab.id || (tab.id === 'manager' && currentView === 'home');
          
          return (
            <button
              key={tab.id}
              onClick={() => onViewChange(tab.id)}
              className={`
                relative flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-black transition-all shrink-0
                ${isActive 
                  ? `bg-${tab.color}-50 text-${tab.color}-600 shadow-sm` 
                  : 'text-neutral-400 hover:bg-neutral-50 hover:text-neutral-600'
                }
              `}
            >
              <Icon size={16} />
              <span className="hidden sm:inline">{tab.label}</span>
              {isActive && (
                <motion.div
                  layoutId="active-tab"
                  className={`absolute -bottom-px left-0 right-0 h-0.5 bg-${tab.color}-600 rounded-full`}
                  initial={false}
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
