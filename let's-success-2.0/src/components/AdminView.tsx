import React from 'react';
import { 
  BarChart, 
  Users, 
  CreditCard, 
  CheckSquare, 
  PlusCircle, 
  Bell, 
  Trash, 
  Check, 
  X, 
  Bookmark, 
  Database,
  Globe,
  Plus,
  Tv,
  Eye,
  Settings,
  AlertCircle
} from 'lucide-react';
import { User, Package, Course, PaymentSubmission, WithdrawalRequest, Notification } from '../types.js';

interface AdminViewProps {
  token: string;
  packages: Package[];
  courses: Course[];
  refreshCourses: () => void;
}

export default function AdminView({
  token,
  packages,
  courses,
  refreshCourses
}: AdminViewProps) {
  const [activeSubTab, setActiveSubTab] = React.useState<'dashboard' | 'users' | 'payments' | 'withdrawals' | 'courses' | 'notices'>('dashboard');
  
  // Dynamic admin datasets
  const [loading, setLoading] = React.useState(true);
  const [stats, setStats] = React.useState<any>({
    activeMembers: 0,
    totalEarnings: 0,
    paidWithdrawals: 0,
    pendingPayments: 0,
    pendingWithdrawals: 0,
    totalCourses: 0,
    registeredUsersCount: 0
  });
  const [allUsers, setAllUsers] = React.useState<User[]>([]);
  const [allPayments, setAllPayments] = React.useState<PaymentSubmission[]>([]);
  const [allWithdrawals, setAllWithdrawals] = React.useState<WithdrawalRequest[]>([]);
  const [allNotices, setAllNotices] = React.useState<any[]>([]);

  // Action status feedbacks
  const [actionMsg, setActionMsg] = React.useState({ type: '', text: '' });

  // Creation form states: COURSE UPLOAD
  const [coursePkgId, setCoursePkgId] = React.useState('startup');
  const [courseTitle, setCourseTitle] = React.useState('');
  const [courseDesc, setCourseDesc] = React.useState('');
  const [courseVideoUrl, setCourseVideoUrl] = React.useState('');
  const [courseDuration, setCourseDuration] = React.useState('');
  const [courseLessons, setCourseLessons] = React.useState(10);
  const [courseThumb, setCourseThumb] = React.useState('');

  // Creation form states: ANNOUNCEMENT NOTICE
  const [noticeTitle, setNoticeTitle] = React.useState('');
  const [noticeContent, setNoticeContent] = React.useState('');

  // Rejection input states
  const [selectedRejectPaymentId, setSelectedRejectPaymentId] = React.useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = React.useState('');

  // Lightbox screenshot viewer state
  const [activeScreenshotLightbox, setActiveScreenshotLightbox] = React.useState<string | null>(null);

  // FETCH ALL ADMIN CONSOLE TELEMETRY
  const fetchAdminData = async () => {
    try {
      setLoading(true);
      
      // 1. Fetch Stats Analytics
      const statsRes = await fetch('/api/admin/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const statsData = await statsRes.json();
      if (statsRes.ok) setStats(statsData);

      // 2. Fetch Users List
      const usersRes = await fetch('/api/admin/users', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const usersData = await usersRes.json();
      if (usersRes.ok) setAllUsers(usersData.users || []);

      // 3. Fetch Payments (Manual Verifications)
      const payRes = await fetch('/api/admin/payments', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const payData = await payRes.json();
      if (payRes.ok) setAllPayments(payData.payments || []);

      // 4. Fetch Withdrawals Requests
      const withdrawRes = await fetch('/api/admin/withdrawals', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const withdrawData = await withdrawRes.json();
      if (withdrawRes.ok) setAllWithdrawals(withdrawData.withdrawals || []);

      // 5. Fetch Banners/Notices
      const noticesRes = await fetch('/api/notifications', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const noticesData = await noticesRes.json();
      if (noticesRes.ok) setAllNotices(noticesData.notices || []);

    } catch (err) {
      console.error("Error drawing admin telemetry", err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchAdminData();
  }, [activeSubTab]);

  // VERIFY/APPROVE MANUAL PAYMENT SCREENSHOT
  const handleVerifyPayment = async (payId: string, status: 'approved' | 'rejected', reason?: string) => {
    setActionMsg({ type: '', text: '' });
    try {
      const response = await fetch(`/api/admin/payments/${payId}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status, reason })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      setActionMsg({ 
        type: 'success', 
        text: `Success! Manual payment manual update set to: ${status.toUpperCase()}. Ecosystem commissions distributed!` 
      });
      setSelectedRejectPaymentId(null);
      setRejectionReason('');
      fetchAdminData();
    } catch (err: any) {
      setActionMsg({ type: 'error', text: err.message });
    }
  };

  // VERIFY/APPROVE WITHDRAWAL CASH BACK UTILITY
  const handleVerifyWithdrawal = async (withdrawId: string, status: 'approved' | 'rejected') => {
    setActionMsg({ type: '', text: '' });
    try {
      const response = await fetch(`/api/admin/withdrawals/${withdrawId}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      setActionMsg({ 
        type: 'success', 
        text: `Success! Withdrawal request updated to ${status.toUpperCase()}!` 
      });
      fetchAdminData();
    } catch (err: any) {
      setActionMsg({ type: 'error', text: err.message });
    }
  };

  // UPLOAD SKILLS COURSE DYNAMICALLY
  const handleCourseUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg({ type: '', text: '' });

    if (!courseTitle || !courseVideoUrl) {
      setActionMsg({ type: 'error', text: 'Course package assignment, title & YouTube embedding link are required.' });
      return;
    }

    try {
      const response = await fetch('/api/admin/courses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          packageId: coursePkgId,
          title: courseTitle,
          description: courseDesc,
          videoUrl: courseVideoUrl,
          duration: courseDuration || '3h 30m',
          lessonsCount: courseLessons,
          thumbnailUrl: courseThumb
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      setActionMsg({ type: 'success', text: `Success! Course "${courseTitle}" uploaded & unlocked for ${coursePkgId} users!` });
      setCourseTitle('');
      setCourseDesc('');
      setCourseVideoUrl('');
      setCourseDuration('');
      setCourseThumb('');
      fetchCoursesAndData();
    } catch (err: any) {
      setActionMsg({ type: 'error', text: err.message });
    }
  };

  const fetchCoursesAndData = () => {
    refreshCourses();
    fetchAdminData();
  };

  // REMOVE COURSE REFERENCE
  const handleDeleteCourse = async (courseId: string) => {
    if (!confirm("Are you sure you want to remove this video course from curriculum?")) return;
    setActionMsg({ type: '', text: '' });

    try {
      const response = await fetch(`/api/admin/courses/${courseId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error);
      }

      setActionMsg({ type: 'success', text: 'Course successfully deleted from database!' });
      fetchCoursesAndData();
    } catch (err: any) {
      setActionMsg({ type: 'error', text: err.message });
    }
  };

  // UPDATE BANNER ANNOUNCEMENTS
  const handleNoticeUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg({ type: '', text: '' });

    if (!noticeTitle || !noticeContent) {
      setActionMsg({ type: 'error', text: 'Both notice title and description content are required.' });
      return;
    }

    try {
      const response = await fetch('/api/admin/notices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: noticeTitle,
          content: noticeContent
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      setActionMsg({ type: 'success', text: 'Success! Dynamic announcement announcement broadcasts to all active profiles.' });
      setNoticeTitle('');
      setNoticeContent('');
      fetchAdminData();
    } catch (err: any) {
      setActionMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeleteNotice = async (noticeId: string) => {
    setActionMsg({ type: '', text: '' });
    try {
      const response = await fetch(`/api/admin/notices/${noticeId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error);
      }

      setActionMsg({ type: 'success', text: 'Broadcast notice announcement removed.' });
      fetchAdminData();
    } catch (err: any) {
      setActionMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-8 pb-12">
      
      {/* 1. MAIN SYSTEM LEDGER ACTION LOGS BAR */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-900 pb-4 gap-4">
        <div>
          <h2 className="font-display font-black text-2xl tracking-wider text-slate-100 uppercase">
            Platform <span className="text-yellow-500">Admin Control</span> Panel
          </h2>
          <p className="text-xs text-slate-500 font-mono">
            Role Authorized: marpit792@gmail.com • Manual approvals & commission engines verified
          </p>
        </div>

        {/* ADMIN TAB LISTS */}
        <div className="flex flex-wrap gap-1.5 scrollbar-none">
          {[
            { id: 'dashboard', label: 'Stats Analytics', icon: BarChart },
            { id: 'payments', label: 'Payment Approvals', icon: CreditCard },
            { id: 'withdrawals', label: 'User Withdrawals', icon: CheckSquare },
            { id: 'users', label: 'User Catalog', icon: Users },
            { id: 'courses', label: 'Course Manager', icon: Tv },
            { id: 'notices', label: 'Broadcaster', icon: Bell }
          ].map((tab) => {
            const IconComp = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveSubTab(tab.id as any);
                  setActionMsg({ type: '', text: '' });
                }}
                className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeSubTab === tab.id
                    ? 'bg-yellow-500 text-slate-950 font-black shadow-[0_0_15px_rgba(234,179,8,0.2)]'
                    : 'text-slate-400 hover:text-white bg-slate-900 border border-slate-800'
                }`}
              >
                <IconComp className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ACTION FEEDBACK ALERT */}
      {actionMsg.text && (
        <div className={`p-4 rounded-xl text-xs font-semibold flex items-center space-x-2.5 animate-fade-in ${
          actionMsg.type === 'success' 
            ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' 
            : 'bg-rose-500/10 border border-rose-500/20 text-rose-400'
        }`}>
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <span>{actionMsg.text}</span>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-yellow-500"></div>
          <p className="text-xs text-slate-500 font-mono mt-2">Querying database schema records...</p>
        </div>
      ) : (
        <>
          {/* ==========================================
              SUB-TAB: STATISTICS ANALYTICS
          ========================================== */}
          {activeSubTab === 'dashboard' && (
            <div className="space-y-8 animate-fade-in">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                
                <div className="glass-panel p-5 rounded-3xl border-cyan-500/10">
                  <div className="flex justify-between items-center text-xs font-mono text-slate-500 uppercase">
                    <span>Ecosystem Revenue (Gross)</span>
                    <Database className="h-4 w-4 text-cyan-400" />
                  </div>
                  <h3 className="text-3xl font-black text-cyan-400 mt-2">₹{stats.totalEarnings.toFixed(2)}</h3>
                  <p className="text-[10px] text-slate-500 font-mono mt-1">Sum of approved manual package purchases</p>
                </div>

                <div className="glass-panel p-5 rounded-3xl border-yellow-500/10">
                  <div className="flex justify-between items-center text-xs font-mono text-slate-500 uppercase">
                    <span>Withdrawn Paid (Net)</span>
                    <Check className="h-4 w-4 text-emerald-500" />
                  </div>
                  <h3 className="text-3xl font-black text-emerald-400 mt-2">₹{stats.paidWithdrawals.toFixed(2)}</h3>
                  <p className="text-[10px] text-slate-500 font-mono mt-1">Settled payouts requested by affiliates</p>
                </div>

                <div className="glass-panel p-5 rounded-3xl">
                  <div className="flex justify-between items-center text-xs font-mono text-slate-500 uppercase">
                    <span>Active Team Members</span>
                    <Users className="h-4 w-4 text-slate-400" />
                  </div>
                  <h3 className="text-3xl font-black mt-2">{stats.activeMembers} Affiliates</h3>
                  <p className="text-[10px] text-slate-500 font-mono mt-1">Verified owners of packages</p>
                </div>

                <div className="glass-panel p-5 rounded-3xl">
                  <div className="flex justify-between items-center text-xs font-mono text-slate-500 uppercase">
                    <span>Pending Actions</span>
                    <AlertCircle className="h-4 w-4 text-yellow-500" />
                  </div>
                  <h3 className="text-3xl font-black text-yellow-500 mt-2">
                    {stats.pendingPayments + stats.pendingWithdrawals} Pending
                  </h3>
                  <p className="text-[10px] text-slate-400 font-mono mt-1">
                    {stats.pendingPayments} payments • {stats.pendingWithdrawals} cashouts
                  </p>
                </div>

              </div>

              {/* STATS CHART SIMULATED BAR VISUAL */}
              <div className="glass-panel p-6 rounded-3xl space-y-4">
                <h4 className="font-display font-medium text-sm text-slate-400 uppercase tracking-widest font-mono">
                  Financial Proportional Standing (Gross vs Paid)
                </h4>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-slate-400 font-mono">
                    <span>Accumulated Platform Deposit Assets</span>
                    <span className="font-bold text-cyan-400">₹{stats.totalEarnings.toFixed(2)}</span>
                  </div>
                  <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-400 rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <div className="flex justify-between text-xs text-slate-400 font-mono">
                    <span>Approved Disbursed Affiliate Commissions (Paid Net)</span>
                    <span className="font-bold text-emerald-400">₹{stats.paidWithdrawals.toFixed(2)}</span>
                  </div>
                  <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-emerald-500 rounded-full" 
                      style={{ 
                        width: stats.totalEarnings > 0 
                          ? `${(stats.paidWithdrawals / stats.totalEarnings) * 100}%` 
                          : '0%' 
                      }}
                    ></div>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* ==========================================
              SUB-TAB: MANUAL PAYMENTS APPROVALS
          ========================================== */}
          {activeSubTab === 'payments' && (
            <div className="space-y-6 animate-fade-in">
              <h3 className="font-display font-bold text-lg text-slate-100">Pending Verification Tickets</h3>

              <div className="overflow-x-auto">
                {allPayments.length === 0 ? (
                  <p className="text-center py-10 text-xs text-slate-500 font-mono">
                    No manual payments verifications recorded.
                  </p>
                ) : (
                  <table className="w-full text-xs text-slate-400 text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-900 text-slate-500 font-mono">
                        <th className="py-2.5">User Details</th>
                        <th className="py-2.5">Target Pack</th>
                        <th className="py-2.5">Price</th>
                        <th className="py-2.5">UTR Reference</th>
                        <th className="py-2.5">Screenshot</th>
                        <th className="py-2.5">Status</th>
                        <th className="py-2.5 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allPayments.map((p) => {
                        const isSelectedForReject = selectedRejectPaymentId === p.id;
                        return (
                          <React.Fragment key={p.id}>
                            <tr className="border-b border-slate-900/40 font-mono hover:bg-slate-900/30">
                              <td className="py-3">
                                <div className="font-bold text-slate-200">{p.userName}</div>
                                <div className="text-[10px] text-slate-500">{p.userEmail}</div>
                              </td>
                              <td className="py-3 text-slate-300 font-semibold">{p.packageName}</td>
                              <td className="py-3 font-bold text-slate-100">₹{p.price}</td>
                              <td className="py-3 text-yellow-500 font-bold">{p.utr}</td>
                              <td className="py-3">
                                <button
                                  onClick={() => setActiveScreenshotLightbox(p.screenshotUrl)}
                                  className="flex items-center space-x-1 px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-cyan-400 hover:bg-cyan-500 hover:text-slate-950 transition cursor-pointer"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>View Receipt</span>
                                </button>
                              </td>
                              <td className="py-3">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  p.status === 'approved' 
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15'
                                    : p.status === 'rejected'
                                    ? 'bg-rose-500/10 text-rose-400 border border-rose-500/15'
                                    : 'bg-amber-500/10 text-amber-500 border border-amber-500/15'
                                }`}>
                                  {p.status.toUpperCase()}
                                </span>
                              </td>
                              <td className="py-3">
                                {p.status === 'pending' ? (
                                  <div className="flex items-center justify-center space-x-1.5">
                                    <button
                                      onClick={() => handleVerifyPayment(p.id, 'approved')}
                                      className="p-1 px-2 bg-emerald-500 text-slate-950 hover:bg-emerald-400 rounded font-bold transition flex items-center space-x-1"
                                      title="Approve purchase"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>Approve</span>
                                    </button>
                                    <button
                                      onClick={() => {
                                        setSelectedRejectPaymentId(p.id);
                                        setRejectionReason('');
                                      }}
                                      className="p-1 px-2 bg-rose-500 text-white hover:bg-rose-400 rounded font-bold transition flex items-center space-x-1"
                                      title="Reject purchase"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                      <span>Reject</span>
                                    </button>
                                  </div>
                                ) : (
                                  <div className="text-center text-[10px] text-slate-500">
                                    Resolved on-server
                                  </div>
                                )}
                              </td>
                            </tr>

                            {/* CONDITIONAL COMPACT REJECTION FORM ROW */}
                            {isSelectedForReject && (
                              <tr className="bg-rose-500/5">
                                <td colSpan={7} className="p-4 font-mono">
                                  <div className="flex flex-col sm:flex-row items-center gap-4">
                                    <input
                                      type="text"
                                      value={rejectionReason}
                                      onChange={(e) => setRejectionReason(e.target.value)}
                                      placeholder="Provide rejection reason (e.g. UTR mismatch/illegible screenshot)"
                                      className="w-full bg-slate-950 border border-slate-800 focus:outline-none rounded-xl px-4 py-2 text-xs text-slate-100 placeholder:text-slate-600"
                                    />
                                    <div className="flex gap-2 shrink-0">
                                      <button
                                        onClick={() => handleVerifyPayment(p.id, 'rejected', rejectionReason)}
                                        className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold"
                                      >
                                        Confirm Reject
                                      </button>
                                      <button
                                        onClick={() => setSelectedRejectPaymentId(null)}
                                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-400 rounded-xl text-xs"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* ==========================================
              SUB-TAB: WITHDRAWALS LEDGER
          ========================================== */}
          {activeSubTab === 'withdrawals' && (
            <div className="space-y-6 animate-fade-in">
              <h3 className="font-display font-bold text-lg text-slate-100 font-mono">Affiliates Outward Cashouts Payout</h3>

              <div className="overflow-x-auto">
                {allWithdrawals.length === 0 ? (
                  <p className="text-center py-10 text-xs text-slate-500 font-mono">No outwards withdrawal request records.</p>
                ) : (
                  <table className="w-full text-xs text-slate-400 text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-900 text-slate-500 font-mono">
                        <th className="py-2.5">User</th>
                        <th className="py-2.5">Cashout Amount</th>
                        <th className="py-2.5">Transfer Method</th>
                        <th className="py-2.5">Credentials detail proof</th>
                        <th className="py-2.5">Date</th>
                        <th className="py-2.5">Status</th>
                        <th className="py-2.5 text-center">Payout updates</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allWithdrawals.map((w) => (
                        <tr key={w.id} className="border-b border-slate-900/40 font-mono hover:bg-slate-900/30">
                          <td className="py-3">
                            <div className="font-bold text-slate-200">{w.userName}</div>
                            <div className="text-[10px] text-slate-500">{w.userEmail}</div>
                          </td>
                          <td className="py-3 text-rose-400 font-extrabold">₹{w.amount}</td>
                          <td className="py-3 uppercase font-semibold">{w.method}</td>
                          <td className="py-3 font-sans max-w-xs text-slate-350">
                            {w.method === 'upi' ? (
                              <div className="font-mono text-yellow-500">UPI ID: {w.details.upiId}</div>
                            ) : (
                              <div className="text-[11px] font-mono leading-relaxed bg-slate-900/40 p-1.5 rounded border border-slate-900 max-w-sm">
                                <strong>Bank:</strong> {w.details.bankName} • <strong>Holder:</strong> {w.details.bankHolder} <br />
                                <strong>A/c:</strong> {w.details.bankAccount} • <strong>IFSC:</strong> {w.details.bankIfsc}
                              </div>
                            )}
                          </td>
                          <td className="py-3">{new Date(w.createdAt).toLocaleDateString()}</td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              w.status === 'approved' 
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15'
                                : w.status === 'rejected'
                                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/15'
                                : 'bg-amber-500/10 text-amber-500 border border-amber-500/15'
                            }`}>
                              {w.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3 text-center">
                            {w.status === 'pending' ? (
                              <div className="flex justify-center space-x-1">
                                <button
                                  onClick={() => handleVerifyWithdrawal(w.id, 'approved')}
                                  className="p-1 px-2.5 bg-emerald-500 text-slate-950 font-bold rounded hover:bg-emerald-400 transition"
                                >
                                  Mark as Paid
                                </button>
                                <button
                                  onClick={() => handleVerifyWithdrawal(w.id, 'rejected')}
                                  className="p-1 px-2 bg-rose-500 text-white font-bold rounded hover:bg-rose-400 transition"
                                >
                                  Reject & Refund
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500">Completed ticket</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* ==========================================
              SUB-TAB: USERS LIST
          ========================================== */}
          {activeSubTab === 'users' && (
            <div className="space-y-6 animate-fade-in">
              <h3 className="font-display font-cyan font-bold text-lg text-slate-100 font-mono">Affiliate User Directory</h3>

              <div className="overflow-x-auto font-mono">
                <table className="w-full text-xs text-slate-400 text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-900 text-slate-500">
                      <th className="py-2.5">User Profile</th>
                      <th className="py-2.5">Referral ID Code</th>
                      <th className="py-2.5">Sponsor Code</th>
                      <th className="py-2.5">Available Wallet</th>
                      <th className="py-2.5">Active Package</th>
                      <th className="py-2.5">Join Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allUsers.map((u) => (
                      <tr key={u.id} className="border-b border-slate-900/40 hover:bg-slate-900/30">
                        <td className="py-3">
                          <div className="font-bold text-slate-200">
                            {u.name} {u.role === 'admin' && <span className="text-yellow-500 text-[9px] border border-yellow-500/20 px-1.5 py-0.5 rounded ml-1 font-mono">ADMIN</span>}
                          </div>
                          <div className="text-[10px] text-slate-500">{u.email}</div>
                        </td>
                        <td className="py-3 text-cyan-400 font-bold">{u.referralCode}</td>
                        <td className="py-3 text-slate-450">{u.referredBy || '—'}</td>
                        <td className="py-3 font-semibold text-slate-200">₹{u.balance.toFixed(2)}</td>
                        <td className="py-3">
                          {u.activePackageId ? (
                            <span className="text-[10px] font-bold text-cyan-400 uppercase">
                              {packages.find(p=>p.id===u.activePackageId)?.name}
                            </span>
                          ) : (
                            <span className="text-[9px] text-slate-600">UNREGISTERED</span>
                          )}
                        </td>
                        <td className="py-3">{new Date(u.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==========================================
              SUB-TAB: COURSE MANAGER (DYNAMIC COURSE UPLOAD)
          ========================================== */}
          {activeSubTab === 'courses' && (
            <div className="space-y-8 animate-fade-in">
              
              {/* UPLOAD FORM */}
              <div className="glass-panel p-6 sm:p-8 rounded-3xl relative">
                <h4 className="font-display font-bold text-yellow-500 text-base mb-6 flex items-center space-x-2">
                  <PlusCircle className="h-5 w-5" />
                  <span>Upload Dynamic Video Course</span>
                </h4>

                <form onSubmit={handleCourseUpload} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono text-slate-400 mb-1 uppercase">Target Course Package Access</label>
                      <select
                        value={coursePkgId}
                        onChange={(e) => setCoursePkgId(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-200"
                      >
                        {packages.map((pkg) => (
                          <option key={pkg.id} value={pkg.id}>{pkg.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-slate-400 mb-1 uppercase">Course Video Title</label>
                      <input
                        type="text"
                        required
                        value={courseTitle}
                        onChange={(e) => setCourseTitle(e.target.value)}
                        placeholder="e.g. Lead Generation Formula"
                        className="w-full bg-slate-900 border border-slate-800 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-mono text-slate-400 mb-1 uppercase">YouTube Embed/Video URL</label>
                      <input
                        type="text"
                        required
                        value={courseVideoUrl}
                        onChange={(e) => setCourseVideoUrl(e.target.value)}
                        placeholder="e.g. YouTube iframe url"
                        className="w-full bg-slate-900 border border-slate-800 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100 font-mono text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-slate-400 mb-1 uppercase">Lessons Count</label>
                      <input
                        type="number"
                        value={courseLessons}
                        onChange={(e) => setCourseLessons(parseInt(e.target.value) || 10)}
                        className="w-full bg-slate-900 border border-slate-800 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-slate-400 mb-1 uppercase">Course Duration</label>
                      <input
                        type="text"
                        value={courseDuration}
                        onChange={(e) => setCourseDuration(e.target.value)}
                        placeholder="e.g. 5h 30m"
                        className="w-full bg-slate-900 border border-slate-800 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100 font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-slate-400 mb-1 uppercase">Thumbnail Display image URL (Option)</label>
                    <input
                      type="text"
                      value={courseThumb}
                      onChange={(e) => setCourseThumb(e.target.value)}
                      placeholder="https://images.unsplash.com/photo-..."
                      className="w-full bg-slate-900 border border-slate-800 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100 font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-slate-400 mb-1 uppercase">Course Description</label>
                    <textarea
                      rows={3}
                      value={courseDesc}
                      onChange={(e) => setCourseDesc(e.target.value)}
                      placeholder="Describe high-income skills detailed worksheets content..."
                      className="w-full bg-slate-900 border border-slate-800 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100"
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-400 hover:to-amber-500 text-slate-950 font-black text-xs uppercase"
                  >
                    Save Course to Dynamic Catalog
                  </button>

                </form>
              </div>

              {/* COURSE LIST REMOVE CONTROL */}
              <div className="glass-panel p-5 rounded-3xl space-y-4">
                <h4 className="font-display font-semibold text-slate-200 text-sm border-b border-slate-900 pb-2">
                  System Course Curriculum Ledger
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {courses.map((course) => (
                    <div key={course.id} className="bg-slate-900/40 p-3.5 border border-slate-800 rounded-2xl flex items-center justify-between text-xs font-mono">
                      <div>
                        <div className="font-bold text-slate-250 truncate max-w-xs">{course.title}</div>
                        <div className="text-[10px] text-slate-500 uppercase mt-0.5">Package: {course.packageId}</div>
                      </div>
                      <button
                        onClick={() => handleDeleteCourse(course.id)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white transition cursor-pointer"
                        title="Delete Course"
                      >
                        <Trash className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* ==========================================
              SUB-TAB: NOTICE BROADCASTER
          ========================================== */}
          {activeSubTab === 'notices' && (
            <div className="space-y-8 animate-fade-in">
              
              <div className="glass-panel p-6 sm:p-8 rounded-3xl relative">
                <h4 className="font-display font-bold text-cyan-400 text-base mb-6">Create Broadcaster Alert Announcement</h4>
                
                <form onSubmit={handleNoticeUpload} className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono text-slate-400 mb-1 uppercase">Notice Headline</label>
                    <input
                      type="text"
                      required
                      value={noticeTitle}
                      onChange={(e) => setNoticeTitle(e.target.value)}
                      placeholder="e.g. 🔥 Intraday Zoom webinar date scheduled"
                      className="w-full bg-slate-900 border border-slate-800 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-slate-400 mb-1 uppercase">notice Body Content</label>
                    <textarea
                      required
                      rows={3}
                      value={noticeContent}
                      onChange={(e) => setNoticeContent(e.target.value)}
                      placeholder="Write alert content visible on all affiliate dashboards..."
                      className="w-full bg-slate-900 border border-slate-800 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-300"
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-cyan-600 hover:from-cyan-300 hover:to-cyan-400 text-slate-950 font-bold text-xs"
                  >
                    Broadcast Dynamic notice Alert
                  </button>
                </form>
              </div>

              {/* ACTIVE NOTICES CATALOG */}
              <div className="glass-panel p-5 rounded-3xl space-y-4 border-l-4 border-yellow-500">
                <h4 className="font-display font-bold text-slate-200 text-sm border-b border-slate-900 pb-2">Active Broadcasters</h4>

                <div className="space-y-3">
                  {allNotices.length === 0 ? (
                    <p className="text-center py-6 text-xs text-slate-500 font-mono">No announcements listed.</p>
                  ) : (
                    allNotices.map((n) => (
                      <div key={n.id} className="bg-slate-900/80 p-4 border border-slate-800 rounded-2xl flex items-start justify-between font-mono text-xs">
                        <div className="space-y-1 pr-6">
                          <span className="font-bold text-yellow-500 uppercase tracking-widest text-[9px]">{n.title}</span>
                          <p className="text-slate-300 font-sans leading-relaxed">{n.content}</p>
                        </div>
                        <button
                          onClick={() => handleDeleteNotice(n.id)}
                          className="text-rose-400 p-1 bg-rose-500/10 rounded hover:bg-rose-500 hover:text-white transition shrink-0"
                          title="Deletenotice"
                        >
                          <Trash className="h-4.5 w-4.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>
          )}

        </>
      )}

      {/* SCREENSHOT RECEIPT LIGHTBOX MODAL */}
      {activeScreenshotLightbox && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-sm">
          <div className="relative max-w-2xl w-full bg-slate-900 border border-slate-800 p-5 rounded-3xl space-y-4">
            <button
              onClick={() => setActiveScreenshotLightbox(null)}
              className="absolute -top-3 -right-3 p-2 rounded-full bg-slate-950 border border-slate-800 hover:text-rose-400 transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <h4 className="font-mono text-xs text-slate-400 text-center uppercase tracking-wider">
              Verification Screenshot - Payment Receipt
            </h4>
            <div className="w-full flex justify-center bg-slate-950 p-2.5 rounded-2xl">
              <img 
                src={activeScreenshotLightbox} 
                alt="Payment receipt proof" 
                className="max-h-[65vh] object-contain rounded" 
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
