import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Calendar, FileText, Trash2, Upload } from 'lucide-react';
import { toast } from 'react-toastify';
import api from '../api';
import Dialog from '../components/Dialog';

const types = {
  RC: 'Vehicle RC', Insurance: 'Insurance', PUC: 'PUC (Pollution)', License: 'Driving license',
  RoadTax: 'Road tax receipt', Challan: 'Traffic challan', PurchaseInvoice: 'Purchase invoice',
  ServiceRecord: 'Service record', Warranty: 'Warranty', Other: 'Other document',
};
const day = 86400000;
const dateString = value => new Date(value).toISOString().slice(0, 10);
const dateLabel = value => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'UTC' }) : 'Not set';
const statuses = { valid: 'Valid', expired: 'Expired', expiring_soon: 'Expiring soon', unknown: 'No date' };

function Viewer({ doc, onClose }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let url;
    api.get('/documents/' + doc._id + '/file', { responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(data);
        setFile({ url, pdf: data.type === 'application/pdf' });
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc._id]);

  return (
    <Dialog title="View document" onClose={onClose} wide>
      <h2>{types[doc.docType]}</h2>
      {error ? <p role="alert">Could not open the file. Try again or upload another copy.</p> : !file ?
        <p role="status">Loading document…</p> : <>
          {file.pdf ? <iframe title="PDF document" src={file.url} className="w-full h-[60dvh]" />
            : <img src={file.url} alt={types[doc.docType]} className="mx-auto max-h-[60dvh] object-contain" />}
          <a href={file.url} download={doc.docType} className="btn-secondary mt-4 inline-block">Download</a>
        </>}
    </Dialog>
  );
}

export default function Documents() {
  const [cars, setCars] = useState(null);
  const [car, setCar] = useState('');
  const [records, setRecords] = useState(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null);
  const today = dateString(Date.now() + 330 * 60000);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    async function load() {
      try {
        if (!car) {
          const { data } = await api.get('/cars', options);
          setCars(data.data);
          setCar(data.data[0]?._id || '');
          return;
        }
        const [docs, alerts] = await Promise.all([api.get('/documents/' + car, options), api.get('/reminders', options)]);
        if (options.signal.aborted) return;
        const reminders = new Map(alerts.data.data.filter(r => r.kind === 'manual').map(r => [r.document, r]));
        setRecords(docs.data.data.map(doc => ({ ...doc, reminder: reminders.get(doc._id) })));
      } catch {
        if (!options.signal.aborted) setError('Could not load the document vault.');
      }
    }
    load();
    return () => controller.abort();
  }, [car, revision]);

  function refresh() {
    setError('');
    setRecords(null);
    setRevision(r => r + 1);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const doc = modal?.doc;
    setBusy(true);
    try {
      if (!modal) {
        const file = data.get('file');
        if (!file?.size || file.size > 5000000) return toast.error('Choose a non-empty file up to 5 MB.');
        const response = await api.post('/documents/' + car, data);
        form.reset();
        toast.success(response.data.data.expiryDate ? 'Saved. Check the expiry date below.' : 'Saved without an expiry date. You can add one any time.');
      } else if (modal.type === 'delete') {
        await api.delete('/documents/' + doc._id);
        toast.success('Document deleted.');
      } else if (modal.type === 'expiry') {
        await api.patch('/documents/' + doc._id, { expiryDate: data.get('date') });
        toast.success('Expiry date updated.');
      } else {
        await api.post('/reminders', { documentId: doc._id, carId: car, dueDate: data.get('date') });
        toast.success('Reminder scheduled.');
      }
      setModal(null);
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save changes. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function open(type, doc) {
    const expiry = doc.expiryDate?.slice(0, 10) || '';
    const suggested = expiry && dateString(Date.parse(expiry) - 15 * day);
    const reminder = doc.reminder?.dueDate.slice(0, 10) || suggested;
    setModal({ type, doc, date: type === 'expiry' ? expiry : reminder > today ? reminder : today });
  }

  const close = () => { if (!busy) setModal(null); };

  return (
    <section className="p-5 md:p-12 max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Document vault</h1>
      {error ? <div role="alert">{error} <button className="btn-secondary" onClick={refresh}>Retry</button></div>
        : !cars ? <p role="status">Loading vehicles…</p>
        : !cars.length ? <p><Link to="/my-cars" className="text-primary underline">Add a vehicle</Link> to upload your first document.</p>
        : <div className="grid lg:grid-cols-3 gap-7 items-start">
          <div className="glass-card p-6">
            <form onSubmit={submit}>
              <fieldset disabled={busy} className="grid gap-5 text-sm">
                <label>Vehicle
                  <select className="input-glow w-full bg-surface-container-low" value={car}
                    onChange={e => { setCar(e.target.value); setRecords(null); }}>
                    {cars.map(c => <option key={c._id} value={c._id}>{c.brand} {c.model} ({c.registrationNumber})</option>)}
                  </select>
                </label>
                <label>Document type
                  <select name="docType" className="input-glow w-full bg-surface-container-low">
                    {Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label>Expiry date (optional)
                  <input name="expiryDate" type="date" className="input-glow w-full" />
                  <span className="block text-xs text-secondary mt-2">Leave blank to scan an image for the date. Enter PDF dates manually.</span>
                </label>
                <label>File · JPEG, PNG or PDF up to 5 MB
                  <input className="mt-3 w-full text-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-surface-bright file:p-2" type="file" name="file" required accept="image/jpeg,image/png,application/pdf" />
                </label>
                <button className="btn-primary flex gap-2 items-center justify-center"><Upload size={17} />{busy && !modal ? 'Saving…' : 'Upload document'}</button>
              </fieldset>
            </form>
          </div>
          <div className="lg:col-span-2 space-y-4">
            {!records ? <p role="status">Loading records…</p> : !records.length ?
              <p className="text-secondary">No documents for this vehicle yet.</p> : records.map(doc =>
                <article key={doc._id} className="glass-card p-5">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <h2 className="text-xl font-semibold flex items-center gap-2"><FileText size={21} className="text-primary" />{types[doc.docType]}</h2>
                    <span className={doc.status === 'expired' ? 'text-red-300' : 'text-secondary'}>{statuses[doc.status]}</span>
                  </div>
                  <p className="my-4 text-sm text-secondary">Expiry · {dateLabel(doc.expiryDate)} {doc.reminder && ' / Reminder · ' + dateLabel(doc.reminder.dueDate)}</p>
                  <div className="flex gap-2 flex-wrap items-center">
                    <button className="btn-secondary" onClick={() => open('view', doc)}>View</button>
                    <button className="btn-secondary flex gap-2 items-center" onClick={() => open('expiry', doc)}><Calendar size={16} />Edit date</button>
                    <button className="btn-secondary flex gap-2 items-center" onClick={() => open('reminder', doc)}><Bell size={16} />{doc.reminder ? 'Update reminder' : 'Remind me'}</button>
                    <button aria-label={'Delete ' + types[doc.docType]} className="ml-auto p-3 text-red-300" onClick={() => open('delete', doc)}><Trash2 size={18} /></button>
                  </div>
                </article>)}
          </div>
        </div>}
      {modal?.type === 'view' ? <Viewer doc={modal.doc} onClose={close} /> : modal &&
        <Dialog title={types[modal.doc.docType]} onClose={close}>
          <h2>{types[modal.doc.docType]}</h2>
          <form onSubmit={submit}>
            {modal.type === 'delete' ? <p>Permanently delete this file and all of its reminders?</p> :
              <label>{modal.type === 'expiry' ? 'Expiry date' : 'Reminder date'}
                <input type="date" className="input-glow w-full" name="date" min={modal.type === 'reminder' ? today : undefined} defaultValue={modal.date} required />
              </label>}
            <div className="flex justify-end gap-3 mt-6">
              <button type="button" className="btn-secondary" onClick={close} disabled={busy}>Cancel</button>
              <button className="btn-primary" disabled={busy}>{modal.type === 'delete' ? 'Delete' : 'Save'}</button>
            </div>
          </form>
        </Dialog>}
    </section>
  );
}
