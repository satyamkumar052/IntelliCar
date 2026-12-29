import api from './api';

async function list(path, signal) {
  const { data } = await api.get(path, { signal });
  if (!Array.isArray(data?.data)) throw new Error('Invalid list response');
  return data.data;
}

export function documentStatus(expiryDate) {
  const day = 86400000;
  const days = Math.floor(Date.parse(expiryDate) / day) - Math.floor((Date.now() + 330 * 60000) / day);
  return !Number.isFinite(days) ? 'unknown' : days < 0 ? 'expired' : days <= 30 ? 'expiring_soon' : 'valid';
}

async function documents(carsRequest, signal) {
  try {
    return await list('/documents', signal);
  } catch (error) {
    // Older servers only expose the authenticated per-vehicle route.
    if (error.response?.status !== 404) throw error;
  }

  const cars = await carsRequest;
  const docs = [];
  // Limit concurrent requests for larger garages.
  for (let i = 0; i < cars.length; i += 4) {
    const batch = await Promise.all(cars.slice(i, i + 4).map(async car => {
      const records = await list('/documents/' + encodeURIComponent(car._id), signal);
      return records.map(({ docType, expiryDate }) => ({ docType, status: documentStatus(expiryDate) }));
    }));
    for (const records of batch) {
      for (const record of records) docs.push(record);
    }
  }
  return docs;
}

export async function loadDashboard(signal) {
  const cars = list('/cars', signal);
  const docs = documents(cars, signal);
  const reminders = list('/reminders', signal).then(items => items
    .filter(item => !item.isRead)
    .map(({ _id, title, car, dueDate }) => ({ _id, title, car: car?._id ?? car, dueDate })));
  // A missing section must stay distinct from a successful, empty response.
  const sections = await Promise.allSettled([cars, docs, reminders]);
  const [vehicles, records, alerts] = sections.map(item => item.status === 'fulfilled' ? item.value : null);
  return { cars: vehicles, docs: records, reminders: alerts };
}
