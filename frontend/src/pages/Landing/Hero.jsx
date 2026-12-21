import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CirclePlay } from 'lucide-react';

const slides = [
  {
    image: '/coupe.webp', alt: 'Silver sports coupe on a mountain road at dusk',
    title: 'Own smarter.', highlight: 'Drive confident.',
    description: 'Manage your cars, track documents, and stay ahead of renewals with your AI-powered digital garage.',
  },
  {
    image: '/suv.webp', alt: 'Orange SUV driving through the mountains',
    title: 'Every car.', highlight: 'One garage.',
    description: 'Keep registration papers, insurance, and service records organized for every car in your household.',
  },
  {
    image: '/sedan.webp', alt: 'White electric sedan in the city at night',
    title: 'Your budget.', highlight: 'Your next car.',
    description: 'Choose your budget, fuel type, and seating needs to get a shortlist tailored to how you drive.',
  },
];

export default function Hero({ signedIn, showDemo }) {
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  const move = step => setIndex(i => (i + slides.length + step) % slides.length);

  return (
    <section className="hero" aria-label="IntelliCar highlights" aria-roledescription="carousel">
      <div className="hero-landscape">
        <img key={slide.image} src={slide.image} alt={slide.alt} fetchPriority="high" width="1942" height="809" />
      </div>
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <p className="eyebrow">AI-powered car management</p>
          <div aria-live="polite" aria-atomic="true">
            <h1>{slide.title}<br /><em>{slide.highlight}</em></h1>
            <p className="lede">{slide.description}</p>
          </div>
          <div className="hero-actions">
            <Link to={signedIn ? '/dashboard' : '/register'} className="action accent">
              {signedIn ? 'Dashboard' : 'Get started'} <ArrowRight size={19} />
            </Link>
            <button className="action secondary-action" onClick={() => showDemo([0, 1, 3][index])}>
              <CirclePlay size={20} /> View demo
            </button>
          </div>
        </div>
        <div className="hero-controls">
          <div className="slide-index" aria-label={`Slide ${index + 1} of ${slides.length}`}>
            <span>0{index + 1}</span>
            <div className="slide-ticks">
              {slides.map((item, i) => (
                <button type="button" key={item.image} aria-label={`Show slide ${i + 1}`}
                  aria-pressed={i === index} onClick={() => setIndex(i)} />
              ))}
            </div>
            <span>0{slides.length}</span>
          </div>
          <div className="slide-arrows">
            <button aria-label="Previous slide" onClick={() => move(-1)}><ArrowLeft size={21} /></button>
            <button aria-label="Next slide" onClick={() => move(1)}><ArrowRight size={21} /></button>
          </div>
        </div>
      </div>
    </section>
  );
}
