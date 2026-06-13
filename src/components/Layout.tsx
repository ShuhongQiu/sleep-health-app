import { Moon, LayoutDashboard, BookOpen, Heart, BarChart2, Settings, Watch } from 'lucide-react';
import type { Page } from '../types';

interface Props {
  current: Page;
  onNavigate: (p: Page) => void;
  children: React.ReactNode;
}

const navItems: { id: Page; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: '总览', icon: LayoutDashboard },
  { id: 'sleep', label: '睡眠', icon: Moon },
  { id: 'daily', label: '日志', icon: BookOpen },
  { id: 'health', label: '健康', icon: Heart },
  { id: 'analysis', label: '分析', icon: BarChart2 },
  { id: 'wearable', label: '设备', icon: Watch },
  { id: 'settings', label: '设置', icon: Settings },
];

export default function Layout({ current, onNavigate, children }: Props) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Moon size={24} />
          <span>睡眠健康</span>
        </div>
        <nav>
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${current === id ? 'active' : ''}`}
              onClick={() => onNavigate(id)}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>
      <main className="content">{children}</main>
      <nav className="bottom-nav">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`bottom-nav-item ${current === id ? 'active' : ''}`}
            onClick={() => onNavigate(id)}
          >
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
