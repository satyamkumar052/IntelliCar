import api from './api';
import cars from './carCatalog.json';

const budgets = ['Low', 'Medium', 'High'];
const mean = cars.reduce((sum, car) => sum + car.seating, 0) / cars.length;
const variance = cars.reduce((sum, car) => sum + (car.seating - mean) ** 2, 0) / cars.length || 1;

// Mirror the Python index: one-hot purpose/fuel, ordered budget and scaled seats.
export function matchCatalog({ purpose, budget_range, fuel_type, seatingCapacity }) {
  return cars.map(car => {
    const categories = Number(purpose !== car.purpose) + Number(fuel_type !== car.fuel_type);
    const budget = budgets.indexOf(budget_range) - budgets.indexOf(car.budget_range);
    const seats = seatingCapacity - car.seating;
    const matches = 4 - categories - Number(budget !== 0) - Number(seats !== 0);
    const distance = 2 * categories + budget ** 2 + seats ** 2 / variance;
    return { car, matches, distance };
  }).sort((a, b) => b.matches - a.matches || a.distance - b.distance || a.car.price - b.car.price)
    .slice(0, 5).map(({ car, matches }) => ({
      brand: car.brand, model: car.model, fuel_type: car.fuel_type, seating: car.seating,
      segment: car.purpose, price_inr: car.price, rating: car.rating, confidence_score: matches * 25,
      reasoning: `${matches} of 4 preferences match. ${car.seating} seats, ${car.fuel_type}, ${car.budget_range.toLowerCase()} budget, ${car.purpose.toLowerCase()} use.`,
    }));
}

function validMatch(car) {
  return car && [car.brand, car.model, car.fuel_type, car.segment, car.reasoning]
    .every(value => typeof value === 'string' && value.trim()) &&
    [car.confidence_score, car.price_inr, car.rating].every(Number.isFinite);
}

export async function findMatches(preferences, signal) {
  try {
    const { data } = await api.post('/recommend', preferences, { signal, timeout: 8000 });
    const results = data?.recommendations;
    if (Array.isArray(results) && results.every(validMatch)) return { results, local: false };
  } catch (error) {
    const status = error.response?.status;
    // Preserve authentication, validation and rate-limit errors.
    if (signal.aborted || (status && status < 500 && ![404, 405, 408].includes(status))) throw error;
  }
  return { results: matchCatalog(preferences), local: true };
}
