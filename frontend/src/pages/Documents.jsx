import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Bell, Calendar, FileText, Trash2, Upload } from 'lucide-react';
import { toast } from 'react-toastify';
import api, { apiOrigin } from '../api';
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
const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

async function loadFile(id, fileUrl, signal) {
  const options = { responseType: 'blob', signal };
  try {
    return await api.get('/documents/' + encodeURIComponent(id) + '/file', options);
  } catch (error) {
    // Older APIs return a local path in the owner's list and lack the preview route.
    // Never follow an arbitrary URL or fall back on an authorization failure.
    if (signal.aborted || error.response?.status !== 404 || !error.response.data?.type?.startsWith('text/html')
      || typeof fileUrl !== 'string'
      || !/^\/uploads\/[a-z0-9_-]+\.(?:jpe?g|png|pdf)$/i.test(fileUrl)) throw error;
    return api.get(fileUrl, { ...options, baseURL: apiOrigin });
  }
}

function Viewer({ doc, onClose }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let url;
    loadFile(doc._id, doc.fileUrl, controller.signal)
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const type = data.type.split(';')[0];
        if (!data.size || !Object.hasOwn(extensions, type)) {
          setError('The server did not return an image or PDF. Please try again.');
          return;
        }
        url = URL.createObjectURL(data);
        setFile({ url, extension: extensions[type] });
      })
      .catch(err => {
        if (controller.signal.aborted) return;
        const status = err.response?.status;
        if (status === 410 || (status === 404 && err.config?.url?.startsWith('/uploads/'))) {
          setError('The original file is no longer available. Upload a new copy to view it.');
        } else if (status === 404) {
          setError('Document not found. Refresh the vault and try again.');
        } else if (status === 401 || status === 403) {
          setError('You do not have access to this file. Check that you are signed in to the right account.');
        } else {
          setError('Could not load the document. Check your connection and try again.');
        }
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc._id, doc.fileUrl, attempt]);

  function retry() {
    setError('');
    setFile(null);
    setAttempt(value => value + 1);
  }

  return (
    <Dialog title="View document" onClose={onClose} wide>
      <h2>{types[doc.docType]}</h2>
      {error ? <>
        <p role="alert">{error}</p>
        <button type="button" className="btn-secondary mt-4 mr-3" onClick={retry}>Try again</button>
      </> : !file ?
        <p role="status">Loading document…</p> : <>
          {file.extension === 'pdf' ? <iframe title="PDF document" src={file.url} className="w-full h-[60dvh]" />
            : <img src={file.url} alt={types[doc.docType]} className="mx-auto max-h-[60dvh] object-contain"
                onError={() => setError('This image could not be displayed. Try downloading it or upload a new copy.')} />}
        </>}
      {file && <a href={file.url} download={doc.docType + '.' + file.extension} className="btn-secondary mt-4 inline-block">Download</a>}
    </Dialog>
  );
}

export default function Documents() {
  const garage = useOutletContext();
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
    const { signal } = controller;
    async function load() {
      try {
        if (!car) {
          const vehicles = await garage.getCars(signal);
          if (signal.aborted) return;
          setCars(vehicles);
          setCar(vehicles[0]?._id || '');
          return;
        }
        const documents = await garage.getDocuments(car, signal);
        if (!signal.aborted) setRecords(documents);
      } catch {
        if (!signal.aborted) setError('Could not load the document vault.');
      }
    }
    load();
    return () => controller.abort();
  }, [garage, car, revision]);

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
        if (!garage.isGuest && (!file?.size || file.size > 5000000)) return toast.error('Choose a non-empty file up to 5 MB.');
        const record = await garage.addDocument(car, data);
        form.reset();
        toast.success(record.expiryDate ? 'Saved. Check the expiry date below.' : 'Saved without an expiry date. You can add one any time.');
      } else if (modal.type === 'delete') {
        await garage.deleteDocument(doc._id);
        toast.success('Document deleted.');
      } else if (modal.type === 'expiry') {
        await garage.setExpiry(doc._id, data.get('date'));
        toast.success('Expiry date updated.');
      } else {
        await garage.setReminder(doc._id, car, data.get('date'));
        toast.success(garage.isGuest ? 'Sample reminder added to the dashboard.' : 'Reminder scheduled.');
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
        : !cars.length ? <p><Link to="/my-cars" className="text-primary underline">Add a vehicle</Link> to save your first document.</p>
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
                  {!garage.isGuest && <span className="block text-xs text-secondary mt-2">Leave blank to scan an image for the date. Enter PDF dates manually.</span>}
                </label>
                {garage.isGuest ? <p className="text-secondary">Try a sample record without a file. Log in to upload and scan your own documents.</p> :
                <label>File · JPEG, PNG or PDF up to 5 MB
                  <input className="mt-3 w-full text-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-surface-bright file:p-2" type="file" name="file" required accept="image/jpeg,image/png,application/pdf" />
                </label>}
                <button className="btn-primary flex gap-2 items-center justify-center"><Upload size={17} />{busy && !modal ? 'Saving…' : garage.isGuest ? 'Add sample document' : 'Upload document'}</button>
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
      {modal?.type === 'view' && !garage.isGuest ? <Viewer doc={modal.doc} onClose={close} /> : modal &&
        <Dialog title={types[modal.doc.docType]} onClose={close}>
          <h2>{types[modal.doc.docType]}</h2>
          {modal.type === 'view' ? (
            <div className="sample">
              <span>Sample record</span>
              <div>Registration <strong>{cars.find(c => c._id === car)?.registrationNumber}</strong></div>
              <div>Expiry <strong>{dateLabel(modal.doc.expiryDate)}</strong></div>
              <div>Reminder <strong>{dateLabel(modal.doc.reminder?.dueDate)}</strong></div>
            </div>
          ) : <form onSubmit={submit}>
            {modal.type === 'delete' ? <p>Permanently delete this file and all of its reminders?</p> :
              <label>{modal.type === 'expiry' ? 'Expiry date' : 'Reminder date'}
                <input type="date" className="input-glow w-full" name="date" min={modal.type === 'reminder' ? today : undefined} defaultValue={modal.date} required />
              </label>}
            <div className="flex justify-end gap-3 mt-6">
              <button type="button" className="btn-secondary" onClick={close} disabled={busy}>Cancel</button>
              <button className="btn-primary" disabled={busy}>{modal.type === 'delete' ? 'Delete' : 'Save'}</button>
            </div>
          </form>}
        </Dialog>}
    </section>
  );
}
