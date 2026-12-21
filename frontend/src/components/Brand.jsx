import { Link } from 'react-router-dom';

export default function Brand() {
  return (
    <Link to="/" className="wordmark" aria-label="IntelliCar home">
      <img src="/favicon.svg" width="42" height="31" alt="" />
      IntelliCar
    </Link>
  );
}
