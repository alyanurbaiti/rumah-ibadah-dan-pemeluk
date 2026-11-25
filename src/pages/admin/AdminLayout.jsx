// File: src/pages/admin/AdminLayout.jsx
// Fungsi: Kerangka tata letak (layout) utama panel admin dengan sidebar menu navigasi, header status user, dan perutean tab.
// Dipakai oleh: AdminPage.jsx.
import { useState, useMemo, useEffect } from 'react';
import {
  LayoutDashboard, Users, Building2, UploadCloud, Database,
  UserCog, FileBarChart, History, KeyRound, ExternalLink,
  LogOut, Menu, X, ShieldCheck
} from 'lucide-react';

import AdminDashboardView from './AdminDashboardView';
import AdminPendudukView from './AdminPendudukView';
import AdminRumahIbadahView from './AdminRumahIbadahView';
import AdminImportCsvView from './AdminImportCsvView';
import AdminMasterDataView from './AdminMasterDataView';
import AdminUsersView from './AdminUsersView';
import AdminReportsView from './AdminReportsView';
import AdminLogsView from './AdminLogsView';
import ChangePasswordModal from './ChangePasswordModal';

// Menampilkan kerangka panel admin dengan sidebar responsif, pengecekan hak akses peran (admin/analis), dan pergantian tab view.
// Input props: user (objek sesi login), onLogout (callback logout), navigate. Output: layout admin utuh.
export default function AdminLayout({ user, onLogout, navigate }) {
  const isAnalis = user?.role === 'analis';

  // Read initial tab from URL hash query
  const getInitialTab = () => {
    const hash = window.location.hash || '';
    const [, qs] = hash.split('?');
    const p = new URLSearchParams(qs || '');
    const tab = p.get('tab');
    const forbiddenForAnalis = ['import', 'master', 'users', 'logs'];
    const redirectedTabs = ['analitik-bandingkan', 'analitik-tren', 'analitik-peta'];
    if (tab) {
      // Redirect legacy analitik tabs to dashboard
      if (redirectedTabs.includes(tab)) {
        window.history.replaceState(null, '', `${window.location.pathname}#/admin?tab=dashboard`);
        return 'dashboard';
      }
      if (isAnalis && forbiddenForAnalis.includes(tab)) {
        return 'dashboard';
      }
      return tab;
    }
    return 'dashboard';
  };

  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  // Sync activeTab on hashchange (e.g. browser back/forward)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash || '';
      const [, qs] = hash.split('?');
      const p = new URLSearchParams(qs || '');
      const tab = p.get('tab');
      const redirectedTabs = ['analitik-bandingkan', 'analitik-tren', 'analitik-peta'];
      if (tab) {
        // Redirect legacy analitik tabs to dashboard
        if (redirectedTabs.includes(tab)) {
          setActiveTab('dashboard');
          window.history.replaceState(null, '', `${window.location.pathname}#/admin?tab=dashboard`);
          return;
        }
        const forbiddenForAnalis = ['import', 'master', 'users', 'logs'];
        if (isAnalis && forbiddenForAnalis.includes(tab)) {
          setActiveTab('dashboard');
        } else {
          setActiveTab(tab);
        }
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [isAnalis]);

  // Dynamic menu list based on role
  const menuItems = useMemo(() => {
    if (isAnalis) {
      return [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'penduduk', label: 'Data Penduduk', icon: Users },
        { id: 'rumah-ibadah', label: 'Data Rumah Ibadah', icon: Building2 },
        { id: 'reports', label: 'Laporan & Ekspor', icon: FileBarChart }
      ];
    }

    return [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'penduduk', label: 'Data Penduduk', icon: Users },
      { id: 'rumah-ibadah', label: 'Data Rumah Ibadah', icon: Building2 },
      { id: 'import', label: 'Import Data (CSV)', icon: UploadCloud },
      { id: 'master', label: 'Master Data', icon: Database },
      { id: 'users', label: 'Pengguna', icon: UserCog },
      { id: 'reports', label: 'Laporan', icon: FileBarChart },
      { id: 'logs', label: 'Log Aktivitas', icon: History }
    ];
  }, [isAnalis]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setIsSidebarOpen(false); // close mobile sidebar
    window.location.hash = `/admin?tab=${tabId}`;
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <AdminDashboardView setActiveTab={setActiveTab} role={user?.role} />;
      case 'penduduk':
        return <AdminPendudukView isReadOnly={isAnalis} />;
      case 'rumah-ibadah':
        return <AdminRumahIbadahView isReadOnly={isAnalis} />;
      case 'reports':
        return <AdminReportsView />;
      case 'import':
        return isAnalis ? <AdminDashboardView setActiveTab={setActiveTab} role={user?.role} /> : <AdminImportCsvView />;
      case 'master':
        return isAnalis ? <AdminDashboardView setActiveTab={setActiveTab} role={user?.role} /> : <AdminMasterDataView />;
      case 'users':
        return isAnalis ? <AdminDashboardView setActiveTab={setActiveTab} role={user?.role} /> : <AdminUsersView currentUser={user} />;
      case 'logs':
        return isAnalis ? <AdminDashboardView setActiveTab={setActiveTab} role={user?.role} /> : <AdminLogsView />;
      default:
        return <AdminDashboardView setActiveTab={setActiveTab} role={user?.role} />;
    }
  };

  const activeMenu = menuItems.find(m => m.id === activeTab);

  return (
    <div className="admin-shell">
      {/* Mobile Backdrop */}
      {isSidebarOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`admin-sidebar ${isSidebarOpen ? 'open' : ''}`}>
        {/* Brand Header */}
        <div className="admin-brand-header">
          <div className="admin-brand-icon">
            <ShieldCheck size={24} color="#059669" />
          </div>
          <div className="admin-brand-text">
            <span className="brand-main">PANEL {isAnalis ? 'ANALIS' : 'ADMIN'}</span>
          </div>
          <button
            type="button"
            className="mobile-close-sidebar"
            onClick={() => setIsSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation List */}
        <nav className="admin-nav-list">
          <div className="nav-group-label">
            {isAnalis ? 'MENU ANALISIS' : 'MENU UTAMA'}
          </div>
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`admin-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => handleTabChange(item.id)}
              >
                <Icon size={18} className="nav-item-icon" />
                <span className="nav-item-label">{item.label}</span>
                {isActive && <div className="active-pill-dot" />}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer info */}
        <div className="admin-sidebar-footer">
          <div className="admin-user-card">
            <div
              className="user-avatar-badge"
              style={isAnalis ? { backgroundColor: '#eff6ff', color: '#1d4ed8' } : undefined}
            >
              {(user?.nama_lengkap || user?.username || 'A').charAt(0).toUpperCase()}
            </div>
            <div className="user-details-truncate">
              <span className="user-name-title">{user?.nama_lengkap || user?.username}</span>
              <span className={`user-role-tag ${isAnalis ? 'is-analis' : ''}`}>
                {isAnalis ? 'Pimpinan / Analis' : 'Administrator'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="admin-main-wrap">
        {/* Top Header Bar */}
        <header className="admin-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn-toggle-sidebar"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              aria-label="Toggle Navigation"
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumb-box">
              <span className="breadcrumb-root">{isAnalis ? 'Pimpinan / Analis' : 'Admin'}</span>
              <span className="breadcrumb-sep">/</span>
              <span className="breadcrumb-current">{activeMenu?.label || 'Dashboard'}</span>
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn-topbar-action"
              onClick={() => setIsPasswordModalOpen(true)}
              title="Ganti Kata Sandi"
            >
              <KeyRound size={15} />
              <span className="hide-on-mobile">Ganti Sandi</span>
            </button>

            <button
              type="button"
              className="btn-topbar-action"
              onClick={() => navigate('/')}
              title="Lihat Website Publik"
            >
              <ExternalLink size={15} />
              <span className="hide-on-mobile">Web Publik</span>
            </button>

            <button
              type="button"
              className="btn-topbar-logout"
              onClick={onLogout}
              title="Keluar dari Panel Admin"
            >
              <LogOut size={15} />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        {/* View Component Body */}
        <main className="admin-page-body">
          {renderActiveView()}
        </main>
      </div>

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </div>
  );
}
