import type { CivicDirectory, CivicOffice, CivicSnapshot } from '../schemas/civic.ts';

export const HOUSE_LOOKUP = 'https://www.house.gov/representatives/find-your-representative';
export const SENATE_CONTACTS = 'https://www.senate.gov/senators/senators-contact.htm';
export const HOUSE_DIRECTORY = 'https://www.house.gov/representatives';
export const HOUSE_SOURCE = 'https://clerk.house.gov/xml/lists/MemberData.xml';
export const SENATE_COMMITTEES =
  'https://www.senate.gov/general/committee_assignments/assignments.htm';
export const CONGRESSIONAL_SWITCHBOARD = '+12022243121';
const DAY_MS = 86_400_000;

export function isStale(date: string, now = Date.now()) {
  const checked = Date.parse(date);
  return !Number.isFinite(checked) || now < checked || now - checked >= 31 * DAY_MS;
}

export function officeIsStale(snapshot: CivicSnapshot, office: CivicOffice, now = Date.now()) {
  const source = snapshot.sources[office.chamber];
  return (
    now < Date.parse(snapshot.effectiveFrom) ||
    now >= Date.parse(snapshot.effectiveUntil) ||
    !source ||
    isStale(source.publishedOn, now) ||
    isStale(source.verifiedOn, now)
  );
}

export function activeSnapshot(directory: CivicDirectory, now = Date.now()) {
  return directory.snapshots.find(
    (item) => now >= Date.parse(item.effectiveFrom) && now < Date.parse(item.effectiveUntil),
  );
}

export function committeesAreCurrent(
  snapshot: CivicSnapshot,
  chamber: CivicOffice['chamber'],
  now = Date.now(),
) {
  const source = snapshot.sources[chamber === 'house' ? 'house' : 'senateCommittees'];
  return source && !isStale(source.publishedOn, now) && !isStale(source.verifiedOn, now);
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
  /** Selected, reader-edited questions. Nothing is included that was not chosen. */
  questions: string[];
  length: 'brief' | 'standard' | 'detailed';
  subject: string;
  /** The reader's own framing choice. Empty means no framing is added. */
  stance?: 'support' | 'concern' | 'clarification' | 'own' | '';
  /** Bill identifier used only to name what the stance is about. */
  identifier?: string;
}

/**
 * A stance sentence is generated only when the reader selects one. It states the
 * reader's declared position and nothing else: the tool never supplies an
 * argument, a conclusion or a supporting reason.
 */
export function stanceSentence(stance: DraftInput['stance'], identifier: string) {
  if (!stance || stance === 'own' || !identifier.trim()) return '';
  const subject = identifier.trim();
  if (stance === 'support') return `I support ${subject}.`;
  if (stance === 'concern') return `I have concerns about ${subject}.`;
  return `I am asking for clarification about ${subject}.`;
}

export function buildDraft(input: DraftInput, phone = false) {
  const subject = input.subject.trim();
  const paragraphs = [phone ? 'Hello.' : `Dear ${input.office || 'office staff'},`];
  if (phone && subject) paragraphs.push(`I’m calling about ${subject}.`);
  const stance = stanceSentence(input.stance, input.identifier ?? '');
  if (stance) paragraphs.push(stance);
  for (const text of [input.context, input.position, input.question]) {
    if (text.trim()) paragraphs.push(text.trim());
  }
  const limit = input.length === 'brief' ? 2 : input.length === 'standard' ? 4 : Infinity;
  paragraphs.push(
    ...input.questions
      .map((question) => question.trim())
      .filter(Boolean)
      .slice(0, limit),
  );
  if (paragraphs.length === 1) return '';
  paragraphs.push(phone ? 'Thank you for your time.' : 'Thank you for considering my message.');
  return paragraphs.join('\n\n');
}

export function mailDraft(address: string, subject: string, message: string) {
  return `mailto:${address}?subject=${encodeURIComponent(subject.replace(/[\r\n]+/g, ' '))}&body=${encodeURIComponent(message.replace(/\r?\n/g, '\r\n'))}`;
}
