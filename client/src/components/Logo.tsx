import { Link } from 'react-router-dom';
export default function Logo() {
  return (
    <Link className="logo" to="/">
      <img alt="" src="/favicon.svg" width="35" height="35" />
      Bookly
    </Link>
  );
}
