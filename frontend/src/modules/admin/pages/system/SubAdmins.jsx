import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, UserPlus, Search, Filter, 
  MoreVertical, CheckCircle2, XCircle, Trash2, 
  User, Key, Lock, Shield, Eye, Edit2, 
  Activity, Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import SearchInput from '../../../../shared/components/SearchInput';
import { rolesApi, subAdminsApi } from '../../services/api';
import { extractList, formatDate, titleCaseStatus } from '../../utils/mappers';

const mapSubAdmin = (admin = {}) => ({
  id: admin.id || admin._id,
  name: admin.name || 'Admin',
  email: admin.email || '—',
  role: admin.roleName || admin.role || '—',
  roleId: String(admin.roleId || ''),
  lastLogin: formatDate(admin.lastLoginAt || admin.updatedAt || admin.createdAt),
  status: admin.status === 'active' || admin.status === 'Active' ? 'Active' : titleCaseStatus(admin.status || 'inactive'),
});

const MIN_PASSWORD = 8;

const SubAdmins = () => {
  const [admins, setAdmins] = useState([]);
  const [isAdding, setIsAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState(''); // role id
  const [roles, setRoles] = useState([]);
  const [saving, setSaving] = useState(false);

  const fetchAdmins = async () => {
    setLoading(true);
    const { data, error } = await subAdminsApi.getAll();
    if (!error) {
      setAdmins(extractList(data).map(mapSubAdmin));
    } else {
      setAdmins([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAdmins();
    // The roles made in Role Management.
    rolesApi.getAll().then(({ data, error }) => {
      if (error) toast.error(error);
      else setRoles(extractList(data).map((r) => ({ id: String(r._id || r.id), name: r.name })));
    });
  }, []);

  const filteredAdmins = searchQuery.trim()
    ? admins.filter((a) => {
        const q = searchQuery.trim().toLowerCase();
        return a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q) || a.role.toLowerCase().includes(q);
      })
    : admins;

  const openCreateDrawer = () => {
    setEditingAdmin(null);
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setFormRole(roles[0]?.id || '');
    setIsAdding(true);
  };

  const openEditDrawer = (admin) => {
    setEditingAdmin(admin);
    setFormName(admin.name || '');
    setFormEmail(admin.email === '—' ? '' : admin.email || '');
    setFormPassword('');
    setFormRole(roles.some((r) => r.id === admin.roleId) ? admin.roleId : '');
    setIsAdding(true);
  };

  const handleToggleStatus = async (admin) => {
    const nextStatus = admin.status === 'Active' ? 'inactive' : 'active';
    const { error } = await subAdminsApi.update(admin.id, { status: nextStatus });
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(`Admin ${nextStatus === 'active' ? 'activated' : 'deactivated'}`);
    fetchAdmins();
  };

  const handleSaveAdmin = async () => {
    if (!formName.trim() || !formEmail.trim()) {
      toast.error('Name and email are required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formEmail.trim())) {
      toast.error('Enter a valid email address');
      return;
    }
    if (!formRole) {
      toast.error('Choose a role');
      return;
    }
    if (!editingAdmin && !formPassword) {
      toast.error('Set a password for the new admin');
      return;
    }
    if (formPassword && formPassword.length < MIN_PASSWORD) {
      toast.error(`The password needs at least ${MIN_PASSWORD} characters`);
      return;
    }
    setSaving(true);
    const payload = {
      name: formName.trim(),
      email: formEmail.trim(),
      roleId: formRole,
      ...(formPassword ? { password: formPassword } : {}),
    };
    const { error } = editingAdmin
      ? await subAdminsApi.update(editingAdmin.id, payload)
      : await subAdminsApi.create(payload);
    setSaving(false);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(!editingAdmin ? 'Sub-admin created' : formPassword ? 'Saved. The new password is active.' : 'Sub-admin updated');
    setIsAdding(false);
    fetchAdmins();
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-end">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl break-words font-semibold text-slate-900 tracking-tight font-montserrat uppercase">Sub-Admin & RBAC</h1>
          <p className="text-slate-500 font-medium mt-1 font-raleway">Manage platform team members and their granular access permissions.</p>
        </div>
        <button 
          type="button"
          onClick={openCreateDrawer}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-blue-100 hover:scale-105 transition-all w-full sm:w-auto"
        >
          <UserPlus size={16} />
          Create Admin
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
         {[
           { label: 'Total Admins', value: String(admins.length).padStart(2, '0'), icon: ShieldCheck, color: 'text-blue-500', bg: 'bg-blue-50' },
           { label: 'Roles Defined', value: String(admins.length).padStart(2, '0'), icon: Key, color: 'text-green-500', bg: 'bg-green-50' },
           { label: 'Active Sessions', value: String(admins.filter((a) => a.status === 'Active').length).padStart(2, '0'), icon: Activity, color: 'text-indigo-500', bg: 'bg-indigo-50' },
           { label: 'Security Alerts', value: '00', icon: Lock, color: 'text-slate-400', bg: 'bg-slate-50' },
         ].map((stat, i) => (
           <div key={i} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className={`w-11 h-11 ${stat.bg} ${stat.color} rounded-xl flex items-center justify-center shadow-inner`}>
                 <stat.icon size={22} />
              </div>
              <div>
                 <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">{stat.label}</p>
                 <p className="text-xl font-black text-slate-900 font-roboto leading-none">{stat.value}</p>
              </div>
           </div>
         ))}
      </div>

      {/* Admin List Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-50">
            <div className="max-w-md">
               <SearchInput
                 type="text"
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
                 placeholder="Search sub-admins by name or email..."
               />
            </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <th className="px-6 py-4">Admin Member</th>
                <th className="px-6 py-4">Assigned Role</th>
                <th className="px-6 py-4">Last Active</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400 text-sm font-bold">Loading sub-admins...</td>
                </tr>
              ) : filteredAdmins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400 text-sm font-bold">No sub-admins found</td>
                </tr>
              ) : filteredAdmins.map((admin) => (
                <tr key={admin.id} className="group hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-4">
                       <div className="w-10 h-10 bg-slate-100 text-slate-400 rounded-xl flex items-center justify-center font-black border border-slate-100">
                          {admin.name.charAt(0)}
                       </div>
                       <div>
                          <p className="font-black text-slate-900 font-montserrat uppercase tracking-tight leading-tight">{admin.name}</p>
                          <p className="text-[10px] text-slate-400 font-bold mt-1">{admin.email}</p>
                       </div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-lg text-[9px] font-black uppercase tracking-widest border border-blue-100">
                      {admin.role}
                    </span>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-bold">
                      <Clock size={12} className="text-slate-300" />
                      {admin.lastLogin}
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${admin.status === 'Active' ? 'bg-green-50 text-green-600 border-green-100' : 'bg-slate-50 text-slate-400 border-slate-100'}`}>
                      {admin.status}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <div className="flex justify-end gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => openEditDrawer(admin)}
                        title="Edit Sub-Admin"
                        className="p-2 bg-slate-50 text-slate-400 rounded-lg hover:bg-blue-50 hover:text-blue-500 transition-all"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(admin)}
                        title={admin.status === 'Active' ? 'Deactivate Admin' : 'Activate Admin'}
                        className="p-2 bg-slate-50 text-slate-400 rounded-lg hover:bg-slate-900 hover:text-white transition-all"
                      >
                        <Shield size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Admin Slide-over */}
      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 z-[100] flex items-center justify-end p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="w-full max-w-md bg-white h-full rounded-[32px] shadow-2xl p-5 sm:p-8 flex flex-col"
            >
              <div className="flex flex-wrap justify-between items-center gap-3 mb-6 sm:mb-8">
                <h2 className="text-lg sm:text-xl font-black text-slate-900 font-montserrat uppercase">
                  {editingAdmin ? 'Edit Admin Member' : 'New Admin Member'}
                </h2>
                <button type="button" onClick={() => setIsAdding(false)} className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-900 transition-all">
                  <XCircle size={20} />
                </button>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto no-scrollbar pb-10">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Full Name</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Enter name"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl py-4 px-6 text-sm font-black focus:ring-4 focus:ring-blue-50 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Email Address</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    autoComplete="off"
                    data-testid="sub-admin-email"
                    placeholder="admin@mithilakart.com"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl py-4 px-6 text-sm font-black focus:ring-4 focus:ring-blue-50 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">{editingAdmin ? 'Reset Password' : 'Temporary Password'}</label>
                  <input
                    type="password"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    autoComplete="new-password"
                    data-testid="sub-admin-password"
                    placeholder={editingAdmin ? 'New password' : 'Set initial password'}
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl py-4 px-6 text-sm font-black focus:ring-4 focus:ring-blue-50 outline-none"
                  />
                  <p className="text-[11px] font-bold text-slate-400">
                    {editingAdmin ? 'Leave empty to keep the current password. A new one signs this person out.' : `At least ${MIN_PASSWORD} characters.`}
                  </p>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Assign Role</label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value)}
                    data-testid="sub-admin-role"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl py-4 px-6 text-sm font-bold outline-none appearance-none"
                  >
                    <option value="" disabled>Choose a role</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                  {roles.length === 0 && <p className="text-[11px] font-bold text-amber-600">No roles yet. Create one in Role Management first.</p>}
                </div>
                
                <div className="p-6 bg-blue-50 rounded-2xl space-y-4">
                   <h4 className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Role Permissions</h4>
                   <div className="space-y-3">
                      {['Catalog Access', 'Order Management', 'Finance & Payouts', 'User Moderation', 'System Settings'].map((perm, i) => (
                        <div key={i} className="flex items-center gap-3">
                           <div className="w-4 h-4 rounded bg-blue-600 flex items-center justify-center">
                              <CheckCircle2 size={10} className="text-white" />
                           </div>
                           <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest">{perm}</span>
                        </div>
                      ))}
                   </div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-50 flex gap-3">
                <button type="button" onClick={() => setIsAdding(false)} className="flex-1 py-4 bg-slate-50 text-slate-400 rounded-xl text-[10px] font-black uppercase tracking-widest">Discard</button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveAdmin}
                  className="flex-1 py-4 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-blue-100 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingAdmin ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SubAdmins;
