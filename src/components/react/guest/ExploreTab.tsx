import { IconChevron } from './icons';

const ITEMS = [
  {
    href: '/things-to-do',
    title: 'Things to Do',
    copy: 'Hikes, viewpoints, and day trips from the RV park.',
    image: '/images/canyon_day-mobile.webp',
    alt: 'Crooked River canyon in daylight',
  },
  {
    href: '/trails',
    title: 'Trails & Smith Rock',
    copy: 'Trailheads and the 15-minute drive to Smith Rock.',
    image: '/images/smith_rock-mobile.webp',
    alt: 'Smith Rock State Park',
  },
  {
    href: '/dining',
    title: 'Dining Nearby',
    copy: 'Local kitchens a short drive from the RV park.',
    image: '/images/gazebo_fall-mobile.webp',
    alt: 'Fall evening at the park gazebo',
  },
  {
    href: '/park-map',
    title: 'Park Map',
    copy: 'Loops, sites, and the layout of the ranch park.',
    image: '/images/rv_park_map-mobile.webp',
    alt: 'Crooked River Ranch RV Park map',
  },
  {
    href: '/area-guide',
    title: 'Area Guide',
    copy: 'Bend, Sisters, Redmond, and the high desert around you.',
    image: '/images/central_oregon-mobile.webp',
    alt: 'Central Oregon landscape',
  },
  {
    href: '/events',
    title: 'Park Events',
    copy: 'What’s on while you’re staying with us.',
    image: '/images/stars-mobile.webp',
    alt: 'Night sky over Central Oregon',
  },
] as const;

export function ExploreTab() {
  return (
    <div className="gp-stack">
      <header className="gp-tab-intro">
        <p className="gp-kicker">While you’re here</p>
        <h1>Explore</h1>
        <p>Open any card for the full guide on the park website.</p>
      </header>
      <div className="gp-explore">
        {ITEMS.map((item) => (
          <a key={item.href} className="gp-explore-card" href={item.href} target="_blank" rel="noopener noreferrer">
            <span className="gp-explore-photo">
              <img src={item.image} alt={item.alt} width="640" height="360" loading="lazy" />
            </span>
            <span className="gp-explore-body">
              <span className="gp-explore-title">{item.title}</span>
              <span className="gp-explore-copy">{item.copy}</span>
            </span>
            <IconChevron />
          </a>
        ))}
      </div>
    </div>
  );
}
