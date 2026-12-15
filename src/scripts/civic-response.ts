import snapshots from '../data/civic/directory.json';
import {
  activeSnapshot,
  buildDraft,
  channelHref,
  committeesAreCurrent,
  districtName,
  filterOffices,
  HOUSE_DIRECTORY,
  HOUSE_SOURCE,
  isStale,
  mailDraft,
  officeIsStale,
  SENATE_CONTACTS,
  SENATE_COMMITTEES,
} from '../lib/civic-browser.ts';
import { congressStart, currentCongress } from '../lib/congress.ts';
import type { DraftInput } from '../lib/civic-browser.ts';
import type { CivicBillView } from '../lib/civic-context.ts';
import type { CivicDirectory, CivicOffice } from '../schemas/civic.ts';

/**
 * Civic Response browser behaviour.
 *
 * Two jobs, in the order a reader meets them:
 *   1. find the reader's own offices from a state and a confirmed district, and
 *   2. carry the bill they arrived with into an editable correspondence draft.
 *
 * Constraints that must survive any refactor here: no address, ZIP code or
 * geolocation; only state and district may be stored, and only on request; no
 * composer value is written to storage; building, editing, copying and
 * downloading issue no network requests; only a current, dated roster row can
 * become a recipient; and a congressional rollover invalidates the selection.
 */

interface BillIndex {
  bills: CivicBillView[];
}
interface TopicIndexEntry {
  id: string;
  title: string;
  questions: string[];
}

const directory = snapshots as CivicDirectory;
const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const readIndex = <T>(id: string, fallback: T): T => {
  const data = document.getElementById(id);
  if (!data?.textContent) return fallback;
  try {
    return JSON.parse(data.textContent) as T;
  } catch {
    return fallback;
  }
};

const billIndex = readIndex<BillIndex>('civic-bill-index', { bills: [] });
const topicIndex = readIndex<{ topics: TopicIndexEntry[] }>('civic-topic-index', {
  topics: [],
});
const searchParams = new URLSearchParams(location.search);
const requestedBill = searchParams.get('bill') ?? searchParams.get('policy') ?? '';
const activeBill = billIndex.bills.find((bill) => bill.id === requestedBill);
const topicById = (id: string) => topicIndex.topics.find((topic) => topic.id === id);

const state = element<HTMLSelectElement>('civic-state');
const district = element<HTMLSelectElement>('civic-district');
const chamber = element<HTMLSelectElement>('civic-chamber');
const committee = element<HTMLSelectElement>('civic-committee');
const search = element<HTMLInputElement>('civic-search');
const remember = element<HTMLInputElement>('civic-remember');
const results = element<HTMLUListElement>('civic-results');
const more = element<HTMLButtonElement>('civic-more');
const resultsStatus = element('civic-results-status');
const directoryStatus = element('civic-directory-status');
const directorySources = element('civic-directory-sources');
const storageStatus = element('civic-storage');
const draftStatus = element('civic-draft-status');
const contextStatus = element('civic-context-status');
const recipientName = element('civic-recipient');
const subject = element<HTMLInputElement>('civic-subject');
const position = element<HTMLTextAreaElement>('civic-position');
const personalContext = element<HTMLTextAreaElement>('civic-context');
const ownQuestion = element<HTMLTextAreaElement>('civic-question');
const lengthSelect = element<HTMLSelectElement>('civic-length');
const message = element<HTMLTextAreaElement>('civic-message');
const formLink = element<HTMLAnchorElement>('civic-form');
const phoneLink = element<HTMLAnchorElement>('civic-call');
const emailButton = element<HTMLButtonElement>('civic-email');
const questionContainer = element('civic-question-groups');
const topicInputs = [...document.querySelectorAll<HTMLInputElement>('[data-civic-topic]')];
const preferenceKey = 'tof.civic.directory.v1';
const step = 12;
let shown = step;
let browseAll = false;
let recipient: CivicOffice | undefined;
let term = currentCongress();
let snapshot = activeSnapshot(directory);
let timer: ReturnType<typeof setTimeout>;

/* ------------------------------------------------------------------ helpers */

function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const created = document.createElement(tag);
  if (className) created.className = className;
  if (text !== undefined) created.textContent = text;
  return created;
}

function addLink(parent: HTMLElement, url: string, label: string, primary = false) {
  const link = document.createElement('a');
  link.href = url;
  link.textContent = label;
  link.rel = 'noopener noreferrer';
  if (primary) link.className = 'civic-button';
  parent.append(link);
  return link;
}

/** A source citation: the evidence id and the document it points at. */
function addSource(parent: HTMLElement, source: { id: string; title: string; url: string }) {
  addLink(parent, source.url, `${source.id} · ${source.title}`);
}

/* -------------------------------------------------------------- jurisdiction */

const FEDERAL_SUMMARY = 'Federal offices: find your senators and representative';
const FEDERAL_SEPARATE_SUMMARY =
  'Federal directory — a separate resource (not your state legislature)';
const LOOKUP_LEDE =
  'Choose your state and your confirmed House district to see your two U.S. senators and your representative. We never ask for a street address or ZIP code, and no location data is read from your device.';

/**
 * Which recipient path this page presents.
 *
 * A state bill routes to the verified state lookup first; the congressional
 * directory stays available as a separately identified resource and never offers
 * itself as the recipient selector for state legislation.
 */
function federalModeFor(bill?: CivicBillView) {
  return !bill || bill.recipientMode === 'federal_legislature';
}

function renderJurisdiction(bill?: CivicBillView) {
  const box = element('civic-state-context');
  const title = element('civic-state-context-title');
  const note = element('civic-state-context-note');
  const list = element<HTMLUListElement>('civic-state-channels');
  const federal = element<HTMLDetailsElement>('civic-federal');
  const federalSummary = element('civic-federal-summary');
  const federalNote = element('civic-federal-note');
  const lede = element('civic-lookup-lede');
  const stateCompose = element('civic-state-compose');
  list.replaceChildren();

  if (federalModeFor(bill)) {
    // Federal legislation/proposal or no policy: the congressional directory is the primary path.
    box.hidden = true;
    federal.open = true;
    federalSummary.textContent = FEDERAL_SUMMARY;
    federalNote.hidden = true;
    federalNote.textContent = '';
    lede.textContent = LOOKUP_LEDE;
    if (bill && bill.channels.length > 0) {
      box.hidden = false;
      title.textContent = `${bill.jurisdictionName}: verified contact directories`;
      note.textContent = bill.engagementGuidance;
      for (const channel of bill.channels) {
        const item = document.createElement('li');
        item.dataset.civicChannelChecked = channel.verifiedOn;
        const link = addLink(item, channelHref(channel.kind, channel.value), channel.label);
        link.rel = 'noopener noreferrer external';
        item.append(` · ${channel.office} · checked ${channel.verifiedOn} · `);
        addSource(item, channel.source);
        list.append(item);
      }
      stateCompose.textContent =
        bill.actionKind === 'unnumbered_legislative_proposal'
          ? 'Prepare a message about this proposal'
          : 'Prepare a message about this bill';
    }
    return;
  }

  const policy = bill!;
  box.hidden = false;
  federal.open = false;
  federalSummary.textContent = FEDERAL_SEPARATE_SUMMARY;
  federalNote.hidden = false;

  if (policy.recipientMode === 'state_legislature') {
    const isBill = policy.actionKind === 'numbered_legislation';
    federalNote.textContent = isBill
      ? `This bill is ${policy.jurisdictionName} legislation. Federal offices are not the recipients for it. This directory is our general congressional resource if you also want to contact federal representatives.`
      : `This policy belongs to ${policy.jurisdictionName} state context, not federal Congress. This directory is kept as a separate federal resource.`;
    lede.textContent = isBill
      ? `This bill is state legislation. Your state legislators are the recipients; the federal directory below is a separate resource.`
      : policy.engagementGuidance;
    stateCompose.textContent = isBill
      ? 'Prepare a message about this bill'
      : 'Prepare a message to state representatives';
    stateCompose.hidden = !policy.supportsComposer;

    title.textContent = `${policy.jurisdictionName}: official lookup`;
    if (policy.channels.length > 0) {
      note.textContent = isBill
        ? `The verified official lookup for ${policy.jurisdictionName}, with the date we checked it and the evidence record behind it. It applies to every ${policy.jurisdictionName} bill we track.`
        : policy.engagementGuidance;
      for (const channel of policy.channels) {
        const item = document.createElement('li');
        item.dataset.civicChannelChecked = channel.verifiedOn;
        const link = addLink(item, channelHref(channel.kind, channel.value), channel.label);
        link.rel = 'noopener noreferrer external';
        item.append(` · ${channel.office} · checked ${channel.verifiedOn} · `);
        addSource(item, channel.source);
        list.append(item);
      }
      return;
    }

    note.textContent = `No official state lookup is recorded for ${policy.jurisdictionName} yet. We do not substitute an unverified link; use the state legislature's own site to confirm your state representatives. You can still write and copy your message below without selecting a federal office.`;
    return;
  }

  // Executive order, agency consultation, regulatory proceeding, or other non-congressional action.
  federalNote.textContent = `This ${policy.actionCategoryLabel.toLowerCase()} is distinct from federal legislation before Congress. The congressional directory below is separate.`;
  lede.textContent = policy.engagementGuidance;
  title.textContent = `${policy.jurisdictionName}: ${policy.actionCategoryLabel.toLowerCase()} channels`;
  stateCompose.textContent =
    policy.actionKind === 'agency_consultation'
      ? 'Prepare a comment draft'
      : 'Prepare a message';
  stateCompose.hidden = !policy.supportsComposer;

  if (policy.channels.length > 0) {
    note.textContent = policy.engagementGuidance;
    for (const channel of policy.channels) {
      const item = document.createElement('li');
      item.dataset.civicChannelChecked = channel.verifiedOn;
      const link = addLink(item, channelHref(channel.kind, channel.value), channel.label);
      link.rel = 'noopener noreferrer external';
      item.append(` · ${channel.office} · checked ${channel.verifiedOn} · `);
      addSource(item, channel.source);
      list.append(item);
    }
  } else {
    note.textContent =
      policy.engagementGuidance +
      ' No verified direct contact channel or public-comment submission link is recorded.';
  }
}

/* ------------------------------------------------------- recipient discovery */

function fillDistricts(preferred = '') {
  const known = (
    snapshot ? [...snapshot.offices, ...snapshot.vacancies, ...snapshot.pendingOffices] : []
  )
    .filter((office) => office.state === state.value && office.district !== undefined)
    .map((office) => office.district!);
  district.replaceChildren(
    new Option(
      state.value ? 'All districts in this state' : 'Select a state or territory first',
      '',
    ),
  );
  for (const number of [...new Set(known)].sort((a, b) => a - b)) {
    district.add(new Option(districtName(number), String(number)));
  }
  district.disabled = !state.value || !known.length;
  if (known.some((number) => String(number) === preferred)) district.value = preferred;
}

function savePreference() {
  try {
    if (remember.checked && state.value) {
      localStorage.setItem(
        preferenceKey,
        JSON.stringify({ state: state.value, district: district.value }),
      );
    } else {
      localStorage.removeItem(preferenceKey);
    }
    storageStatus.textContent = '';
  } catch {
    storageStatus.textContent =
      'This browser could not save your district preference. You can still use the directory.';
    remember.checked = false;
  }
}

function currentChannels(office: CivicOffice) {
  return !snapshot || !snapshot.offices.includes(office) || officeIsStale(snapshot, office)
    ? []
    : office.channels.filter((channel) => !isStale(channel.verifiedOn));
}

function updateRecipient(office: CivicOffice) {
  if (checkTerm()) return;
  recipient = office;
  recipientName.textContent = office.name;
  const channels = currentChannels(office);
  const official =
    channels.find((channel) => channel.kind === 'contact') ??
    channels.find((channel) => channel.kind === 'website');
  const phone = channels.find((channel) => channel.kind === 'phone');
  formLink.href =
    official?.value ?? (office.chamber === 'house' ? HOUSE_DIRECTORY : SENATE_CONTACTS);
  formLink.textContent =
    official?.kind === 'contact'
      ? 'Open official contact page'
      : official
        ? 'Open office website'
        : 'Open official office directory';
  formLink.hidden = false;
  phoneLink.hidden = !phone;
  if (phone) phoneLink.href = channelHref('phone', phone.value);
  else phoneLink.removeAttribute('href');
  emailButton.hidden = !channels.some((channel) => channel.kind === 'email');
  draftStatus.textContent = `Office selected: ${office.name}.`;
  subject.focus();
}

function clearRecipient() {
  if (!recipient) return;
  recipient = undefined;
  recipientName.textContent = 'No office selected';
  for (const control of [formLink, phoneLink, emailButton]) control.hidden = true;
  formLink.href = HOUSE_DIRECTORY;
  phoneLink.removeAttribute('href');
  draftStatus.textContent =
    'Congress has changed. Choose a current office before contacting it.';
}

function refreshSources() {
  directorySources.textContent = `${term}th Congress`;
  const sources = [
    ['House roster', HOUSE_SOURCE, snapshot?.sources.house],
    ['Senate contacts', SENATE_CONTACTS, snapshot?.sources.senate],
    ['Senate assignments', SENATE_COMMITTEES, snapshot?.sources.senateCommittees],
  ] as const;
  for (const [label, url, source] of sources) {
    directorySources.append(' · ');
    addLink(directorySources, url, label);
    if (source)
      directorySources.append(` ${source.publishedOn} · checked ${source.verifiedOn}`);
  }
  const notices = [];
  if (!snapshot?.sources.house)
    notices.push('The incoming House roster has not been verified.');
  if (!snapshot?.sources.senate)
    notices.push('The incoming Senate roster has not been verified.');
  if (snapshot?.pendingOffices.length)
    notices.push('Some incoming seats are awaiting official confirmation.');
  if (snapshot?.sources.senate && !committeesAreCurrent(snapshot, 'senate'))
    notices.push('Current Senate committee assignments are unavailable.');
  if (notices.length) notices.push('Use the official chamber links for current information.');
  directoryStatus.textContent = notices.join(' ');

  const selected = committee.value;
  const committees = (snapshot?.committees ?? [])
    .filter((item) => snapshot && committeesAreCurrent(snapshot, item.chamber))
    .sort((a, b) => a.name.localeCompare(b.name));
  committee.replaceChildren(new Option('All committees', ''));
  for (const item of committees) {
    committee.add(
      new Option(`${item.chamber === 'house' ? 'House' : 'Senate'} · ${item.name}`, item.id),
    );
  }
  if (committees.some((item) => item.id === selected)) committee.value = selected;
  committee.disabled = committees.length === 0;
}

function checkTerm() {
  const current = currentCongress();
  if (term === current) return false;
  term = current;
  snapshot = activeSnapshot(directory);
  clearRecipient();
  fillDistricts(district.value);
  refreshSources();
  renderDirectory();
  return true;
}

function checkClock() {
  checkTerm();
  clearTimeout(timer);
  timer = setTimeout(checkClock, Math.min(congressStart(term + 1) - Date.now(), 2_147_000_000));
}

function officeCard(office: CivicOffice, level: 3 | 4, allowRecipient = true) {
  const roster = snapshot!;
  const stale = officeIsStale(roster, office);
  const card = document.createElement('li');
  const heading = document.createElement(`h${level}`) as HTMLHeadingElement;
  heading.textContent = office.name;
  const label = document.createElement('p');
  label.className = 'civic-meta';
  label.textContent = `${directory.states[office.state]} · ${office.district === undefined ? 'U.S. Senate' : 'U.S. House · ' + districtName(office.district)}`;
  card.append(heading, label);
  const channels = currentChannels(office);
  if (stale || !channels.length) {
    const notice = document.createElement('p');
    notice.textContent = stale
      ? 'This roster may be out of date. Confirm the current office on the chamber website.'
      : 'No current contact details are listed. Use the official chamber directory.';
    card.append(notice);
  }
  const actions = document.createElement('div');
  actions.className = 'civic-actions';
  const contact = channels.find((item) => item.kind === 'contact');
  const website = channels.find((item) => item.kind === 'website');
  const phone = channels.find((item) => item.kind === 'phone');
  if (contact) addLink(actions, contact.value, 'Official contact page', true);
  if (website) addLink(actions, website.value, 'Office website', true);
  if (!contact && !website && phone) {
    const note = document.createElement('p');
    note.textContent =
      'A contact form is not listed. Use the office number or the official chamber directory.';
    card.append(note);
  }
  if (!contact && !website)
    addLink(
      actions,
      office.chamber === 'house' ? HOUSE_DIRECTORY : SENATE_CONTACTS,
      'Official chamber directory',
      true,
    );
  if (phone)
    addLink(
      actions,
      channelHref('phone', phone.value),
      phone.value.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3'),
      true,
    );
  const choose = document.createElement('button');
  choose.className = 'civic-button';
  choose.type = 'button';
  choose.textContent = 'Use in composer';
  if (allowRecipient) {
    choose.addEventListener('click', () => updateRecipient(office));
    actions.append(choose);
  } else {
    const note = document.createElement('p');
    note.className = 'civic-meta';
    note.textContent =
      'This bill is state legislation, so a federal office is not its recipient. The official link above is for reference.';
    card.append(note);
  }
  card.append(actions);
  if (office.address && !stale) {
    const postal = document.createElement('p');
    postal.className = 'civic-meta';
    postal.textContent = 'Washington office · ' + office.address;
    card.append(postal);
  }
  const sources = document.createElement('p');
  sources.className = 'civic-meta';
  addLink(sources, office.source, 'Roster source');
  sources.append(` · Retrieved ${roster.sources[office.chamber]!.verifiedOn}`);
  for (const channel of [contact, website, phone]) {
    if (!channel) continue;
    sources.append(' · ');
    addLink(
      sources,
      channel.source,
      `${{ contact: 'Contact', website: 'Website', phone: 'Phone' }[channel.kind as 'contact' | 'website' | 'phone']} source`,
    );
    sources.append(' ' + channel.verifiedOn);
  }
  card.append(sources);
  return card;
}

function officeList(label: string) {
  const list = document.createElement('ul');
  list.className = 'civic-offices';
  list.setAttribute('aria-label', label);
  return list;
}

function renderDirectory(reset = true) {
  if (checkTerm()) return;
  if (reset) {
    shown = step;
    results.replaceChildren();
  }
  const filter = {
    state: state.value,
    district: district.value,
    chamber: chamber.value,
    committee: committee.value,
    search: search.value.trim(),
  };
  more.hidden = true;
  const allowRecipient = federalModeFor(activeBill);
  if (!browseAll && !Object.values(filter).some(Boolean)) {
    resultsStatus.textContent =
      'Choose your state and confirmed district to see your senators and representative, or open the advanced filters to browse.';
    return;
  }
  const offices = filterOffices(snapshot?.offices ?? [], filter);
  const vacant =
    filter.district &&
    filter.chamber !== 'senate' &&
    snapshot?.vacancies.some(
      (seat) => seat.state === filter.state && String(seat.district) === filter.district,
    );
  const vacancyNote = vacant
    ? ' The snapshot lists this House seat as vacant. Check the official House directory.'
    : '';
  const hint =
    filter.state && !filter.district
      ? ' Choose a district to narrow this to your own representative.'
      : '';

  if (filter.state && filter.district && !browseAll) {
    const senate = offices.filter((office) => office.chamber === 'senate');
    const house = offices.filter((office) => office.chamber === 'house');
    resultsStatus.textContent = `${senate.length} ${senate.length === 1 ? 'senator' : 'senators'} and ${house.length} ${house.length === 1 ? 'representative' : 'representatives'} for ${directory.states[filter.state] ?? filter.state}.${vacancyNote}`;
    for (const [label, list] of [
      ['Your U.S. senators', senate],
      ['Your U.S. representative', house],
    ] as const) {
      if (!list.length) continue;
      results.append(node('h3', 'civic-group-heading', label));
      const group = officeList(label);
      for (const office of list) group.append(officeCard(office, 4, allowRecipient));
      results.append(group);
    }
    return;
  }

  resultsStatus.textContent =
    (offices.length
      ? `Showing ${Math.min(shown, offices.length)} of ${offices.length} ${offices.length === 1 ? 'office' : 'offices'}.`
      : 'No verified offices match these filters. Use the official chamber links for current information.') +
    hint +
    vacancyNote;
  const list = results.querySelector('ul') ?? officeList('Matching offices');
  if (!list.isConnected) results.append(list);
  const previouslyShown = list.children.length;
  list.append(
    ...offices
      .slice(previouslyShown, shown)
      .map((office) => officeCard(office, 3, allowRecipient)),
  );
  more.hidden = shown >= offices.length;
  if (!reset)
    (list.children.item(previouslyShown)?.querySelector('a') as HTMLElement | null)?.focus();
}

/* ---------------------------------------------------------- bill context ---- */

function questionGroup(topic: { id: string; title: string; questions: string[] }) {
  const group = document.createElement('fieldset');
  group.className = 'civic-question-group';
  group.dataset.topic = topic.id;
  const legend = document.createElement('legend');
  legend.textContent = topic.title;
  group.append(legend);
  topic.questions.forEach((question, index) => {
    const row = document.createElement('div');
    row.className = 'civic-question';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `civic-q-${topic.id}-${index}`;
    checkbox.dataset.civicQuestion = '';
    checkbox.dataset.topic = topic.id;
    checkbox.setAttribute(
      'aria-label',
      `Include question ${index + 1} about ${topic.title} in my message`,
    );
    const label = document.createElement('label');
    label.className = 'civic-question__check';
    label.htmlFor = checkbox.id;
    label.textContent = 'Include';
    const text = document.createElement('textarea');
    text.rows = 3;
    text.value = question;
    text.maxLength = 300;
    text.dataset.civicQuestionText = '';
    text.setAttribute(
      'aria-label',
      `Suggested question ${index + 1} about ${topic.title}, editable`,
    );
    row.append(checkbox, label, text);
    group.append(row);
  });
  return group;
}

function renderBillContext(bill: CivicBillView) {
  contextStatus.textContent = '';
  const box = element('civic-bill-context');
  box.hidden = false;
  element('civic-bill-identifier').textContent = bill.identifier;
  element('civic-bill-meta').textContent = bill.session
    ? `${bill.jurisdictionName} · Session ${bill.session} · ${bill.billNumber}`
    : `${bill.jurisdictionName} · ${bill.actionCategoryLabel}`;
  element('civic-bill-status').textContent = bill.statusText;
  const lifecycle = element('civic-bill-lifecycle');
  lifecycle.textContent = bill.lifecycleMessage ?? bill.engagementGuidance;
  lifecycle.hidden = !bill.lifecycleMessage && bill.actionKind === 'numbered_legislation';
  if (bill.congressional) {
    box.dataset.civicCongress = String(bill.congressional.congress);
    box.dataset.civicProceeding = bill.congressional.state;
    if (bill.congressional.endsAt) box.dataset.civicEndsAt = bill.congressional.endsAt;
    box.dataset.civicVerified = bill.verifiedOn;
    lifecycle.dataset.civicProceedingStatus = '';
  }
  element('civic-bill-freshness').textContent =
    bill.contextSource === 'editorial'
      ? `Civic metadata verified ${bill.verifiedOn}; the official record was last verified ${bill.lastVerified}.` +
        (isStale(bill.verifiedOn)
          ? ' This status is dated. Check the official record before relying on it.'
          : '')
      : `No article has recorded Civic Response metadata for this bill yet, so this view comes from the tracker record alone, last verified ${bill.lastVerified}.`;

  const stateMode = !federalModeFor(bill);
  if (stateMode) {
    recipientName.textContent =
      bill.recipientMode === 'state_legislature'
        ? 'Your state legislators'
        : bill.jurisdictionName;
    const note = element('civic-recipient-note');
    note.hidden = false;
    note.textContent =
      bill.actionKind === 'numbered_legislation'
        ? `${bill.jurisdictionName} bill. Choose your own state legislators at the official lookup above; no federal office is needed to prepare, copy or edit this message.`
        : bill.engagementGuidance;
  }

  const record = element<HTMLAnchorElement>('civic-bill-record');
  record.href = bill.officialRecord.url;
  record.textContent = bill.officialRecord.label;
  record.rel = 'noopener noreferrer external';
  record.hidden = false;

  const provisions = element<HTMLUListElement>('civic-bill-provisions');
  provisions.replaceChildren();
  for (const provision of bill.provisions) {
    const item = document.createElement('li');
    item.append(provision.text, ' ');
    for (const source of provision.sources) {
      addSource(item, source);
      item.append(' ');
    }
    provisions.append(item);
  }

  const coverage = element('civic-bill-coverage');
  coverage.replaceChildren();
  if (bill.coverage.length > 0) {
    coverage.append(node('strong', undefined, 'Related coverage: '));
    bill.coverage.forEach((item, index) => {
      if (index > 0) coverage.append(' · ');
      addLink(coverage, item.href, item.title);
    });
  }
  coverage.hidden = bill.coverage.length === 0;

  const topics = element('civic-bill-topics');
  topics.replaceChildren();
  if (bill.topics.length === 0) {
    topics.append(
      node(
        'p',
        'civic-meta',
        'No evidence-linked policy topics are recorded for this bill yet. We do not invent them: you can still write your own message, and the policy library below shows topics we do have evidence for.',
      ),
    );
  }
  for (const topic of bill.topics) {
    const card = document.createElement('article');
    card.className = 'civic-topic-card';
    card.dataset.topic = topic.id;
    const heading = document.createElement('h4');
    heading.textContent = topic.title;
    card.append(heading, node('p', 'civic-topic-card__explanation', topic.explanation));
    const factsHeading = node('p', 'civic-meta');
    const factsLabel = document.createElement('strong');
    factsLabel.textContent = 'What the evidence shows';
    factsHeading.append(factsLabel);
    card.append(factsHeading);
    const facts = document.createElement('ul');
    facts.className = 'civic-facts';
    for (const fact of topic.facts) {
      const item = document.createElement('li');
      item.append(fact.text, ' ');
      for (const source of fact.sources) {
        addSource(item, source);
        item.append(' ');
      }
      facts.append(item);
    }
    card.append(facts);
    card.append(node('p', 'civic-meta', `Limitations: ${topic.limitations}`));
    card.append(questionGroup(topic));
    topics.append(card);
  }

  // The lifecycle script owns staleness and rollover for the panel; let it see the
  // DOM this renderer just created.
  window.dispatchEvent(new Event('pageshow'));
}

/* ------------------------------------------------------- question selection */

const topicGroups = new Map<string, HTMLElement>();

/** Checked topics get their questions rendered once, unchecked ones lose them. */
function syncTopicQuestions() {
  for (const input of topicInputs) {
    const existing = topicGroups.get(input.value);
    if (input.checked && !existing) {
      const topic = topicById(input.value);
      if (!topic) continue;
      const group = questionGroup(topic);
      topicGroups.set(input.value, group);
      questionContainer.append(group);
    } else if (!input.checked && existing) {
      existing.remove();
      topicGroups.delete(input.value);
    }
  }
}

function selectedQuestions() {
  return [...document.querySelectorAll<HTMLInputElement>('[data-civic-question]:checked')]
    .map(
      (checkbox) =>
        checkbox
          .closest('.civic-question')
          ?.querySelector<HTMLInputElement>('[data-civic-question-text]')?.value ?? '',
    )
    .filter((text) => text.trim().length > 0);
}

function selectedStance() {
  return (document.querySelector<HTMLInputElement>('input[name="civic-stance"]:checked')
    ?.value ?? '') as DraftInput['stance'];
}

function createDraft(phone = false) {
  checkTerm();
  const input: DraftInput = {
    subject: subject.value,
    office:
      recipient?.name ??
      (activeBill && !federalModeFor(activeBill)
        ? activeBill.recipientMode === 'state_legislature'
          ? 'state legislator'
          : activeBill.jurisdictionName
        : ''),
    context: personalContext.value,
    position: position.value,
    question: ownQuestion.value,
    questions: selectedQuestions(),
    length: lengthSelect.value as DraftInput['length'],
    stance: selectedStance(),
    identifier: activeBill?.identifier ?? '',
  };
  const result = buildDraft(input, phone);
  if (!result) {
    draftStatus.textContent =
      'Add your own text, choose how you want to begin, or tick at least one question to build a draft.';
    return;
  }
  message.value = result;
  draftStatus.textContent = phone
    ? 'Phone script ready to edit or copy.'
    : 'Message ready to edit or copy.';
  message.focus();
}

/* ---------------------------------------------------------------- start-up */

try {
  const raw = localStorage.getItem(preferenceKey);
  if (raw) {
    const saved = JSON.parse(raw) as { state?: string; district?: string };
    if (saved.state && Object.hasOwn(directory.states, saved.state)) {
      state.value = saved.state;
      remember.checked = true;
      fillDistricts(saved.district);
    }
  }
} catch {
  storageStatus.textContent =
    'Saved preferences are unavailable. You can still use the directory.';
}
if (!state.value) fillDistricts();
refreshSources();
renderDirectory();

if (activeBill) {
  renderBillContext(activeBill);
  renderJurisdiction(activeBill);
  if (!subject.value) subject.value = activeBill.identifier.slice(0, 160);
} else if (requestedBill) {
  contextStatus.textContent = `No tracked bill or policy has the identifier “${requestedBill.slice(0, 60)}”. Choose a tracked item from the Legislation Tracker, or write a message without one.`;
}

state.addEventListener('change', () => {
  browseAll = false;
  fillDistricts();
  savePreference();
  renderDirectory();
});
district.addEventListener('change', () => {
  savePreference();
  renderDirectory();
});
remember.addEventListener('change', savePreference);
chamber.addEventListener('change', () => {
  browseAll = false;
  renderDirectory();
});
committee.addEventListener('change', () => {
  browseAll = false;
  renderDirectory();
});
search.addEventListener('input', () => {
  browseAll = false;
  renderDirectory();
});
more.addEventListener('click', () => {
  shown += step;
  renderDirectory(false);
});
element('civic-all').addEventListener('click', () => {
  browseAll = true;
  state.value = '';
  fillDistricts();
  savePreference();
  chamber.value = '';
  committee.value = '';
  search.value = '';
  renderDirectory();
});
for (const topic of topicInputs) topic.addEventListener('change', syncTopicQuestions);
for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-add-topic]')) {
  link.addEventListener('click', () => {
    const input = topicInputs.find((item) => item.value === link.dataset.addTopic);
    if (input && !input.checked) {
      input.checked = true;
      syncTopicQuestions();
    }
  });
}

element('civic-build').addEventListener('click', () => createDraft());
element('civic-phone').addEventListener('click', () => createDraft(true));
element('civic-copy').addEventListener('click', async () => {
  if (!message.value.trim()) {
    draftStatus.textContent = 'Write or build a draft first.';
    return;
  }
  try {
    await navigator.clipboard.writeText(message.value);
    draftStatus.textContent = 'Text copied.';
  } catch {
    message.focus();
    message.select();
    draftStatus.textContent =
      'Clipboard access is unavailable. Use your device’s copy command.';
  }
});
element('civic-download').addEventListener('click', () => {
  if (!message.value.trim()) {
    draftStatus.textContent = 'Write or build a draft first.';
    return;
  }
  const text = [subject.value.trim() ? 'Subject: ' + subject.value.trim() : '', message.value]
    .filter(Boolean)
    .join('\n\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'civic-response.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
emailButton.addEventListener('click', () => {
  if (checkTerm()) return;
  const address =
    recipient && currentChannels(recipient).find((channel) => channel.kind === 'email');
  if (address && message.value.trim())
    location.href = mailDraft(address.value, subject.value, message.value);
  else
    draftStatus.textContent = 'An official constituent email address and a draft are required.';
});

document.querySelector<HTMLElement>('[data-civic-composer]')!.hidden = false;
checkClock();
window.addEventListener('pageshow', checkClock);
document.addEventListener('visibilitychange', checkClock);
document.addEventListener(
  'click',
  (event) => {
    // Recheck before a contact action can follow a link from a suspended tab.
    if (
      checkTerm() &&
      event.target instanceof HTMLElement &&
      event.target.closest('#civic-results, #civic-form, #civic-call, #civic-email')
    ) {
      event.preventDefault();
      event.stopPropagation();
    }
  },
  true,
);

const openTopic = () => {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
};
window.addEventListener('hashchange', openTopic);
openTopic();
