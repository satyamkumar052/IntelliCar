import { documentStatus } from './dashboardData';

const indiaDate = (time = Date.now()) => new Date(time + 330 * 60000).toISOString().slice(0, 10);
const dayFromNow = days => indiaDate(Date.now() + days * 86400000);

function spending(payments) {
  const month = indiaDate().slice(0, 7);
  const byType = { Service: 0, Insurance: 0, RoadTax: 0, Challan: 0, Other: 0 };
  let total = 0;
  let monthly = 0;
  for (const payment of payments) {
    if (payment.status !== 'completed') continue;
    const paise = Math.round(payment.amount * 100);
    byType[payment.paymentType] += paise;
    total += paise;
    if (payment.date.startsWith(month)) monthly += paise;
  }
  for (const type of Object.keys(byType)) byType[type] /= 100;
  return { byType, totalSpent: total / 100, monthlySpent: monthly / 100, count: payments.length };
}

// Each mounted guest visit gets its own records. Never persist them or send them to the API.
export function createGuestGarage() {
  let nextId = 0;
  const id = () => 'sample-' + ++nextId;
  let cars = [
    { _id: 'city', brand: 'Honda', model: 'City', year: 2023, registrationNumber: 'DEMO-001' },
    { _id: 'nexon', brand: 'Tata', model: 'Nexon', year: 2021, registrationNumber: 'DEMO-002' },
  ];
  let docs = [
    { _id: id(), car: 'city', docType: 'Insurance', expiryDate: dayFromNow(7) },
    { _id: id(), car: 'city', docType: 'RC', expiryDate: dayFromNow(3650) },
    { _id: id(), car: 'nexon', docType: 'PUC', expiryDate: dayFromNow(21) },
    { _id: id(), car: 'nexon', docType: 'Insurance', expiryDate: dayFromNow(240) },
  ];
  let reminders = [];
  let payments = [
    { _id: id(), carId: 'city', amount: 4500, paymentType: 'Service', status: 'completed', note: 'Annual service', date: indiaDate() },
    { _id: id(), carId: 'nexon', amount: 9200, paymentType: 'Insurance', status: 'completed', note: 'Policy renewal', date: dayFromNow(-35) },
  ];

  function schedule(doc, dueDate, kind) {
    reminders = reminders.filter(r => r.document !== doc._id || r.kind !== kind);
    if (kind === 'expiry' && documentStatus(dueDate) !== 'expiring_soon') return;
    const title = doc.docType + (kind === 'expiry' ? ' renewal' : ' reminder');
    reminders.push({ _id: id(), title, kind, document: doc._id, car: doc.car, dueDate });
    reminders.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }
  for (const doc of docs) schedule(doc, doc.expiryDate, 'expiry');

  const withStatus = doc => ({ ...doc, status: documentStatus(doc.expiryDate) });
  return {
    isGuest: true,
    async loadDashboard() {
      return { cars, docs: docs.map(withStatus), reminders };
    },
    resolveReminder(reminderId) {
      reminders = reminders.filter(r => r._id !== reminderId);
    },
    getCars: () => cars,
    saveCar(carId, values) {
      const registrationNumber = values.registrationNumber.replace(/\s+/g, '').toUpperCase();
      const brand = values.brand.trim();
      const model = values.model.trim();
      if (!brand || !model || !/^[A-Z0-9-]{2,30}$/.test(registrationNumber)) {
        throw new Error('Enter a brand, model and valid registration number.');
      }
      if (cars.some(c => c._id !== carId && c.registrationNumber === registrationNumber)) {
        throw new Error('This registration number is already in use.');
      }
      const car = { _id: carId || id(), brand, model, year: Number(values.year), registrationNumber };
      cars = carId ? cars.map(c => c._id === carId ? car : c) : [...cars, car];
    },
    deleteCar(carId) {
      cars = cars.filter(c => c._id !== carId);
      docs = docs.filter(d => d.car !== carId);
      reminders = reminders.filter(r => r.car !== carId);
    },

    getDocuments(car) {
      const manual = new Map(reminders.filter(r => r.kind === 'manual').map(r => [r.document, r]));
      return docs.filter(d => d.car === car).map(d => ({ ...withStatus(d), reminder: manual.get(d._id) }));
    },
    addDocument(car, form) {
      const doc = { _id: id(), car, docType: form.get('docType'), expiryDate: form.get('expiryDate') };
      docs = [doc, ...docs];
      schedule(doc, doc.expiryDate, 'expiry');
      return doc;
    },
    deleteDocument(docId) {
      docs = docs.filter(d => d._id !== docId);
      reminders = reminders.filter(r => r.document !== docId);
    },
    setExpiry(docId, expiryDate) {
      const doc = { ...docs.find(d => d._id === docId), expiryDate };
      docs = docs.map(d => d._id === docId ? doc : d);
      schedule(doc, expiryDate, 'expiry');
    },
    setReminder(docId, car, dueDate) {
      schedule(docs.find(d => d._id === docId && d.car === car), dueDate, 'manual');
    },

    getPayments() {
      const vehicles = new Map(cars.map(c => [c._id, c]));
      return { cars, stats: spending(payments), payments: payments.map(p => ({ ...p, car: vehicles.get(p.carId) })) };
    },
    addPayment(values) {
      const payment = { ...values, _id: id(), amount: Number(values.amount), date: values.date || indiaDate() };
      payments = [payment, ...payments].sort((a, b) => b.date.localeCompare(a.date));
    },
    deletePayment(paymentId) {
      payments = payments.filter(p => p._id !== paymentId);
    },
  };
}
