import { useEffect, useState } from 'react';
import './SystemBanner.css';

const statusDetails = {
  operational: {
    label: 'Operational',
    message: 'All systems are running normally.',
  },
  maintenance: {
    label: 'Maintenance',
    message: 'Scheduled maintenance is in progress.',
  },
  outage: {
    label: 'Outage',
    message: 'Some services are currently unavailable.',
  },
  unknown: {
    label: 'Unknown',
    message: 'System status is unavailable.',
  },
};

const clockFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
});

export default function SystemBanner({ appName, environment, status }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => window.clearInterval(timerId);
  }, []);

  const statusKey = Object.hasOwn(statusDetails, status) ? status : 'unknown';
  const { label, message } = statusDetails[statusKey];

  return (
    <section
      className={`system-banner system-banner--${statusKey}`}
      aria-label="System information"
    >
      <strong>{appName}</strong>
      <p>Environment: {environment}</p>

      <div role="status">
        <p>Status: {label}</p>
        <p>{message}</p>
      </div>

      <p>
        Local time: <time dateTime={now.toISOString()}>{clockFormat.format(now)}</time>
      </p>
    </section>
  );
}