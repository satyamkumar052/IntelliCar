import api from './api';
import { loadDashboard } from './dashboardData';

async function get(path, signal) {
  const { data } = await api.get(path, { signal });
  return data.data;
}

// Only the authenticated route supplies this data source to the garage pages.
export const accountGarage = {
  isGuest: false,
  loadDashboard,
  resolveReminder: id => api.delete('/reminders/' + id),
  getCars: signal => get('/cars', signal),
  saveCar: (id, values) => id ? api.put('/cars/' + id, values) : api.post('/cars', values),
  deleteCar: id => api.delete('/cars/' + id),

  async getDocuments(car, signal) {
    const [docs, reminders] = await Promise.all([get('/documents/' + car, signal), get('/reminders', signal)]);
    const manual = new Map(reminders.filter(r => r.kind === 'manual').map(r => [r.document, r]));
    return docs.map(doc => ({ ...doc, reminder: manual.get(doc._id) }));
  },
  async addDocument(car, form) {
    const { data } = await api.post('/documents/' + car, form);
    return data.data;
  },
  deleteDocument: id => api.delete('/documents/' + id),
  setExpiry: (id, expiryDate) => api.patch('/documents/' + id, { expiryDate }),
  setReminder: (documentId, carId, dueDate) => api.post('/reminders', { documentId, carId, dueDate }),

  async getPayments() {
    const [payments, stats, cars] = await Promise.all([get('/payments'), get('/payments/stats'), get('/cars')]);
    return { payments, stats, cars };
  },
  addPayment: values => api.post('/payments', values),
  deletePayment: id => api.delete('/payments/' + id),
};
