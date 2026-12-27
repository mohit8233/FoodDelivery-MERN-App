import { useEffect, useState } from 'react';
import api from '../services/api.js';

export default function Privacy() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/privacy-notice').then(({ data }) => setData(data)).catch(() => {}); }, []);
  const n = data?.notice;
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">Privacy Notice</h1>
      <p className="mt-2 text-gray-500">
        {data ? `${data.dataFiduciary} · Policy version ${data.policyVersion}` : 'Loading...'}
      </p>
      {n && (
        <div className="mt-6 space-y-6">
          <section className="card p-6">
            <h2 className="mb-2 text-xl font-extrabold">What data we collect</h2>
            <ul className="list-disc space-y-1 pl-5">{n.dataCollected.map((x) => <li key={x}>{x}</li>)}</ul>
            <p className="mt-3 text-sm text-gray-500">We collect only what is needed to run your account and deliver your orders. Card details never touch our server.</p>
          </section>
          <section className="card p-6">
            <h2 className="mb-2 text-xl font-extrabold">Why we use it</h2>
            <ul className="list-disc space-y-1 pl-5">{n.purposes.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
          <section className="card p-6">
            <h2 className="mb-2 text-xl font-extrabold">Who we share it with</h2>
            <ul className="space-y-1">{n.sharedWith.map((x) => <li key={x.name}><b>{x.name}</b> — {x.why}</li>)}</ul>
          </section>
          <section className="card p-6">
            <h2 className="mb-2 text-xl font-extrabold">How long we keep it</h2>
            <p>{n.retention}</p>
          </section>
          <section className="card p-6">
            <h2 className="mb-2 text-xl font-extrabold">Your rights</h2>
            <ul className="list-disc space-y-1 pl-5">{n.yourRights.map((x) => <li key={x}>{x}</li>)}</ul>
            <p className="mt-3 text-sm">Use the <b>My Profile → Your Data & Privacy</b> section to download your data, withdraw consent, or delete your account. You can correct your name, phone and addresses on the Profile page.</p>
          </section>
          <section className="card p-6">
            <h2 className="mb-2 text-xl font-extrabold">Children</h2>
            <p>{n.children}</p>
          </section>
          <section className="card p-6">
            <h2 className="mb-2 text-xl font-extrabold">Grievance contact</h2>
            <p>For any privacy question or complaint, email <a className="font-bold text-orange-600" href={`mailto:${data.grievanceEmail}`}>{data.grievanceEmail}</a>. We will respond as required under the DPDP Act, 2023.</p>
          </section>
        </div>
      )}
    </main>
  );
}
