import api from './api';
import cars from './carCatalog.json';

export const carName = car => car.brand + ' ' + car.model;
export const catalogue = new Map(cars.map(car => [carName(car), car]));
export const brands = [...new Set(cars.map(car => car.brand))];
const fields = ['fuel_type', 'body_style', 'transmission', 'brand'];
export const maxPrice = Math.max(...cars.map(car => car.price));
export const inr = value => '₹' + Math.round(value).toLocaleString('en-IN');
export const lakhs = value => '₹' + Number((value / 100000).toFixed(2)) + ' L';

const mean = cars.reduce((sum, car) => sum + car.seating, 0) / cars.length;
const variance = cars.reduce((sum, car) => sum + (car.seating - mean) ** 2, 0) / cars.length || 1;
const bands = ['Low', 'Medium', 'High'];

function eligible(car, prefs) {
  return car.price <= prefs.max_price && car.seating >= prefs.seatingCapacity &&
    (prefs.purpose === 'Any' || car.purpose === prefs.purpose || car.also_for === prefs.purpose) &&
    fields.every(key => prefs[key] === 'Any' || car[key] === prefs[key]);
}

// Mirror the Python index. Fuel is fixed or ignored. Within each use group
// the one-hot distance is constant, so only budget and seat distances vary.
export function matchCatalog(prefs) {
  const band = prefs.max_price <= 800000 ? 0 : prefs.max_price <= 1500000 ? 1 : 2;
  return cars.filter(car => eligible(car, prefs)).map(car => ({
    car,
    secondary: car.also_for === prefs.purpose,
    distance: Math.round(1e6 * ((bands.indexOf(car.budget_range) - band) ** 2 +
      (car.seating - prefs.seatingCapacity) ** 2 / variance)),
  })).sort((a, b) => a.secondary - b.secondary || a.distance - b.distance || a.car.price - b.car.price)
    .map(row => row.car);
}

function currentCatalog(results, prefs) {
  if (!Array.isArray(results)) return false;
  const expected = new Set(cars.filter(car => eligible(car, prefs)));
  if (expected.size !== results.length) return false;
  return results.every(result => {
    const original = result && catalogue.get(carName(result));
    return expected.delete(original) && Object.keys(original).every(key => original[key] === result[key]);
  });
}

export async function findMatches(preferences, signal) {
  try {
    const { data } = await api.post('/recommend', preferences, { signal, timeout: 8000 });
    const results = data?.recommendations;
    // Older deployments can return incomplete cards or relax a required filter.
    if (currentCatalog(results, preferences)) return { results, local: false };
  } catch (error) {
    const status = error.response?.status;
    // Preserve authentication, validation and rate-limit errors.
    if (signal.aborted || (status && status < 500 && ![404, 405, 408].includes(status))) throw error;
  }
  return { results: matchCatalog(preferences), local: true };
}
