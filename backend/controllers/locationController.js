import axios from 'axios';

const allowed = new Set(['RTO', 'PUC Center', 'Car Service Center', 'Car Wash']);
const cache = new Map();
let nextSearch = 0;

export async function getLocationServices(req, res) {
  const { type, pincode, lat, lng } = req.query;
  let area = typeof pincode === 'string' ? pincode.trim() : '';
  if (!area && typeof lat === 'string' && typeof lng === 'string' && lat.trim() && lng.trim()
    && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180) {
    area = Number(lat) + ',' + Number(lng);
  }
  if (!allowed.has(type) || !area || area.length > 100) {
    return res.status(400).json({ message: 'Select a service and enter a PIN code or area.' });
  }
  const q = type + ' ' + area;
  const cached = cache.get(q);
  if (cached?.expires > Date.now()) return res.json({ success: true, data: cached.data });
  if (nextSearch > Date.now()) return res.status(429).json({ message: 'Please wait a second before searching again.' });
  nextSearch = Date.now() + 1000;
  try {
    const result = await axios.get(process.env.GEOCODER_URL || 'https://nominatim.openstreetmap.org/search', {
      params: { q, format: 'json', limit: 15, countrycodes: 'in' },
      headers: { 'User-Agent': process.env.GEOCODER_AGENT || 'IntelliCar/1.0' }, timeout: 8000,
    });
    const data = result.data.filter(place => place.display_name && place.lat && place.lon).map(place => ({
      name: place.name || place.display_name.split(',')[0],
      address: place.display_name,
      maps_link: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place.lat + ',' + place.lon),
    }));
    if (cache.size >= 500) cache.delete(cache.keys().next().value);
    cache.set(q, { data, expires: Date.now() + 3600000 });
    res.json({ success: true, data });
  } catch {
    res.status(503).json({ message: 'Place search is temporarily unavailable.' });
  }
}
