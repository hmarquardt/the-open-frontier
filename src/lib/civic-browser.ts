import type { CivicDirectory, CivicOffice } from '../schemas/civic.ts';

export const HOUSE_LOOKUP = 'https://www.house.gov/representatives/find-your-representative';
export const SENATE_CONTACTS = 'https://www.senate.gov/senators/senators-contact.htm';
export const HOUSE_DIRECTORY = 'https://www.house.gov/representatives';
export const HOUSE_SOURCE = 'https://clerk.house.gov/xml/lists/MemberData.xml';
export const SENATE_COMMITTEES =
  'https://www.senate.gov/legislative/LIS_MEMBER/cvc_member_data.xml';
export const CONGRESSIONAL_SWITCHBOARD = '+12022243121';
const DAY_MS = 86_400_000;

export function isStale(date: string, now = Date.now()) {
  const checked = Date.parse(date);
  return !Number.isFinite(checked) || now < checked || now - checked >= 31 * DAY_MS;
}

export function officeIsStale(
  directory: CivicDirectory,
  office: CivicOffice,
  now = Date.now(),
) {
  const nextCongress = Date.UTC(2027 + (directory.congress - 119) * 2, 0, 3, 17);
  return (
    now >= nextCongress ||
    [
      directory.verifiedOn,
      office.chamber === 'house' ? directory.housePublishedOn : directory.senatePublishedOn,
    ].some((date) => isStale(date, now))
  );
}

export function deadlineStatus(date: string, now = new Date()) {
  const localDay = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
  return date < localDay ? 'passed' : date === localDay ? 'today' : 'upcoming';
}

export function channelHref(kind: CivicOffice['channels'][number]['kind'], value: string) {
  if (kind === 'phone') return 'tel:' + value;
  if (kind === 'email') return 'mailto:' + value;
  return value;
}

export function districtName(district: number) {
  return district === 0 ? 'At large' : `District ${district}`;
}

export interface DirectoryFilter {
  state: string;
  district: string;
  chamber: string;
  committee: string;
  search: string;
}

export function filterOffices(offices: CivicOffice[], filter: DirectoryFilter) {
  const search = filter.search.trim().toLowerCase();
  return offices.filter(
    (office) =>
      (!filter.state || office.state === filter.state) &&
      (!filter.chamber || office.chamber === filter.chamber) &&
      (!filter.district ||
        office.chamber === 'senate' ||
        String(office.district) === filter.district) &&
      (!filter.committee || office.committees.includes(filter.committee)) &&
      (!search || office.name.toLowerCase().includes(search)),
  );
}

export interface DraftInput {
  office: string;
  position: string;
  context: string;
  question: string;
  questions: string[][];
  length: 'brief' | 'standard' | 'detailed';
  subject: string;
}

export function buildDraft(input: DraftInput, phone = false) {
  const subject = input.subject.trim();
  const paragraphs = [phone ? 'Hello.' : `Dear ${input.office || 'office staff'},`];
  if (phone && subject) paragraphs.push(`I’m calling about ${subject}.`);
  for (const text of [input.context, input.position, input.question]) {
    if (text.trim()) paragraphs.push(text.trim());
  }
  const questions =
    input.length === 'detailed'
      ? input.questions.flat()
      : input.questions.map((topic) => topic[0] ?? '').filter(Boolean);
  paragraphs.push(...(input.length === 'brief' ? questions.slice(0, 2) : questions));
  if (paragraphs.length === 1) return '';
  paragraphs.push(phone ? 'Thank you for your time.' : 'Thank you for considering my message.');
  return paragraphs.join('\n\n');
}

export function mailDraft(address: string, subject: string, message: string) {
  return `mailto:${address}?subject=${encodeURIComponent(subject.replace(/[\r\n]+/g, ' '))}&body=${encodeURIComponent(message.replace(/\r?\n/g, '\r\n'))}`;
}
