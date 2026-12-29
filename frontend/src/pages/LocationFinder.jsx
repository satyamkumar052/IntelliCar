import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { MapPin, Search } from 'lucide-react';
import api from '../api';

export default function LocationFinder() {
  const { isGuest } = useOutletContext();
  const [search, setSearch] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const { type, pincode } = Object.fromEntries(new FormData(event.currentTarget));
    const params = { type, pincode: pincode.trim() };
    if (busy || !params.pincode) return;
    if (isGuest) {
      setSearch({ ...params, results: [] });
      return;
    }
    setBusy(true);
    setSearch(null);
    try {
      const { data } = await api.get('/location', { params });
      setSearch({ ...params, results: data.data });
    } catch (error) {
      setSearch({ ...params, results: [], error: error.response?.data?.message || 'Search is unavailable. Please try again.' });
    } finally { setBusy(false); }
  }

  return (
    <section className="p-6 md:p-12 max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Service locator</h1>
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="glass-card p-6 mb-8 grid md:grid-cols-3 gap-6 items-end">
          <label>Service type
            <select name="type" className="input-glow w-full bg-surface-container-low">
              <option value="RTO">RTO office</option>
              <option>PUC Center</option><option>Car Service Center</option><option>Car Wash</option>
            </select>
          </label>
          <label>PIN code or area in India
            <input required pattern=".*\S.*" maxLength={100} className="input-glow w-full" name="pincode" placeholder="400058 or Andheri" />
          </label>
          <button className="btn-primary flex items-center justify-center gap-2"><Search size={18} />{busy ? 'Searching…' : 'Search'}</button>
        </fieldset>
      </form>
      {search && <>
        <p role="status" className="mb-6 break-words">
          {!isGuest && <>{search.error || (search.results.length ? search.results.length + ' results' : 'No matches found')} · </>}
          {search.type} near {search.pincode}
        </p>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {search.results.map((place, i) => <article key={i} className="glass-card p-6">
            <h2 className="font-semibold text-lg mb-2">{place.name}</h2><p className="text-secondary text-sm">{place.address}</p>
            <a href={place.maps_link} target="_blank" rel="noreferrer" className="text-primary inline-flex gap-1 mt-4"><MapPin size={18} />Open map</a>
          </article>)}
        </div>
        <div className="flex flex-wrap gap-6 mt-6 justify-between">
          <a className="text-primary" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(search.type + ' near ' + search.pincode + ', India')} target="_blank" rel="noreferrer">Search Google Maps</a>
          {isGuest ? <p className="text-secondary text-sm">Open your search in Maps or log in to see results here.</p> :
            <a className="text-secondary text-sm" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>}
        </div>
      </>}
    </section>
  );
}
