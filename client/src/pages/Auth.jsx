import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import api, { errMsg } from '../services/api.js';
import { setAuth } from '../redux/store.js';

function Shell({ title, subtitle, children }) {
  return (
    <main className="mx-auto grid max-w-5xl px-4 py-12 md:grid-cols-2">
      <div className="hidden overflow-hidden rounded-l-3xl md:block"><img src="https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80" alt="Food" className="h-full w-full object-cover" /></div>
      <div className="card rounded-3xl p-8 md:rounded-l-none">
        <h1 className="text-3xl font-extrabold">{title}</h1><p className="mt-1 text-gray-500">{subtitle}</p>
        {children}
      </div>
    </main>
  );
}
function GoogleButton() {
  const dispatch = useDispatch(); const navigate = useNavigate();
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  useEffect(() => {
    if (!clientId) return;
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client'; script.async = true;
    script.onload = () => {
      window.google?.accounts.id.initialize({ client_id: clientId, callback: async (res) => {
        try { const { data } = await api.post('/auth/google', { credential: res.credential }); dispatch(setAuth(data)); toast.success(`Welcome ${data.user.name}`); navigate('/'); }
        catch (e) { toast.error(errMsg(e)); }
      }});
      window.google?.accounts.id.renderButton(document.getElementById('google-btn'), { theme: 'outline', size: 'large', width: 320 });
    };
    document.body.appendChild(script);
    return () => script.remove();
  }, [clientId]);
  if (!clientId) return null;
  return <div className="mt-4"><div className="mb-3 flex items-center gap-3 text-sm text-gray-400"><span className="h-px flex-1 bg-gray-200" />or<span className="h-px flex-1 bg-gray-200" /></div><div id="google-btn" className="flex justify-center" /></div>;
}

function OtpVerify({ email, devOtp, onDone }) {
  const [otp, setOtp] = useState(devOtp || ''); const [busy, setBusy] = useState(false);
  const dispatch = useDispatch(); const navigate = useNavigate();
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const { data } = await api.post('/auth/verify-email', { email, otp });
      dispatch(setAuth(data)); toast.success('Email verified! Welcome.');
      navigate(data.user.role === 'admin' ? '/admin' : data.user.role === 'delivery' ? '/delivery' : '/');
      onDone?.();
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const resend = async () => {
    try { const { data } = await api.post('/auth/resend-otp', { email }); toast.success(data.message); if (data.devOtp) setOtp(data.devOtp); }
    catch (err) { toast.error(errMsg(err)); }
  };
  return (
    <form onSubmit={submit} className="mt-6 space-y-3">
      <p className="text-sm text-gray-500">We sent a 6-digit OTP to <b>{email}</b>. Enter it to verify your email.</p>
      {devOtp && <p className="rounded-xl bg-orange-50 p-3 text-sm">Demo mode (no SMTP): your OTP is <b>{devOtp}</b></p>}
      <input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} className="input text-center text-lg tracking-[0.4em]" />
      <button disabled={busy} className="btn w-full py-3">{busy ? 'Verifying...' : 'Verify Email'}</button>
      <button type="button" onClick={resend} className="w-full text-sm font-semibold text-orange-600">Resend OTP</button>
    </form>
  );
}

export function Login() {
  const [form, setForm] = useState({ email: '', password: '' }); const [busy, setBusy] = useState(false); const [needsOtp, setNeedsOtp] = useState(false);
  const dispatch = useDispatch(); const navigate = useNavigate();
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const { data } = await api.post('/auth/login', form);
      dispatch(setAuth(data)); toast.success(`Welcome back, ${data.user.name.split(' ')[0]}!`);
      navigate(data.user.role === 'admin' ? '/admin' : data.user.role === 'delivery' ? '/delivery' : '/');
    } catch (err) { if (errMsg(err).includes('Email not verified')) { setNeedsOtp(true); api.post('/auth/resend-otp', { email: form.email }).catch(() => {}); } toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  if (needsOtp) return (<Shell title="Verify your email" subtitle="One last step before login"><OtpVerify email={form.email} /></Shell>);
  return (
    <Shell title="Welcome back" subtitle="Login to order your favourites">
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
        <input required type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input" />
        <div className="text-right"><Link to="/forgot-password" className="text-sm font-semibold text-orange-600">Forgot password?</Link></div>
        <button disabled={busy} className="btn w-full py-3">{busy ? 'Logging in...' : 'Login'}</button>
      </form>
      <GoogleButton />
      <p className="mt-5 text-center text-sm">New here? <Link className="font-bold text-orange-600" to="/register">Create account</Link></p>
    </Shell>
  );
}
export function Register() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', consent: false, adultConfirmed: false }); const [busy, setBusy] = useState(false);
  const [otpStep, setOtpStep] = useState(null);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const { data } = await api.post('/auth/register', form);
      toast.success(data.message || 'OTP sent');
      setOtpStep({ email: data.email || form.email, devOtp: data.devOtp });
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  if (otpStep) return (<Shell title="Verify your email" subtitle="Enter the OTP we sent you"><OtpVerify email={otpStep.email} devOtp={otpStep.devOtp} /></Shell>);
  return (
    <Shell title="Create account" subtitle="Join FoodDelivery in a minute">
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input required placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
        <input placeholder="Phone (optional)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" />
        <input required type="password" minLength={8} pattern="(?=.*[A-Z])(?=.*\d).{8,}" title="At least 8 characters, 1 uppercase letter and 1 number" placeholder="Password (8+ chars, 1 uppercase, 1 number)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input" />
        <label className="flex items-start gap-2 text-sm"><input required type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} className="mt-1 h-4 w-4 accent-orange-500" /><span>I agree to the <Link to="/privacy" target="_blank" className="font-bold text-orange-600">Privacy Notice</Link> and consent to my data being used for my account, orders, payments and support.</span></label>
        <label className="flex items-start gap-2 text-sm"><input required type="checkbox" checked={form.adultConfirmed} onChange={(e) => setForm({ ...form, adultConfirmed: e.target.checked })} className="mt-1 h-4 w-4 accent-orange-500" /><span>I confirm I am 18 years or above.</span></label>
        <button disabled={busy || !form.consent || !form.adultConfirmed} className="btn w-full py-3">{busy ? 'Creating...' : 'Register'}</button>
      </form>
      <GoogleButton />
      <p className="mt-5 text-center text-sm">Already have an account? <Link className="font-bold text-orange-600" to="/login">Login</Link></p>
    </Shell>
  );
}
export function ForgotPassword() {
  const [email, setEmail] = useState(''); const [devToken, setDevToken] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try { const { data } = await api.post('/auth/forgot-password', { email }); toast.success(data.message); if (data.devResetToken) setDevToken(data.devResetToken); }
    catch (err) { toast.error(errMsg(err)); }
  };
  return (
    <Shell title="Forgot password" subtitle="We will email you a reset link">
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input required type="email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
        <button className="btn w-full py-3">Send Reset Link</button>
      </form>
      {devToken && <p className="mt-4 rounded-xl bg-orange-50 p-3 text-sm">Demo mode (no SMTP): <Link className="font-bold text-orange-600" to={`/reset-password/${devToken}`}>open reset page</Link></p>}
      <p className="mt-5 text-center text-sm"><Link className="font-bold text-orange-600" to="/login">Back to login</Link></p>
    </Shell>
  );
}
export function ResetPassword() {
  const { token } = useParams(); const [password, setPassword] = useState(''); const navigate = useNavigate();
  const submit = async (e) => {
    e.preventDefault();
    try { await api.post(`/auth/reset-password/${token}`, { password }); toast.success('Password reset! Login now.'); navigate('/login'); }
    catch (err) { toast.error(errMsg(err)); }
  };
  return (
    <Shell title="Reset password" subtitle="Choose a new password">
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input required type="password" minLength={8} pattern="(?=.*[A-Z])(?=.*\d).{8,}" title="At least 8 characters, 1 uppercase letter and 1 number" placeholder="New password (8+ chars, 1 uppercase, 1 number)" value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
        <button className="btn w-full py-3">Reset Password</button>
      </form>
    </Shell>
  );
}
