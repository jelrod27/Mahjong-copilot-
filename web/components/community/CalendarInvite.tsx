import { tzlib_get_ical_block } from 'timezones-ical-library';

export default function CalendarInvite({ code, start }: { code: string; start: string }) {
  const href = calendarLink(code, start, window.location.origin);
  if (!href) return <p role="alert">Your time zone is unavailable. Share the room link and meeting time instead.</p>;
  return (
    <a className="mt-3 inline-block underline" download="mahjong-night.ics" href={href}>
      Download weekly calendar invite
    </a>
  );
}

export function calendarLink(code: string, start: string, origin: string, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const definition = tzlib_get_ical_block(zone);
  if (!Array.isArray(definition)) return null;
  const [timezone, tzid] = definition;
  const invite = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//16-Bit Mahjong//Club//EN', timezone, 'BEGIN:VEVENT',
    'UID:' + code + '-' + start.replace(/[-:]/g, '') + '@16bitmahjong.co',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
    'DTSTART;' + tzid + ':' + start.slice(0, 16).replace(/[-:]/g, '') + '00',
    'DURATION:PT1H', 'RRULE:FREQ=WEEKLY', 'SUMMARY:16-Bit Mahjong night',
    'URL:' + origin + '/multiplayer/game/' + code, 'END:VEVENT', 'END:VCALENDAR', '',
  ];
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(invite.join('\r\n'));
}
