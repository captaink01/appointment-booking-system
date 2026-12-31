import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Play,
  CalendarDays,
  Scissors,
  Clock3,
  Sparkles,
  Blend,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Logo from '../components/Logo';
import { useSession } from '../auth/session';
import { demo } from '../api/demo';
import { useLoad } from '../api/useLoad';
import { today, money, format } from '../lib';
import { Waiting } from '../components/Controls';
const photos = [
  ['studio', 'A barber giving a beard trim'],
  ['1585747860715-2ba37e788b70', 'Barber chairs in the studio'],
  ['1621605815971-fbc98d665033', 'Barber tools on a wooden counter'],
];
export default function Home() {
  const { explore, tour } = useSession();
  const [photo, show] = useState(0);
  const catalogue = useLoad('catalogue', async () => {
    const services = await demo.services();
    const start = today('UTC');
    for (let i = 0; i < 14 && services.length; i++) {
      const day = start.plus({ days: i });
      const slots = await demo.slots(services[0].id, day.toISODate()!);
      if (slots.length)
        return {
          services,
          next:
            (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : day.toFormat('ccc, LLL d')) +
            ', ' +
            format(slots[0], 'UTC', 'h:mm a') +
            ' UTC',
          date: day.toISODate(),
        };
    }
    return { services, next: 'Explore the calendar', date: null };
  });
  const book = (id?: number, date?: string | null) =>
    explore('CLIENT', '/book' + (id ? '?service=' + id + (date ? '&date=' + date : '') : ''));
  const data = catalogue.data;
  return (
    <>
      <Header />
      <main className="container">
        <section className="hero">
          <div className="intro">
            <div className="eyebrow">
              <span className="live-dot" />
              Barber studio · Demo
            </div>
            <h1>
              Good hair.
              <br />
              <em>Great timing.</em>
            </h1>
            <p>Find your service, choose a time and manage your next visit in one place.</p>
            <div className="row hero-actions">
              <button className="primary" onClick={() => book()}>
                Book a visit <ArrowRight />
              </button>
              <button className="tour" onClick={tour}>
                <span>
                  <Play />
                </span>
                Take a tour
              </button>
            </div>
          </div>
          <div className="gallery">
            <img src={'/' + photos[photo][0] + '.webp'} alt={photos[photo][1]} />
            {data && (
              <button
                className="next-slot row"
                onClick={() => book(data.services[0]?.id, data.date)}
              >
                <span className="tile">
                  <CalendarDays />
                </span>
                <span>
                  <small>Next available</small>
                  <strong>{data.next}</strong>
                </span>
              </button>
            )}
            <div className="arrows row">
              <button aria-label="Previous photo" onClick={() => show((photo + 2) % 3)}>
                <ArrowLeft />
              </button>
              <button aria-label="Next photo" onClick={() => show((photo + 1) % 3)}>
                <ArrowRight />
              </button>
            </div>
          </div>
        </section>
        <section className="home-section" id="services">
          <div className="row split">
            <h2>Our services</h2>
            <button className="link" onClick={() => book()}>
              View availability <ArrowUpRight />
            </button>
          </div>
          {data ? (
            <div className="services">
              {data.services.map((s, i) => {
                const Icon = [Scissors, Blend, Sparkles][i % 3];
                return (
                  <button
                    key={s.id}
                    className={'service-card color' + (i % 3)}
                    onClick={() => book(s.id)}
                  >
                    <span className="row split">
                      <span className="tile">
                        <Icon />
                      </span>
                      <ArrowUpRight />
                    </span>
                    <strong>{s.name}</strong>
                    <span className="row service-bottom">
                      <Clock3 />
                      {s.duration} min <b>{money(s.price)}</b>
                    </span>
                  </button>
                );
              })}
              {!data.services.length && (
                <p>All sample services are archived. Reset the demo to restore them.</p>
              )}
            </div>
          ) : (
            <Waiting {...catalogue} />
          )}
        </section>
        <section className="home-section" id="how">
          <h2>How it works</h2>
          <div className="services">
            {[
              ['Select a service', 'Explore the sample studio or log in for real appointments.'],
              ['Request a time', 'Choose an available slot. The studio reviews your request.'],
              ['Manage your visit', 'Track the status, reschedule or cancel from My appointments.'],
            ].map(([title, copy], i) => (
              <article key={title}>
                <small>0{i + 1}</small>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="row split container">
        <Logo />
        <span>Sample studio · Demo changes stay in this browser</span>
        {!import.meta.env.DEMO_ONLY && <Link to="/register">Create account</Link>}
      </footer>
    </>
  );
}
