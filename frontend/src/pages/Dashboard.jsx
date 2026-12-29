import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowUpRight, Bell, CarFront, Check, ChevronRight, CircleCheck, Files, Plus, Upload } from 'lucide-react';
import { toast } from 'react-toastify';

const dayLabel = date => !date || !Number.isFinite(Date.parse(date)) ? 'Date not set' : new Date(date).toLocaleDateString('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

function DocumentHealth({ docs }) {
  const groups = [
    ['valid', 'Valid', '#52c99a'],
    ['expiring_soon', 'Due within 30 days', '#ffac54'],
    ['expired', 'Expired', '#fb7185'],
    ['unknown', 'No date', '#969ca8'],
  ];
  const counts = Object.fromEntries(groups.map(([key]) => [key, 0]));
  for (const doc of docs) counts[Object.hasOwn(counts, doc.status) ? doc.status : 'unknown']++;
  let angle = 0;
  const stops = groups.map(([key, , color]) => {
    const start = angle;
    angle += 360 * counts[key] / (docs.length || 1);
    return `${color} ${start}deg ${angle}deg`;
  });

  return (
    <section className="glass-card p-6">
      <h2 className="text-xl font-semibold">Document status</h2>
      <div className="flex items-center justify-center py-7">
        <div aria-hidden="true" className="w-36 h-36 p-3 rounded-full"
          style={{ background: docs.length ? 'conic-gradient(' + stops.join(',') + ')' : '#303238' }}>
          <div className="w-full h-full rounded-full bg-surface-container-low grid place-content-center text-center">
            <b className="text-3xl">{docs.length}</b><span className="text-secondary text-xs">Documents</span>
          </div>
        </div>
      </div>
      {groups.map(([key, label, color]) => (
        <div key={key} className="flex items-center gap-3 text-sm text-secondary py-2">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          {label}<strong className="ml-auto text-white">{counts[key]}</strong>
        </div>
      ))}
    </section>
  );
}

function Setup({ cars, docs }) {
  const steps = [
    ['Add a vehicle', cars.length > 0, '/my-cars'],
    ['Save registration papers', docs.some(d => d.docType === 'RC'), '/documents'],
    ['Add an insurance policy', docs.some(d => d.docType === 'Insurance'), '/documents'],
    ['Save a PUC certificate', docs.some(d => d.docType === 'PUC'), '/documents'],
    ['Add a driving license', docs.some(d => d.docType === 'License'), '/documents'],
  ];
  const done = steps.filter(([, complete]) => complete).length;
  return (
    <section className="glass-card p-6">
      <h2 className="text-xl font-semibold">Garage setup</h2>
      <p className="text-secondary text-sm mt-3">{done} of {steps.length} steps complete</p>
      <progress value={done} max={steps.length} aria-label="Garage setup" className="w-full h-2 accent-primary-container mt-3 mb-4" />
      {steps.map(([label, complete, to]) => (
        <Link className="flex gap-3 items-center border-t border-white/10 py-4 text-sm hover:text-primary" to={to} key={label}>
          {complete ? <CircleCheck size={18} className="text-emerald-400 shrink-0" aria-label="Done" />
            : <Plus className="text-primary shrink-0" size={18} />}
          {label}<ChevronRight size={15} className="ml-auto shrink-0 text-secondary" />
        </Link>
      ))}
    </section>
  );
}

export default function Dashboard() {
  const garage = useOutletContext();
  const [data, setData] = useState(null);
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    garage.loadDashboard(controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    });
    return () => controller.abort();
  }, [garage, retry]);

  async function resolve(id) {
    setSaving(id);
    try {
      await garage.resolveReminder(id);
      setData(prev => ({ ...prev, reminders: prev.reminders.filter(r => r._id !== id) }));
      toast.success('Reminder resolved.');
    } catch {
      toast.error('Could not resolve this reminder. Please try again.');
    } finally { setSaving(null); }
  }

  if (!data) return <p className="p-12 text-center" role="status">Loading your garage…</p>;

  const { cars, docs, reminders } = data;
  const names = new Map(cars?.map(car => [car._id, car.brand + ' ' + car.model + ' · ' + car.registrationNumber]));
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const cards = [
    { label: 'Vehicles', value: cars?.length, icon: CarFront, to: '/my-cars' },
    { label: 'Documents', value: docs?.length, icon: Files, to: '/documents' },
    { label: 'Reminders', value: reminders?.length, icon: Bell, to: '#reminders' },
  ];
  const missing = cards.filter(card => card.value == null).map(card => card.label.toLowerCase());
  return (
    <div className="wrap py-10">
      <div className="flex gap-5 flex-wrap justify-between items-center mb-8">
        <h1 className="text-4xl font-bold">Dashboard</h1>
        <div className="flex flex-wrap gap-3">
          <Link to="/my-cars" state={{ add: true }} className="action small secondary-action"><Plus size={17} />Add vehicle</Link>
          <Link to="/documents" className="action small accent"><Upload size={16} />{garage.isGuest ? 'Add document' : 'Upload'}</Link>
        </div>
      </div>
      {missing.length > 0 && (
        <div role="alert" className="glass-card mb-5 p-4 flex flex-wrap gap-3 items-center justify-between">
          <p>Could not load {new Intl.ListFormat('en').format(missing)}.</p>
          <button className="action small secondary-action" disabled={saving !== null}
            onClick={() => { setData(null); setRetry(i => i + 1); }}>Try again</button>
        </div>
      )}
      <div className="grid grid-cols-3 gap-2 sm:gap-5 mb-5">
        {cards.map(card => (
          <Link key={card.to} to={card.to} className="glass-card p-3 sm:p-6 group hover:border-primary/60">
            <div className="flex gap-2 items-center">
              <card.icon size={22} className="text-primary" />
              <ArrowUpRight size={18} className="ml-auto text-gray-400 group-hover:text-white" />
            </div>
            <div className="text-3xl sm:text-4xl font-semibold mt-4 mb-1">{card.value ?? '—'}</div>
            <div className="text-[11px] sm:text-sm text-secondary">{card.label}</div>
          </Link>
        ))}
      </div>
      <div className="grid md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.5fr] gap-5">
        {cars && docs && <Setup cars={cars} docs={docs} />}
        {docs && <DocumentHealth docs={docs} />}
        <section id="reminders" className="glass-card p-6 md:col-span-2 xl:col-span-1">
          <h2 className="text-xl font-semibold mb-5">Upcoming reminders</h2>
          {!reminders ? <p className="text-secondary">Reminders are unavailable.</p> : !reminders.length ? (
            <div className="text-center py-14">
              <Bell size={36} className="mx-auto text-primary mb-4" strokeWidth={1.5} />
              <p className="font-medium">No pending reminders</p>
              <p className="text-secondary text-sm my-3 max-w-xs mx-auto">Set a reminder on a saved document to see it here.</p>
              <Link to="/documents" className="text-primary text-sm hover:underline">Open document vault</Link>
            </div>
          ) : <ul className="max-h-[410px] overflow-y-auto">
            {reminders.map(r => (
              <li key={r._id} className="border-t border-white/10 py-4">
                <h3 className="font-semibold break-words">{r.title}</h3>
                <p className="text-sm text-secondary mt-1 break-all">{names.get(r.car)}</p>
                <div className="flex flex-wrap gap-3 justify-between items-center mt-2 text-sm">
                  <span className={typeof r.dueDate === 'string' && r.dueDate.slice(0, 10) < today ? 'text-red-300' : 'text-secondary'}>{dayLabel(r.dueDate)}</span>
                  <button className="flex items-center gap-1 text-primary py-2" onClick={() => resolve(r._id)} disabled={saving !== null}>
                    <Check size={15} />{saving === r._id ? 'Saving…' : 'Resolve'}
                  </button>
                </div>
              </li>
            ))}
          </ul>}
        </section>
      </div>
    </div>
  );
}
