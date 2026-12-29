import { createElement, useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  ArrowDownWideNarrow, ArrowRight, Building2, CarFront, Check, ChevronDown, Gauge, Gem,
  GitCompareArrows, Loader2, Minus, Mountain, Plus, RotateCcw, Route, SlidersHorizontal,
  Sparkles, Users, X,
} from 'lucide-react';
import { brands, carName, catalogue, findMatches, lakhs, matchCatalog, maxPrice } from '../carMatching';
import CarComparison from './CarComparison';
import './recommendation.css';

const defaults = {
  purpose: 'Family', max_price: 1500000, seatingCapacity: 5, fuel_type: 'Any',
  body_style: 'Any', transmission: 'Any', brand: 'Any',
};
const uses = [
  ['Family', Users], ['Commute', Route], ['City', Building2],
  ['Performance', Gauge], ['Offroad', Mountain], ['Luxury', Gem],
];
const filters = [
  ['fuel_type', 'Fuel', ['Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG']],
  ['body_style', 'Body style', ['SUV', 'Sedan', 'Hatchback', 'MPV', 'Pickup']],
  ['transmission', 'Gearbox', ['Automatic', 'Manual']],
  ['brand', 'Brand', brands],
];
const sorts = {
  'Best match': null,
  'Lowest price': (a, b) => a.price - b.price,
  'Highest price': (a, b) => b.price - a.price,
  'Most seats': (a, b) => b.seating - a.seating,
};

function Preferences({ prefs, change, submit, loading }) {
  const seats = prefs.seatingCapacity;
  return (
    <form id="match-form" onSubmit={submit} className="match-preferences">
      <fieldset disabled={loading}>
        <div className="match-row">
          <h2><SlidersHorizontal size={18} /> Preferences</h2>
          <button className="match-reset" type="button" onClick={() => change(defaults)}><RotateCcw size={13} /> Reset</button>
        </div>
        <div className="match-row match-group">
          <span>Driving needs</span>
          <button type="button" className="match-any" aria-pressed={prefs.purpose === 'Any'}
            onClick={() => change({ purpose: 'Any' })}>Any use</button>
        </div>
        <div className="match-uses" role="group" aria-label="Driving needs">
          {uses.map(([name, Icon]) => <button key={name} type="button" aria-pressed={prefs.purpose === name}
            onClick={() => change({ purpose: name })}>{createElement(Icon, { size: 20 })}{name}</button>)}
        </div>
        <div className="match-row match-group">
          <label htmlFor="match-cap">Maximum budget</label>
          <span className="match-cap">₹<input id="match-cap" type="number" inputMode="decimal" aria-describedby="match-unit"
            min="1" max={maxPrice / 100000} step="0.01" required value={prefs.max_price ? prefs.max_price / 100000 : ''}
            onChange={e => change({ max_price: Math.round(e.target.value * 100000) })} /><span id="match-unit">lakh</span></span>
        </div>
        <div className="match-presets">
          {[8, 15, 25, 50, maxPrice / 100000].map(value => <button type="button" key={value}
            onClick={() => change({ max_price: value * 100000 })} aria-pressed={prefs.max_price === value * 100000}>
            {value === maxPrice / 100000 ? 'Max' : '₹' + value + 'L'}</button>)}
        </div>
        <div className="match-row match-group">
          <span>Minimum seats</span>
          <div className="match-step">
            <button type="button" aria-label="Fewer seats" disabled={seats <= 2}
              onClick={() => change({ seatingCapacity: seats - 1 })}><Minus size={15} /></button>
            <output aria-label="Minimum seats">{seats}</output>
            <button type="button" aria-label="More seats" disabled={seats >= 9}
              onClick={() => change({ seatingCapacity: seats + 1 })}><Plus size={15} /></button>
          </div>
        </div>
        <div className="match-fields">
          {filters.map(([key, title, options]) => <label key={key}>{title}
            <span><select value={prefs[key]} onChange={e => change({ [key]: e.target.value })}>
              {['Any', ...options].map(value => <option key={value}>{value}</option>)}
            </select><ChevronDown size={14} /></span>
          </label>)}
        </div>
        <button className="action accent match-submit" type="submit">
          {loading ? <><Loader2 className="animate-spin" size={17} /> Finding cars…</> :
            <><Sparkles size={17} /> Generate Matches <ArrowRight size={17} /></>}
        </button>
      </fieldset>
    </form>
  );
}

function CarResult({ car, prefs, top, selected, full, toggle }) {
  const name = carName(car);
  const spare = prefs.max_price - car.price;
  return (
    <article className={'result-card' + (selected ? ' selected' : '')}>
      <div className="match-row">
        <div>
          <div className="match-kicker">{top && <span><Sparkles size={12} /> Top pick</span>}{car.body_style}</div>
          <h3 className="result-name">{name}</h3>
        </div>
        <div className="match-price">{lakhs(car.price)}
          <small>{spare ? lakhs(spare) + ' under budget' : 'At budget limit'}</small>
        </div>
      </div>
      <div className="match-specs">
        <span><Users size={15} /> {car.seating} seats</span><span>{car.fuel_type}</span><span>{car.transmission}</span>
      </div>
      <div className="match-row match-bottom">
        <p><Check size={15} /> {car.purpose} &amp; {car.also_for.toLowerCase()}</p>
        <button type="button" disabled={!selected && full} aria-pressed={selected}
          aria-label={'Compare ' + name} onClick={() => toggle(car)}>
          {selected ? <Check size={14} /> : <Plus size={14} />}{selected ? 'Selected' : 'Compare'}
        </button>
      </div>
    </article>
  );
}

function NoMatches({ prefs, change }) {
  const cheapest = matchCatalog({ ...prefs, max_price: maxPrice }).sort(sorts['Lowest price'])[0];
  return (
    <div className="match-empty">
      <CarFront size={35} />
      <h3>No cars meet all your filters</h3>
      {cheapest ? <>
        <p>The least expensive option with these features is the {carName(cheapest)} at {lakhs(cheapest.price)}.</p>
        <button onClick={() => change({ max_price: cheapest.price })}>Set budget to {lakhs(cheapest.price)}</button>
      </> : <>
        <p>Try another fuel, gearbox or body style, or choose a different driving need.</p>
        <button onClick={() => change({ ...defaults, purpose: 'Any', max_price: prefs.max_price,
          seatingCapacity: prefs.seatingCapacity })}>Keep only budget and seats</button>
      </>}
    </div>
  );
}

export default function Recommendation() {
  const { isGuest } = useOutletContext();
  const [prefs, setPrefs] = useState(defaults);
  const [response, setResponse] = useState(null);
  const [sort, setSort] = useState('Best match');
  const [limit, setLimit] = useState(5);
  const [selected, setSelected] = useState([]);
  const [comparing, setComparing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(null);
  const resultsPanel = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if ((response || error) && window.matchMedia('(max-width: 820px)').matches) {
      resultsPanel.current?.scrollIntoView({ block: 'start' });
    }
  }, [response, error]);

  function change(values) {
    request.current?.abort();
    request.current = null;
    setLoading(false);
    setPrefs({ ...prefs, ...values });
    setResponse(null);
    setLimit(5);
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    try {
      const matches = isGuest ? { results: matchCatalog(prefs), local: true } : await findMatches(prefs, controller.signal);
      if (!controller.signal.aborted) setResponse(matches);
    } catch (err) {
      if (controller.signal.aborted) return;
      setResponse(null);
      const message = err.response?.data?.message;
      setError(typeof message === 'string' && message ? message : 'Could not load matches. Please try again shortly.');
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  function toggle(car) {
    const name = carName(car);
    setSelected(list => list.some(item => carName(item) === name)
      ? list.filter(item => carName(item) !== name) : list.length < 3 ? [...list, car] : list);
  }

  const results = response?.results ?? matchCatalog(prefs);
  const ordered = sorts[sort] ? [...results].sort(sorts[sort]) : results;
  const shown = ordered.slice(0, response ? limit : 3);
  return (
    <div className="match-page">
      <header className="match-hero">
        <p className="eyebrow">AI match</p>
        <h1>Find Your <em>Perfect Ride</em></h1>
        <p>Explore {catalogue.size} variants across {brands.length} brands. Compare up to three cars.</p>
      </header>
      <div className="match-layout">
        <Preferences prefs={prefs} loading={loading} change={change} submit={submit} />
        <section ref={resultsPanel} className="match-results" aria-label="Car matches" aria-busy={loading}>
          <div className="match-row match-toolbar">
            <h2 aria-live="polite">{response ? 'Your matches' : 'Quick picks'}{!error && <span>{results.length}</span>}</h2>
            <label className="match-sort"><ArrowDownWideNarrow size={16} /><select aria-label="Sort cars" value={sort}
              onChange={e => setSort(e.target.value)}>{Object.keys(sorts).map(s => <option key={s}>{s}</option>)}</select>
              <ChevronDown size={14} /></label>
          </div>
          <p className="match-note">Sample prices in India. Check variant details and current prices with a dealer.</p>
          {response && !error && results.length > 0 && <details className="match-explanation">
            <summary>How are matches ranked?</summary>
            <p>Every car meets your filters, seat minimum and price limit. Primary uses come first.
              Cars closer to your seat count and budget band rank higher, with lower prices breaking ties.</p>
          </details>}
          {response?.local && <p className="match-note" role="status">Matched on this device using the sample catalog.</p>}
          {error ? <p role="alert" className="match-empty">{error}</p> : !ordered.length ?
            <NoMatches prefs={prefs} change={change} /> : <>
              {shown.map(car => <CarResult key={carName(car)} car={car} prefs={prefs} top={car === results[0]}
                selected={selected.some(item => carName(item) === carName(car))} full={selected.length >= 3} toggle={toggle} />)}
              {ordered.length > shown.length && <button className="match-more" disabled={loading}
                type={response ? 'button' : 'submit'} form="match-form"
                onClick={response ? () => setLimit(limit + 5) : undefined}>
                {response ? 'Show more cars' : 'View all ' + results.length + ' matches'} <ChevronDown size={16} />
              </button>}
            </>}
        </section>
      </div>
      {!!selected.length && <aside className="match-tray" aria-label="Comparison shortlist">
        <div><strong aria-live="polite">{selected.length} of 3 selected</strong>
          {selected.map(car => <button key={carName(car)} aria-label={'Remove ' + carName(car)} onClick={() => toggle(car)}>
            {carName(car)} <X size={14} />
          </button>)}
        </div>
        <button className="action accent small" disabled={selected.length < 2} onClick={() => setComparing(true)}>
          <GitCompareArrows size={17} /> Compare ({selected.length})
        </button>
      </aside>}
      {comparing && <CarComparison cars={selected} close={() => setComparing(false)} />}
    </div>
  );
}
