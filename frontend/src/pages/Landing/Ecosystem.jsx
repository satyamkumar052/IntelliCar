import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, BellRing, CarFront, ChevronDown, ChevronUp, Files, MapPin, MessagesSquare, Sparkles, Wallet, Bot } from 'lucide-react';
import Dialog from '../../components/Dialog';

const features = [
  { title: 'Digital Garage', icon: CarFront, route: '/my-cars',
    copy: 'Keep all your cars and their details in one place.',
    example: [['Honda City', '2023'], ['Tata Nexon', '2021']] },
  { title: 'Document Vault', icon: Files, route: '/documents',
    copy: 'Store registration, insurance, and service records for each car.',
    example: [['Registration certificate', 'Saved'], ['Insurance policy', 'Saved']] },
  { title: 'Smart Reminders', icon: BellRing, route: '/documents',
    copy: 'Get timely reminders for renewals and expiring documents.',
    example: [['Insurance renewal', 'In 7 days'], ['PUC renewal', 'In 21 days']] },
  { title: 'AI Car Match', icon: Sparkles, route: '/recommend',
    copy: 'Find cars that fit your budget, lifestyle, and driving needs.',
    example: [['Driving needs', 'Family · 5 seats'], ['Fuel preference', 'Petrol'], ['Suggested car', 'Honda City']] },
  { title: 'Payment Tracker', icon: Wallet, route: '/payments',
    copy: 'Track expenses by vehicle and see where your money goes.',
    example: [['Service', '₹4,500'], ['Insurance', '₹9,200'], ['Total spent', '₹13,700']] },
  { title: 'Location Finder', icon: MapPin, route: '/location',
    copy: 'Search your area for service centers and transport offices.',
    example: [['Search area', 'Pune'], ['Place type', 'Service center']] },
  { title: 'IntelliBot', icon: Bot, route: '/chatbot',
    copy: 'Ask questions about car ownership and using IntelliCar.',
    example: [['You', 'Where can I save my RC?'], ['IntelliBot', 'Open Documents, select your car, then upload the RC.']] },
  { title: 'Community Forum', icon: MessagesSquare, route: '/forum',
    copy: 'Share tips and discuss questions with other car owners.',
    example: [['Choosing a first car', '3 replies'], ['City driving tips', '5 replies']] },
];

export default function Ecosystem({ demo, setDemo }) {
  const [all, setAll] = useState(false);
  const feature = features[demo];
  return (
    <section className="wrap features" id="features" aria-label="Features">
      <div className="feature-grid">
        {features.slice(0, all ? features.length : 4).map((item, i) => (
          <button key={item.title} className="feature" onClick={() => setDemo(i)} aria-haspopup="dialog">
            <span className="feature-icon"><item.icon size={26} strokeWidth={1.8} /></span>
            <ArrowUpRight className="corner" size={20} />
            <strong>{item.title}</strong>
            <span>{item.copy}</span>
          </button>
        ))}
      </div>
      <button className="more" aria-expanded={all} onClick={() => setAll(!all)}>
        {all ? <>Show fewer features <ChevronUp size={17} /></> : <>View all features <ChevronDown size={17} /></>}
      </button>
      {feature && (
        <Dialog title="IntelliCar demo" onClose={() => setDemo(null)}>
          <p className="eyebrow">Demo · {demo + 1} / {features.length}</p>
          <div aria-live="polite">
            <h2>{feature.title}</h2>
            <p>{feature.copy}</p>
            <div className="sample">
              <span className="flex items-center gap-2 font-semibold mb-3"><feature.icon size={18} /> Sample garage</span>
              {feature.example.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
            </div>
          </div>
          <div className="flex flex-wrap gap-3 justify-between">
            <Link className="action accent small" to={feature.route}>Try this feature <ArrowUpRight size={16} /></Link>
            <button className="action secondary-action small" onClick={() => setDemo((demo + 1) % features.length)}>
              {demo === features.length - 1 ? 'Restart' : 'Next'} <ArrowRight size={16} />
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
