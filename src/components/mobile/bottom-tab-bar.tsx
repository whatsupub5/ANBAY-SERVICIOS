'use client';

import { motion } from 'framer-motion';
import { Home, MessageCircle, User, ArrowLeft } from 'lucide-react';

export type TabId = 'home' | 'mensajes' | 'perfil';

interface BottomTabBarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  unreadCount?: number;
  showBack?: boolean;
  onBack?: () => void;
  axisLabel?: string;
}

const tabs: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'mensajes', label: 'Mensajes', icon: MessageCircle },
  { id: 'perfil', label: 'Perfil', icon: User },
];

export function BottomTabBar({ activeTab, onTabChange, unreadCount = 0, showBack, onBack, axisLabel }: BottomTabBarProps) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200 bg-white/95 backdrop-blur-xl" aria-label="Navegación principal">
      <div className="mx-auto flex max-w-md items-center justify-around px-2 py-1" role="tablist" aria-orientation="horizontal">
        {/* Back button in axis view */}
        {showBack && onBack ? (
          <button
            onClick={onBack}
            className="relative flex flex-col items-center gap-0.5 px-3 py-2 transition-colors"
            aria-label={axisLabel || 'Volver'}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
              <ArrowLeft className="h-5 w-5 text-slate-600" />
            </div>
            <span className="text-[10px] font-medium text-slate-500">
              {axisLabel || 'Volver'}
            </span>
          </button>
        ) : (
          // Placeholder space
          <div className="w-16" aria-hidden="true" />
        )}

        {/* Main tabs */}
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className="relative flex flex-col items-center gap-0.5 px-3 py-2 transition-colors"
              role="tab"
              aria-selected={isActive}
              aria-label={tab.label}
            >
              {isActive && (
                <motion.div
                  layoutId="tab-indicator"
                  className="absolute -top-1 h-0.5 w-6 rounded-full bg-[#3B82F6]"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              <div className="relative">
                <Icon
                  className={`h-5 w-5 transition-colors ${
                    isActive ? 'text-[#3B82F6]' : 'text-slate-400'
                  }`}
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
                {tab.id === 'mensajes' && unreadCount > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white"
                    role="status"
                    aria-label={`${unreadCount} mensajes sin leer`}
                  >
                    {unreadCount}
                  </motion.span>
                )}
              </div>
              <span
                className={`text-[10px] font-medium transition-colors ${
                  isActive ? 'text-[#3B82F6]' : 'text-slate-400'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
      {/* Safe area for iOS */}
      <div className="h-[env(safe-area-inset-bottom)]" aria-hidden="true" />
    </nav>
  );
}
