import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUp, Plus } from 'lucide-react';
import Brand from '../../components/Brand';
import Hero from './Hero';
import Ecosystem from './Ecosystem';
import './landing.css';

const steps = [
  ['Create an account', 'Sign up with your name and email address. You can add contact details later.'],
  ['Add your car', 'Enter its brand, model, year, and registration number in My cars.'],
  ['Set your reminders', 'Save your documents, check the expiry dates, and choose when to be reminded.'],
];

const questions = [
  ['Can I try IntelliCar without signing up?', 'Yes. Choose Explore as guest to try a garage with sample cars, reminders and expenses. Changes reset when you leave or reload. Create an account to keep your own records.'],
  ['Can I manage more than one car?', 'Yes. Add each vehicle in My cars and select it in Documents or Payments to keep its records together.'],
  ['Which files can I upload?', 'Use a JPEG, PNG, or PDF up to 5 MB. For scanned images, check the extracted date against your original. Enter the expiry yourself for PDFs.'],
  ['How do I find a car that fits my budget?', 'Open AI match, set your maximum budget and minimum seats, then filter by driving needs, fuel, body style, gearbox or brand. Compare up to three variants and adjust the monthly payment estimate. Prices are illustrative.'],
  ['Can I pay bills through IntelliCar?', 'Payments keeps a record of expenses, including service bills, insurance, and road tax. Complete the payment with your provider and log the transaction here.'],
];

export default function Landing() {
  const signedIn = useSelector(state => Boolean(state.auth.user));
  const [demo, setDemo] = useState(null);
  return (
    <div className="landing">
      <Hero signedIn={signedIn} showDemo={setDemo} />
      <Ecosystem demo={demo} setDemo={setDemo} />
      <section id="how-it-works" className="wrap info-section">
        <div>
          <p className="eyebrow">How it works</p>
          <h2>Set up your garage</h2>
          <Link className="action accent" to={signedIn ? '/dashboard' : '/register'}>
            {signedIn ? 'Open dashboard' : 'Create account'} <ArrowRight size={18} />
          </Link>
        </div>
        <ol>{steps.map(([step, text], i) => (
          <li key={step}><span>0{i + 1}</span><div><h3>{step}</h3><p>{text}</p></div></li>
        ))}</ol>
      </section>
      <section className="wrap info-section" id="faq">
        <div>
          <p className="eyebrow">FAQ</p>
          <h2>Common questions</h2>
        </div>
        <div>{questions.map(([q, a]) => (
          <details key={q}><summary>{q}<Plus size={19} /></summary><p>{a}</p></details>
        ))}</div>
      </section>
      <footer className="wrap">
        <Brand />
        <span>© {new Date().getFullYear()} IntelliCar</span>
        <Link to="/">Back to top <ArrowUp size={16} /></Link>
      </footer>
    </div>
  );
}
