import { useState } from 'react';
import Dialog from '../components/Dialog';
import { carName, inr } from '../carMatching';

const details = [
  ['Body style', 'body_style'], ['Fuel', 'fuel_type'], ['Gearbox', 'transmission'],
  ['Seats', 'seating'], ['Best for', 'purpose'], ['Also suits', 'also_for'],
];

function monthlyPayment(price, deposit, rate, years) {
  const principal = price * (1 - deposit / 100);
  const monthly = rate / 1200;
  const months = years * 12;
  return monthly ? principal * monthly / (1 - (1 + monthly) ** -months) : principal / months;
}

export default function CarComparison({ cars, close }) {
  const [deposit, setDeposit] = useState(20);
  const [rate, setRate] = useState(9);
  const [years, setYears] = useState(5);
  const lowest = Math.min(...cars.map(car => car.price));

  return (
    <Dialog wide title="Compare cars" onClose={close}>
      <div className="compare-cars">
        <h2>Compare cars</h2>
        <p>Sample prices for the selected variants. Confirm the on-road cost with a dealer.</p>
        <table style={{ '--cars': cars.length }}>
          <thead><tr><td></td>{cars.map(car => <th scope="col" key={carName(car)}>{carName(car)}</th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">Price</th>{cars.map(car => <td key={carName(car)}>{inr(car.price)}</td>)}</tr>
            <tr><th scope="row">Price difference</th>{cars.map(car =>
              <td key={carName(car)}>{car.price === lowest ? 'Lowest' : '+' + inr(car.price - lowest)}</td>)}</tr>
            {details.map(([label, field]) => <tr key={field}><th scope="row">{label}</th>
              {cars.map(car => <td key={carName(car)}>{car[field]}</td>)}</tr>)}
          </tbody>
        </table>
        <h3>Monthly payment estimate</h3>
        <div className="compare-terms">
          <label>Down payment <b>{deposit}%</b>
            <input type="range" min="0" max="100" step="5" value={deposit} onChange={e => setDeposit(+e.target.value)} />
          </label>
          <label>Annual interest <b>{rate}%</b>
            <input type="range" min="0" max="25" step="0.25" value={rate} onChange={e => setRate(+e.target.value)} />
          </label>
          <label>Term <b>{years} {years === 1 ? 'year' : 'years'}</b>
            <input type="range" min="1" max="8" value={years} onChange={e => setYears(+e.target.value)} />
          </label>
        </div>
        <div className="compare-payments" aria-live="polite">
          {cars.map(car => <div key={carName(car)}>{carName(car)}
            <strong>{inr(monthlyPayment(car.price, deposit, rate, years))}</strong>per month
          </div>)}
        </div>
        <p>Illustration based on a fixed rate and a reducing balance. Taxes, fees and insurance are excluded.</p>
      </div>
    </Dialog>
  );
}
