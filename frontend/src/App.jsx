import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  LogOut,
  BarChart3,
  CheckCircle2,
  UserPlus,
  KeyRound,
  Download,
  Calendar,
  FileText,
  X,
  BookOpen,
  GraduationCap,
  Landmark,
  ClipboardCheck,
} from 'lucide-react';

const LOCAL_API = import.meta.env.DEV && !import.meta.env.VITE_NETLIFY_DEV ? 'http://localhost:8000' : '';
const API_BASE = (import.meta.env.VITE_API_BASE || LOCAL_API).replace(/\/$/, '');
const USE_NETLIFY_API = !API_BASE;

const FIELDS = ['All', 'Education', 'Agriculture', 'Healthcare', 'Women & Welfare', 'Housing'];
const STATES = ['All', 'All India', 'Tamil Nadu', 'Karnataka', 'Kerala', 'Maharashtra'];
const INITIAL_LOGIN = { identifier: '', password: '' };
const INITIAL_PROFILE = {
  full_name: '',
  father_or_spouse_name: '',
  age: 22,
  email: '',
  mobile: '',
  password: '',
  state: 'Tamil Nadu',
  district: 'Chennai',
  community_category: 'BC/OBC',
  annual_income: 180000,
  education_qualification: 'B.E. / B.Tech',
};

async function postJson(path, payload, fallback, headers = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  }).catch(() => {
    throw new Error('The portal could not connect. Please try again.');
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const detail = data?.detail;
    const message = Array.isArray(detail) ? detail[0]?.msg : detail;
    if (response.status === 429) throw new Error('Too many attempts. Wait a minute and try again.');
    throw new Error(typeof message === 'string' ? message : fallback);
  }
  return data;
}

export default function App() {
  const [authMode, setAuthMode] = useState('login');
  const [currentUser, setCurrentUser] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [sessionLoading, setSessionLoading] = useState(USE_NETLIFY_API);
  const [authPending, setAuthPending] = useState(false);

  // 4 Unified Dashboard Modules: schemes | applications | exams | prep
  const [activeModule, setActiveModule] = useState('schemes');

  // Filters inside Welfare Schemes / Exams
  const [statusFilter, setStatusFilter] = useState('active'); // active | closed
  const [fieldFilter, setFieldFilter] = useState('All');
  const [stateFilter, setStateFilter] = useState('All');

  const [items, setItems] = useState([]);
  const [completedApps, setCompletedApps] = useState([]);
  const [examPrep, setExamPrep] = useState({ syllabus: [], mock_questions: [] });
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [completedTopics, setCompletedTopics] = useState({});
  const [analytics, setAnalytics] = useState(null);

  // In-site Application Form Modal
  const [applyTarget, setApplyTarget] = useState(null);
  const [appForm, setAppForm] = useState({
    full_name: '',
    email: '',
    mobile: '',
    state: 'Tamil Nadu',
    district: 'Chennai',
    annual_income: '',
    aadhaar_last4: '',
    bank_account: '',
    ifsc_code: '',
    declaration: false,
  });

  const [loginForm, setLoginForm] = useState(INITIAL_LOGIN);
  const [regForm, setRegForm] = useState(INITIAL_PROFILE);
  const applicationHeaders = USE_NETLIFY_API ? {} : { 'x-user-id': String(currentUser?.id) };

  const fetchItems = async (type, signal) => {
    try {
      const qs = new URLSearchParams({
        item_type: type,
        status: statusFilter,
        field: type === 'scheme' ? fieldFilter : 'All',
        state: stateFilter,
      });
      const res = await fetch(`${API_BASE}/api/schemes?${qs.toString()}`, { signal });
      if (!res.ok) throw new Error();
      setItems(await res.json());
    } catch {
      if (!signal?.aborted) setStatusMsg('Could not load the catalog. Please try again.');
    }
  };

  const fetchCompleted = async (signal) => {
    if (!currentUser || currentUser.role === 'admin') return;
    try {
      const res = await fetch(`${API_BASE}/api/applications/me`, {
        headers: applicationHeaders,
        signal,
      });
      if (res.ok) setCompletedApps(await res.json());
    } catch {
      // ignore
    }
  };

  const fetchExamPrep = async (signal) => {
    try {
      const res = await fetch(`${API_BASE}/api/exam-prep`, { signal });
      if (res.ok) setExamPrep(await res.json());
    } catch {
      // ignore
    }
  };

  const fetchAnalytics = async (signal) => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/analytics`, { signal });
      if (res.ok) setAnalytics(await res.json());
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!USE_NETLIFY_API) return;
    const controller = new AbortController();
    fetch('/api/auth/session', { signal: controller.signal })
      .then(async (response) => {
        if (response.ok) {
          const { user } = await response.json();
          if (!controller.signal.aborted) setCurrentUser(user);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setSessionLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const controller = new AbortController();
    const { signal } = controller;
    if (currentUser.role === 'admin') {
      fetchAnalytics(signal);
    } else {
      fetchCompleted(signal);
      if (activeModule === 'schemes') fetchItems('scheme', signal);
      else if (activeModule === 'exams') fetchItems('exam', signal);
      else if (activeModule === 'prep') fetchExamPrep(signal);
    }
    return () => controller.abort();
  }, [currentUser, activeModule, statusFilter, fieldFilter, stateFilter]);

  const changeAuthMode = (mode) => {
    setAuthMode(mode);
    setStatusMsg('');
  };

  const handleAuth = async (event) => {
    event.preventDefault();
    if (authPending) return;
    const registering = authMode === 'register';
    setAuthPending(true);
    setStatusMsg('');
    try {
      const profile = {
        ...regForm,
        age: regForm.age === '' ? INITIAL_PROFILE.age : Number(regForm.age),
        annual_income: regForm.annual_income === '' ? INITIAL_PROFILE.annual_income : Number(regForm.annual_income),
      };
      const data = await postJson(
        registering ? '/api/auth/register' : '/api/auth/login',
        registering ? profile : loginForm,
        registering ? 'Could not create your account. Please try again.' : 'Could not sign in. Please try again.',
      );
      setCurrentUser(data.user);
      setStatusMsg(registering
        ? `Account created. Your OTR ID is ${data.user.otr_id}.`
        : `Welcome, ${data.user.full_name} (${data.user.otr_id})`);
      setLoginForm(INITIAL_LOGIN);
      setRegForm(INITIAL_PROFILE);
    } catch (error) {
      setStatusMsg(error.message);
    } finally {
      setAuthPending(false);
    }
  };

  const handleLogout = async () => {
    if (authPending) return;
    setAuthPending(true);
    try {
      if (USE_NETLIFY_API) await postJson('/api/auth/logout', {}, 'Could not sign out. Please try again.');
      setCurrentUser(null);
      changeAuthMode('login');
      setActiveModule('schemes');
      setItems([]);
      setCompletedApps([]);
      setAnalytics(null);
      setApplyTarget(null);
      setQuizAnswers({});
      setQuizSubmitted(false);
      setCompletedTopics({});
    } catch (error) {
      setStatusMsg(error.message);
    } finally {
      setAuthPending(false);
    }
  };

  const handleSyncAll = async () => {
    try {
      if (!USE_NETLIFY_API || currentUser.role === 'admin') {
        const data = await postJson('/api/schemes/sync', {}, 'Could not sync the catalog. Please try again.');
        setStatusMsg(`Synced: ${data.created} added, ${data.updated} updated.`);
      }
      if (currentUser.role === 'admin') await fetchAnalytics();
      else if (activeModule === 'schemes') await fetchItems('scheme');
      else if (activeModule === 'exams') await fetchItems('exam');
      else if (activeModule === 'applications') await fetchCompleted();
      else if (activeModule === 'prep') await fetchExamPrep();
    } catch (error) {
      setStatusMsg(error.message);
    }
  };

  const openApplyModal = (item) => {
    setApplyTarget(item);
    setAppForm({
      full_name: currentUser?.full_name || '',
      email: currentUser?.email || '',
      mobile: currentUser?.mobile || '',
      state: currentUser?.state || 'Tamil Nadu',
      district: currentUser?.district || 'Chennai',
      annual_income: currentUser?.annual_income ?? '',
      aadhaar_last4: currentUser?.aadhaar_last4 || '',
      bank_account: '',
      ifsc_code: '',
      declaration: false,
    });
  };

  const submitInSiteApplication = async (e) => {
    e.preventDefault();
    if (!applyTarget || !appForm.declaration) {
      setStatusMsg('Please confirm the declaration checkbox before submitting.');
      return;
    }
    try {
      const data = await postJson('/api/applications', { scheme_id: applyTarget.id, form_data: appForm },
        'Could not submit the application. Please try again.', applicationHeaders);
      setApplyTarget(null);
      setStatusMsg(`Submitted! Reference No: ${data.reference_no}`);
      await fetchCompleted();
      setActiveModule('applications');
    } catch (error) {
      setStatusMsg(error.message);
    }
  };

  const exportCsv = () => {
    if (!analytics?.applications?.length) return;
    const header = 'Reference,Applicant,OTR_ID,Title,Type,Field,Status,Submitted_At';
    const lines = analytics.applications.map(
      (a) =>
        `"${a.reference_no}","${a.applicant_name}","${a.otr_id}","${a.scheme_title}","${a.item_type}","${a.field_category}","${a.status}","${a.submitted_at}"`
    );
    const csvContent = [header, ...lines].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'schemesetu-applications.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const submittedIds = useMemo(
    () => new Set(completedApps.map((a) => a.scheme_id)),
    [completedApps]
  );

  const quizScore = useMemo(() => {
    if (!quizSubmitted) return 0;
    return examPrep.mock_questions.reduce(
      (acc, q) => acc + (quizAnswers[q.id] === q.answer ? 1 : 0),
      0
    );
  }, [quizSubmitted, quizAnswers, examPrep.mock_questions]);

  if (sessionLoading) {
    return <main className="min-h-screen bg-slate-100 p-8 text-center text-slate-700" role="status">Checking your session…</main>;
  }

  // ---------------- LOGIN / REGISTER VIEW ----------------
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-100">
        <div className="border-b-4 border-amber-500 bg-[#0f294a] text-white">
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
            <ShieldCheck className="h-8 w-8 text-amber-400" />
            <div>
              <h1 className="text-lg font-bold tracking-wide">SchemeSetu AI Portal</h1>
              <p className="text-xs text-slate-200">
                Welfare Schemes · Government Exams · In-Site Applications · Exam Preparation
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-md px-4 py-12">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex gap-2">
              <button
                disabled={authPending}
                onClick={() => changeAuthMode('login')}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold ${
                  authMode === 'login' ? 'bg-[#0f294a] text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <KeyRound className="mr-1 inline h-4 w-4" /> Login
              </button>
              <button
                disabled={authPending}
                onClick={() => changeAuthMode('register')}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold ${
                  authMode === 'register' ? 'bg-[#0f294a] text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <UserPlus className="mr-1 inline h-4 w-4" /> Create Account
              </button>
            </div>

            {statusMsg && (
              <div role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                {statusMsg}
              </div>
            )}

            {authMode === 'login' ? (
              <form onSubmit={handleAuth} className="space-y-3.5 text-sm">
                <input
                  required
                  value={loginForm.identifier}
                  onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                  autoComplete="username"
                  aria-label={USE_NETLIFY_API ? 'Email or OTR ID' : 'Username, OTR ID or Email'}
                  placeholder={USE_NETLIFY_API ? 'Email or OTR ID' : 'Username / OTR ID / Email'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5"
                />
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  aria-label="Password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  placeholder="Password"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5"
                />
                <button disabled={authPending} className="w-full rounded-lg bg-[#0f294a] py-2.5 font-semibold text-white hover:bg-blue-950 disabled:opacity-60">
                  {authPending ? 'Signing in…' : 'Sign In'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAuth} className="grid grid-cols-2 gap-2.5 text-xs">
                <input
                  required
                  autoComplete="name"
                  aria-label="Full name"
                  className="col-span-2 rounded border border-slate-300 px-2.5 py-2"
                  placeholder="Full Name *"
                  value={regForm.full_name}
                  onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                />
                <input
                  required
                  type="email"
                  autoComplete="email"
                  aria-label="Email"
                  className="rounded border border-slate-300 px-2.5 py-2"
                  placeholder="Email *"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                />
                <input
                  required
                  type="tel"
                  autoComplete="tel"
                  aria-label="Mobile"
                  className="rounded border border-slate-300 px-2.5 py-2"
                  placeholder="Mobile *"
                  value={regForm.mobile}
                  onChange={(e) => setRegForm({ ...regForm, mobile: e.target.value })}
                />
                <input
                  required
                  type="password"
                  autoComplete="new-password"
                  minLength={USE_NETLIFY_API ? 8 : undefined}
                  maxLength={USE_NETLIFY_API ? 128 : undefined}
                  aria-label="Create password"
                  className="col-span-2 rounded border border-slate-300 px-2.5 py-2"
                  placeholder="Create Password *"
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                />
                {USE_NETLIFY_API && <p className="col-span-2 text-slate-600">Use at least 8 characters for your password.</p>}
                <input
                  type="number"
                  min="1"
                  max="120"
                  aria-label="Age"
                  className="rounded border border-slate-300 px-2.5 py-2"
                  placeholder="Age"
                  value={regForm.age}
                  onChange={(e) => setRegForm({ ...regForm, age: e.target.value })}
                />
                <input
                  type="number"
                  min="0"
                  max="2147483647"
                  aria-label="Annual income"
                  className="rounded border border-slate-300 px-2.5 py-2"
                  placeholder="Annual Income (₹)"
                  value={regForm.annual_income}
                  onChange={(e) => setRegForm({ ...regForm, annual_income: e.target.value })}
                />
                <select
                  aria-label="State"
                  className="rounded border border-slate-300 px-2 py-2"
                  value={regForm.state}
                  onChange={(e) => setRegForm({ ...regForm, state: e.target.value })}
                >
                  {STATES.filter((s) => s !== 'All' && s !== 'All India').map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <input
                  aria-label="Qualification"
                  className="rounded border border-slate-300 px-2.5 py-2"
                  placeholder="Qualification"
                  value={regForm.education_qualification}
                  onChange={(e) => setRegForm({ ...regForm, education_qualification: e.target.value })}
                />
                <button disabled={authPending} className="col-span-2 rounded-lg bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
                  {authPending ? 'Creating account…' : 'Register & Save Profile'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- ADMIN DASHBOARD ----------------
  if (currentUser.role === 'admin') {
    return (
      <div className="min-h-screen bg-slate-100">
        <header className="border-b-4 border-amber-500 bg-[#0f294a] text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="h-6 w-6 text-amber-400" />
              <div>
                <h1 className="text-base font-bold">SchemeSetu AI — Admin Dashboard</h1>
                <p className="text-xs text-slate-200">Signed in as {currentUser.full_name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleSyncAll}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Sync Schemes &amp; Exams
              </button>
              <button
                disabled={authPending}
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <LogOut className="h-3.5 w-3.5" /> Logout
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
          {statusMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-950">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" /> {statusMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Registered Users</p>
              <p className="mt-1 text-2xl font-bold text-[#0f294a]">{analytics?.total_users ?? 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Total Submissions</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">{analytics?.total_applications ?? 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Welfare Schemes</p>
              <p className="mt-1 text-2xl font-bold text-blue-700">{analytics?.total_schemes ?? 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Government Exams</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">{analytics?.total_exams ?? 0}</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0f294a]">Recent Scheme &amp; Exam Applications</h2>
              <button
                onClick={exportCsv}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Ref No</th>
                  <th className="py-2 pr-3">Applicant</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(analytics?.applications || []).map((a) => (
                  <tr key={a.reference_no}>
                    <td className="py-2 pr-3 font-mono font-semibold">{a.reference_no}</td>
                    <td className="py-2 pr-3">{a.applicant_name}</td>
                    <td className="py-2 pr-3 uppercase">{a.item_type}</td>
                    <td className="py-2 pr-3">{a.scheme_title}</td>
                    <td className="py-2 pr-3">{a.field_category}</td>
                    <td className="py-2">
                      <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                        {a.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </main>
      </div>
    );
  }

  // ---------------- UNIFIED 4-MODULE CITIZEN & STUDENT PORTAL ----------------
  const MODULES = [
    { id: 'schemes', label: '1. Welfare Schemes', icon: Landmark },
    { id: 'applications', label: '2. My Applications', icon: ClipboardCheck },
    { id: 'exams', label: '3. Govt Exams', icon: GraduationCap },
    { id: 'prep', label: '4. Exam Prep', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b-4 border-amber-500 bg-[#0f294a] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <h1 className="text-base font-bold">SchemeSetu AI — Unified Portal</h1>
            <p className="text-xs text-slate-200">
              {currentUser.full_name} · OTR: <span className="font-mono">{currentUser.otr_id}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSyncAll}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh Data
            </button>
            <button
              disabled={authPending}
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
        {statusMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-950">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" /> {statusMsg}
          </div>
        )}

        {/* 4 Dashboard Module Switcher */}
        <div className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveModule(id)}
              className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
                activeModule === id
                  ? 'bg-[#0f294a] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {/* MODULE 1 & 3: WELFARE SCHEMES / GOVERNMENT EXAMS */}
        {(activeModule === 'schemes' || activeModule === 'exams') && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex gap-2">
                {['active', 'closed'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
                      statusFilter === st
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'active' ? 'Active (Open)' : 'Closed (Ended)'}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  {STATES.map((st) => (
                    <option key={st} value={st}>
                      {st === 'All' ? 'All States / Central' : st}
                    </option>
                  ))}
                </select>
                {activeModule === 'schemes' && (
                  <select
                    value={fieldFilter}
                    onChange={(e) => setFieldFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    {FIELDS.map((f) => (
                      <option key={f} value={f}>
                        {f === 'All' ? 'All Categories' : f}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const alreadyApplied = submittedIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#0f294a]">
                          {item.level} · {item.state}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {item.field_category}
                        </span>
                      </div>
                      <h2 className="mt-2 text-base font-bold text-slate-900">{item.title}</h2>
                      <p className="mt-1 text-sm text-slate-600">{item.benefit_summary}</p>
                      <p className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Calendar className="h-3.5 w-3.5" />
                        Last Date: {item.last_date || 'Open'}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      {statusFilter === 'active' ? (
                        <button
                          disabled={alreadyApplied}
                          onClick={() => openApplyModal(item)}
                          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                            alreadyApplied
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-[#0f294a] text-white hover:bg-blue-950'
                          }`}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {alreadyApplied
                            ? 'Submitted'
                            : activeModule === 'exams'
                            ? 'Apply for Exam Here'
                            : 'Fill & Submit Form Here'}
                        </button>
                      ) : (
                        <span className="inline-block w-full rounded-lg bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700">
                          Closed — Deadline Ended
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* MODULE 2: MY APPLICATIONS & TRACKING */}
        {activeModule === 'applications' && (
          completedApps.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              You have not submitted any scheme or exam applications yet.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {completedApps.map((app) => (
                <div key={app.reference_no} className="rounded-xl border border-emerald-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        {app.status}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-600">
                        {app.item_type}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-600">{app.reference_no}</span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-slate-900">{app.scheme_title}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {app.level} · {app.state} · {app.field_category}
                  </p>
                  <p className="mt-2 text-xs text-slate-600">
                    Submitted: {new Date(app.submitted_at).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )
        )}

        {/* MODULE 4: EXAM PREPARATION (SYLLABUS + MOCK TEST) */}
        {activeModule === 'prep' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-[#0f294a]">Syllabus &amp; Study Checklist</h2>
              <div className="mt-4 space-y-4">
                {examPrep.syllabus.map((s) => (
                  <div key={s.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-xs font-semibold text-emerald-700">{s.exam}</p>
                    <p className="text-sm font-bold text-slate-900">{s.subject}</p>
                    <div className="mt-2 space-y-1.5">
                      {s.topics.map((t) => {
                        const key = `${s.id}:${t}`;
                        const done = !!completedTopics[key];
                        return (
                          <label key={t} className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() =>
                                setCompletedTopics((prev) => ({ ...prev, [key]: !prev[key] }))
                              }
                              className="h-4 w-4 rounded border-slate-300"
                            />
                            <span className={done ? 'line-through text-slate-400' : ''}>{t}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0f294a]">Quick Mock Test</h2>
                {quizSubmitted && (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    Score: {quizScore} / {examPrep.mock_questions.length}
                  </span>
                )}
              </div>
              <div className="mt-4 space-y-4">
                {examPrep.mock_questions.map((q, idx) => (
                  <div key={q.id} className="rounded-lg border border-slate-200 p-3.5 text-xs">
                    <p className="font-semibold text-slate-500">{q.exam}</p>
                    <p className="mt-1 font-bold text-slate-900">
                      {idx + 1}. {q.question}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {q.options.map((opt) => {
                        const picked = quizAnswers[q.id] === opt;
                        const isCorrect = opt === q.answer;
                        let style = 'border-slate-200 bg-slate-50 text-slate-700';
                        if (quizSubmitted && isCorrect) style = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold';
                        else if (quizSubmitted && picked && !isCorrect) style = 'border-rose-400 bg-rose-50 text-rose-800';
                        else if (picked) style = 'border-[#0f294a] bg-blue-50 text-[#0f294a] font-semibold';
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => !quizSubmitted && setQuizAnswers({ ...quizAnswers, [q.id]: opt })}
                            className={`rounded-lg border px-2.5 py-2 text-left ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                {!quizSubmitted ? (
                  <button
                    onClick={() => setQuizSubmitted(true)}
                    className="rounded-lg bg-[#0f294a] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
                  >
                    Submit Mock Test
                  </button>
                ) : (
                  <button
                    onClick={() => { setQuizAnswers({}); setQuizSubmitted(false); }}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Retry Test
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* IN-SITE APPLICATION FORM MODAL */}
      {applyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#0f294a]">
                  {applyTarget.item_type.toUpperCase()} · {applyTarget.level} · {applyTarget.state}
                </span>
                <h3 className="mt-1 text-lg font-bold text-slate-900">{applyTarget.title}</h3>
                <p className="text-xs text-slate-500">Submit directly inside SchemeSetu AI</p>
              </div>
              <button onClick={() => setApplyTarget(null)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={submitInSiteApplication} className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <label className="col-span-2 block">
                <span className="font-medium text-slate-700">Applicant Full Name *</span>
                <input
                  required
                  value={appForm.full_name}
                  onChange={(e) => setAppForm({ ...appForm, full_name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Email *</span>
                <input
                  required
                  type="email"
                  value={appForm.email}
                  onChange={(e) => setAppForm({ ...appForm, email: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Mobile *</span>
                <input
                  required
                  value={appForm.mobile}
                  onChange={(e) => setAppForm({ ...appForm, mobile: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">State *</span>
                <input
                  required
                  value={appForm.state}
                  onChange={(e) => setAppForm({ ...appForm, state: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">District *</span>
                <input
                  required
                  value={appForm.district}
                  onChange={(e) => setAppForm({ ...appForm, district: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Annual Income (₹)</span>
                <input
                  type="number"
                  value={appForm.annual_income}
                  onChange={(e) => setAppForm({ ...appForm, annual_income: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Aadhaar Last 4 Digits *</span>
                <input
                  required
                  maxLength={4}
                  value={appForm.aadhaar_last4}
                  onChange={(e) => setAppForm({ ...appForm, aadhaar_last4: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>

              <div className="col-span-2 rounded-lg bg-slate-50 p-3">
                <p className="font-semibold text-slate-700">Required Documents Checklist</p>
                <ul className="mt-1 list-inside list-disc text-slate-600">
                  {(applyTarget.required_documents || []).map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              </div>

              <label className="col-span-2 flex cursor-pointer items-start gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={appForm.declaration}
                  onChange={(e) => setAppForm({ ...appForm, declaration: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300"
                />
                <span>
                  I declare that the information submitted above is true and complete to the best of my knowledge.
                </span>
              </label>

              <div className="col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-700 px-5 py-2 font-semibold text-white hover:bg-emerald-800"
                >
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
