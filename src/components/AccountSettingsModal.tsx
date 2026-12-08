import React, { useState } from 'react';
import { useAuth } from '../context/useAuth';
import { api } from '../lib/api';
import type { Manager } from '../types/creatorops';
import { 
  User, 
  Mail, 
  Lock, 
  Check, 
  X, 
  ShieldCheck, 
  KeyRound,
  Users,
  Edit2,
  Plus,
  Trash2,
  AlertTriangle
} from 'lucide-react';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  managers?: Manager[];
  onRefreshWorkspace?: () => void;
}

export const AccountSettingsModal: React.FC<AccountSettingsModalProps> = ({ 
  isOpen, 
  onClose,
  managers = [],
  onRefreshWorkspace
}) => {
  const { user, agency, updateProfile, changePassword, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<'profile' | 'password' | 'team'>('profile');

  // Profile Form
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [emailPassword, setEmailPassword] = useState('');
  const emailChanged = email.trim().toLowerCase() !== (user?.email || '').toLowerCase();
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Password Form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Agency & Team Form
  const [agencyName, setAgencyName] = useState(agency?.name || '');
  const [editingManager, setEditingManager] = useState<Manager | null>(null);
  const [editManagerName, setEditManagerName] = useState('');
  const [editManagerEmail, setEditManagerEmail] = useState('');
  const [editManagerRole, setEditManagerRole] = useState('manager');

  // Add New Manager Form
  const [isAddingManager, setIsAddingManager] = useState(false);
  const [newMgrName, setNewMgrName] = useState('');
  const [newMgrEmail, setNewMgrEmail] = useState('');
  const [newMgrPassword, setNewMgrPassword] = useState('');
  const [newMgrRole, setNewMgrRole] = useState('manager');

  const [teamSuccess, setTeamSuccess] = useState<string | null>(null);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [teamLoading, setTeamLoading] = useState(false);

  if (!isOpen) return null;

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(false);
    setProfileLoading(true);

    try {
      await updateProfile({ name, email, ...(emailChanged ? { currentPassword: emailPassword } : {}) });
      setEmailPassword('');
      setProfileSuccess(true);
      if (onRefreshWorkspace) onRefreshWorkspace();
      setTimeout(() => setProfileSuccess(false), 3000);
    } catch (err: any) {
      setProfileError(err.message || 'Failed to update profile');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(false);

    if (newPassword.length < 8) {
      setPasswordError('Use at least 8 characters for the new password.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match');
      return;
    }

    setPasswordLoading(true);

    try {
      await changePassword({ currentPassword, newPassword });
      setPasswordSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(false), 3000);
    } catch (err: any) {
      setPasswordError(err.message || 'Failed to change password');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleUpdateAgencyName = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamError(null);
    setTeamSuccess(null);
    setTeamLoading(true);

    try {
      await api.updateAgency({ name: agencyName });
      setTeamSuccess('Agency name updated successfully');
      if (onRefreshWorkspace) onRefreshWorkspace();
      setTimeout(() => setTeamSuccess(null), 3000);
    } catch (err: any) {
      setTeamError(err.message || 'Failed to update agency name');
    } finally {
      setTeamLoading(false);
    }
  };

  const handleSaveEditManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingManager) return;
    setTeamError(null);
    setTeamSuccess(null);
    setTeamLoading(true);

    try {
      await api.updateManager(editingManager.id, {
        name: editManagerName,
        email: editManagerEmail,
        role: editManagerRole
      });
      setEditingManager(null);
      setTeamSuccess('Manager updated successfully');
      if (onRefreshWorkspace) onRefreshWorkspace();
      setTimeout(() => setTeamSuccess(null), 3000);
    } catch (err: any) {
      setTeamError(err.message || 'Failed to update manager');
    } finally {
      setTeamLoading(false);
    }
  };

  const handleAddNewManager = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamError(null);
    setTeamSuccess(null);
    setTeamLoading(true);

    try {
      await api.addManager({
        name: newMgrName,
        email: newMgrEmail,
        password: newMgrPassword,
        role: newMgrRole
      });
      setIsAddingManager(false);
      setNewMgrName('');
      setNewMgrEmail('');
      setNewMgrPassword('');
      setTeamSuccess('New manager seat created!');
      if (onRefreshWorkspace) onRefreshWorkspace();
      setTimeout(() => setTeamSuccess(null), 3000);
    } catch (err: any) {
      setTeamError(err.message || 'Failed to create manager seat');
    } finally {
      setTeamLoading(false);
    }
  };

  const handleDeleteManager = async (managerId: string, managerName: string) => {
    if (!confirm(`Remove ${managerName} from the team? They will no longer be able to sign in.`)) return;
    setTeamError(null);
    setTeamSuccess(null);

    try {
      await api.deleteManager(managerId);
      setTeamSuccess(`Manager ${managerName} removed.`);
      if (onRefreshWorkspace) onRefreshWorkspace();
      setTimeout(() => setTeamSuccess(null), 3000);
    } catch (err: any) {
      setTeamError(err.message || 'Failed to delete manager');
    }
  };

  const handleDeleteAgencyWorkspace = async () => {
    const password = window.prompt(
      `Delete the ${agency?.name || ''} workspace for everyone?\n\nThis permanently removes every creator, deal, deliverable, report and team member account. It cannot be undone.\n\nEnter your password to confirm:`
    );
    if (!password) return;
    try {
      await api.deleteWorkspace(password);
      logout();
    } catch (err: any) {
      alert(err?.message || 'The workspace was not deleted.');
    }
  };

  return (
    <div className="fixed inset-0 modal-overlay z-50 flex items-center justify-center p-4">
      <div className="bg-surface rounded-2xl border border-border shadow-modal max-w-xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="px-6 pb-4 pt-5 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div>
              <h3 className="display text-[22px] leading-tight text-ink">Account and workspace</h3>
              <p className="mt-0.5 text-[13px] text-ink-muted">{agency?.name || 'Your agency'}</p>
            </div>
          </div>
          <button onClick={onClose} className="icon-btn" data-close aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-border bg-slate-50 px-4 pt-2 gap-1 text-xs">
          <button
            onClick={() => setActiveTab('profile')}
            className={`px-3 py-2 font-bold rounded-t-lg transition-colors flex items-center gap-1.5 border-b-2 ${
              activeTab === 'profile'
                ? 'bg-white text-accent border-accent shadow-subtle'
                : 'text-ink-muted border-transparent hover:text-ink'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Profile</span>
          </button>

          <button
            onClick={() => setActiveTab('password')}
            className={`px-3 py-2 font-bold rounded-t-lg transition-colors flex items-center gap-1.5 border-b-2 ${
              activeTab === 'password'
                ? 'bg-white text-accent border-accent shadow-subtle'
                : 'text-ink-muted border-transparent hover:text-ink'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Password</span>
          </button>

          <button
            onClick={() => setActiveTab('team')}
            className={`px-3 py-2 font-bold rounded-t-lg transition-colors flex items-center gap-1.5 border-b-2 ${
              activeTab === 'team'
                ? 'bg-white text-accent border-accent shadow-subtle'
                : 'text-ink-muted border-transparent hover:text-ink'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Team</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1">
          
          {/* TAB 1: PROFILE */}
          {activeTab === 'profile' && (
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              {profileSuccess && (
                <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Profile saved.</span>
                </div>
              )}

              {profileError && (
                <div className="p-3 bg-red-50 text-red-800 border border-red-200 rounded-lg text-xs font-bold">
                  {profileError}
                </div>
              )}

              <div>
                <label htmlFor="acct-name" className="mb-1.5 block text-[13px] font-medium text-ink">Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-ink-light absolute left-3 top-1/2 -translate-y-1/2" />
                  <input id="acct-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="field pl-9 font-bold"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="acct-email" className="mb-1.5 block text-[13px] font-medium text-ink">Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-ink-light absolute left-3 top-1/2 -translate-y-1/2" />
                  <input id="acct-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="field pl-9 font-bold"
                  />
                </div>
              </div>

              {emailChanged && (
                <div>
                  <label htmlFor="acct-current-password" className="mb-1.5 block text-[13px] font-medium text-ink">Current password</label>
                  <input id="acct-current-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    className="field"
                  />
                  <p className="mt-1.5 text-[12.5px] text-ink-muted">Needed to change the email you sign in with.</p>
                </div>
              )}

              <div className="p-3 bg-slate-50 border border-border rounded-xl flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-ink">Role</p>
                  <p className="text-[11.5px] text-slate-500 capitalize">{user?.role || 'owner'}</p>
                </div>
                <span className="px-2.5 py-1 bg-accent/10 text-accent font-semibold text-[11.5px] rounded-full">
                  {user?.role || 'Owner'}
                </span>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={profileLoading}
                  className="btn-primary h-9"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Save profile</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: CHANGE PASSWORD */}
          {activeTab === 'password' && (
            <form onSubmit={handleChangePassword} className="space-y-4">
              {passwordSuccess && (
                <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Password changed.</span>
                </div>
              )}

              {passwordError && (
                <div className="p-3 bg-red-50 text-red-800 border border-red-200 rounded-lg text-xs font-bold">
                  {passwordError}
                </div>
              )}

              <div>
                <label htmlFor="acct-current-password-2" className="mb-1.5 block text-[13px] font-medium text-ink">Current password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-ink-light absolute left-3 top-1/2 -translate-y-1/2" />
                  <input id="acct-current-password-2"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="field pl-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acct-new-password" className="mb-1.5 block text-[13px] font-medium text-ink">New password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-ink-light absolute left-3 top-1/2 -translate-y-1/2" />
                    <input id="acct-new-password"
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="field pl-9"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="acct-confirm-new-password" className="mb-1.5 block text-[13px] font-medium text-ink">Confirm new password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-ink-light absolute left-3 top-1/2 -translate-y-1/2" />
                    <input id="acct-confirm-new-password"
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Type it again"
                      className="field pl-9"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="btn-primary h-9"
                >
                  Update Password
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: MANAGERS & AGENCY */}
          {activeTab === 'team' && (
            <div className="space-y-6">
              {teamSuccess && (
                <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>{teamSuccess}</span>
                </div>
              )}

              {teamError && (
                <div className="p-3 bg-red-50 text-red-800 border border-red-200 rounded-lg text-xs font-bold">
                  {teamError}
                </div>
              )}

              {/* AGENCY NAME EDIT FORM */}
              <form onSubmit={handleUpdateAgencyName} className="p-4 bg-slate-50 rounded-xl border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="acct-agency-name" className="mb-1.5 block text-[13px] font-medium text-ink">Agency name</label>
                  <button
                    type="submit"
                    disabled={teamLoading}
                    className="px-3 py-1 bg-accent text-white text-xs font-bold rounded-lg shadow-subtle"
                  >
                    Update Name
                  </button>
                </div>
                <input id="acct-agency-name"
                  type="text"
                  required
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  className="w-full px-3 py-2 bg-white text-ink text-xs font-bold rounded-lg border border-border focus:outline-none focus:border-accent"
                />
              </form>

              {/* MANAGERS SECTION */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-semibold text-ink">Team Managers ({managers.length})</h4>
                    <p className="text-[12.5px] text-ink-muted">Who can sign in to this workspace.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingManager(!isAddingManager);
                      setEditingManager(null);
                    }}
                    className="py-1 px-2.5 bg-slate-900 text-white text-xs font-bold rounded-lg flex items-center gap-1 hover:bg-slate-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add person</span>
                  </button>
                </div>

                {/* ADD MANAGER FORM */}
                {isAddingManager && (
                  <form onSubmit={handleAddNewManager} className="p-4 bg-indigo-50/70 border border-indigo-100 rounded-xl space-y-3">
                    <h5 className="text-[14px] font-medium text-ink">Add a team member</h5>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <input
                        type="text"
                        required
                        placeholder="Name"
                        value={newMgrName}
                        onChange={(e) => setNewMgrName(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-border rounded-lg"
                      />
                      <input
                        type="email"
                        required
                        placeholder="Email"
                        value={newMgrEmail}
                        onChange={(e) => setNewMgrEmail(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-border rounded-lg"
                      />
                      <input
                        type="password"
                        required
                        placeholder="Password (8+ characters)"
                        minLength={8}
                        value={newMgrPassword}
                        onChange={(e) => setNewMgrPassword(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-border rounded-lg"
                      />
                      <select
                        value={newMgrRole}
                        onChange={(e) => setNewMgrRole(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-border rounded-lg font-bold"
                      >
                        <option value="manager">Operations manager</option>
                        <option value="owner">Owner</option>
                        <option value="viewer">Viewer (read only)</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsAddingManager(false)}
                        className="px-3 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={teamLoading}
                        className="px-3.5 py-1 bg-accent text-white text-xs font-bold rounded shadow-subtle"
                      >
                        Create Manager Seat
                      </button>
                    </div>
                  </form>
                )}

                {/* EDIT MANAGER FORM */}
                {editingManager && (
                  <form onSubmit={handleSaveEditManager} className="p-4 bg-amber-50/80 border border-amber-200 rounded-xl space-y-3">
                    <h5 className="text-xs font-bold text-amber-950">Editing Manager: {editingManager.name}</h5>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <input
                        type="text"
                        required
                        value={editManagerName}
                        onChange={(e) => setEditManagerName(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-border rounded-lg"
                      />
                      <input
                        type="email"
                        required
                        value={editManagerEmail}
                        onChange={(e) => setEditManagerEmail(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-border rounded-lg"
                      />
                      <select
                        value={editManagerRole}
                        onChange={(e) => setEditManagerRole(e.target.value)}
                        className="col-span-2 px-2.5 py-1.5 bg-white border border-border rounded-lg font-bold"
                      >
                        <option value="manager">Operations manager</option>
                        <option value="owner">Owner</option>
                        <option value="viewer">Viewer (read only)</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingManager(null)}
                        className="px-3 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={teamLoading}
                        className="px-3.5 py-1 bg-accent text-white text-xs font-bold rounded"
                      >
                        Save Changes
                      </button>
                    </div>
                  </form>
                )}

                {/* LIST OF MANAGERS */}
                <div className="divide-y divide-border border border-border rounded-xl bg-white overflow-hidden text-xs">
                  {managers.map(m => (
                    <div key={m.id} className="p-3 flex items-center justify-between hover:bg-slate-50">
                      <div className="flex items-center gap-2.5">
                        <img loading="lazy" decoding="async" src={m.avatarUrl} alt={m.name} className="w-8 h-8 rounded-full border border-border object-cover" />
                        <div>
                          <p className="font-bold text-ink">{m.name}</p>
                          <p className="text-[11.5px] text-slate-500">{m.email} • <span className="font-bold text-accent">{m.role}</span></p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setEditingManager(m);
                            setEditManagerName(m.name);
                            setEditManagerEmail(m.email);
                            setEditManagerRole(m.role.includes('Owner') ? 'owner' : 'manager');
                            setIsAddingManager(false);
                          }}
                          className="p-1.5 text-slate-500 hover:text-accent hover:bg-slate-100 rounded-md"
                          title="Edit manager details"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {user?.id !== m.id && (
                          <button
                            onClick={() => handleDeleteManager(m.id, m.name)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                            title="Delete manager seat"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Only owners can delete the workspace (the server enforces this too). */}
                {user?.role === 'owner' && (
                <div className="pt-4 border-t border-red-200 mt-6 space-y-2">
                  <h4 className="text-xs font-bold text-red-700 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-red-600" />
                    <span>Delete workspace</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Permanently delete this entire agency workspace, including all roster creators, rate cards, sponsorship deals, deliverables, and team manager seats.
                  </p>
                  <button
                    type="button"
                    onClick={handleDeleteAgencyWorkspace}
                    className="py-2 px-4 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold rounded-lg transition-colors flex items-center gap-2 shadow-subtle"
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                    <span>Delete this workspace</span>
                  </button>
                </div>
                )}
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
};
