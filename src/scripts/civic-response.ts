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
import type { CivicDirectory, CivicOffice } from '../schemas/civic.ts';

// The server component validates this same checked-in snapshot at build time.
const directory = snapshots as CivicDirectory;
const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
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
const recipientName = element('civic-recipient');
const subject = element<HTMLInputElement>('civic-subject');
const message = element<HTMLTextAreaElement>('civic-message');
const formLink = element<HTMLAnchorElement>('civic-form');
const phoneLink = element<HTMLAnchorElement>('civic-call');
const emailButton = element<HTMLButtonElement>('civic-email');
const topicInputs = [...document.querySelectorAll<HTMLInputElement>('[data-civic-topic]')];
const preferenceKey = 'tof.civic.directory.v1';
const step = 12;
let shown = step;
let recipient: CivicOffice | undefined;
let term = currentCongress();
let snapshot = activeSnapshot(directory);
let timer: ReturnType<typeof setTimeout>;

function fillDistricts(preferred = '') {
  const known = (
    snapshot ? [...snapshot.offices, ...snapshot.vacancies, ...snapshot.pendingOffices] : []
  )
    .filter((office) => office.state === state.value && office.district !== undefined)
    .map((office) => office.district!);
  district.replaceChildren(
    new Option(state.value ? 'All districts' : 'Select a state or territory first', ''),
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

function addLink(parent: HTMLElement, url: string, label: string, primary = false) {
  const link = document.createElement('a');
  link.href = url;
  link.textContent = label;
  link.rel = 'noopener noreferrer';
  if (primary) link.className = 'civic-button';
  parent.append(link);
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

function officeCard(office: CivicOffice) {
  const roster = snapshot!;
  const stale = officeIsStale(roster, office);
  const card = document.createElement('li');
  const heading = document.createElement('h3');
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
  choose.addEventListener('click', () => updateRecipient(office));
  actions.append(choose);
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
  if (!Object.values(filter).some(Boolean)) {
    resultsStatus.textContent = 'Choose a filter to browse offices.';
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
  resultsStatus.textContent =
    (offices.length
      ? `Showing ${Math.min(shown, offices.length)} of ${offices.length} ${offices.length === 1 ? 'office' : 'offices'}.`
      : 'No verified offices match these filters. Use the official chamber links for current information.') +
    vacancyNote;
  const previouslyShown = results.children.length;
  results.append(...offices.slice(previouslyShown, shown).map(officeCard));
  more.hidden = shown >= offices.length;
  if (!reset)
    (results.children.item(previouslyShown)?.querySelector('a') as HTMLElement | null)?.focus();
}

function updateTopicCount() {
  element('civic-topic-count').textContent =
    `· ${topicInputs.filter((item) => item.checked).length} selected`;
}

function createDraft(phone = false) {
  checkTerm();
  const input: DraftInput = {
    subject: subject.value,
    office: recipient?.name ?? '',
    context: element<HTMLTextAreaElement>('civic-context').value,
    position: element<HTMLTextAreaElement>('civic-position').value,
    question: element<HTMLTextAreaElement>('civic-question').value,
    questions: topicInputs
      .filter((item) => item.checked)
      .map((item) => JSON.parse(item.dataset.questions ?? '[]')),
    length: element<HTMLSelectElement>('civic-length').value as DraftInput['length'],
  };
  const result = buildDraft(input, phone);
  if (!result) {
    draftStatus.textContent =
      'Add your own text or choose at least one topic to build a draft.';
    return;
  }
  message.value = result;
  draftStatus.textContent = phone
    ? 'Phone script ready to edit or copy.'
    : 'Message ready to edit or copy.';
  message.focus();
}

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
state.addEventListener('change', () => {
  fillDistricts();
  savePreference();
  renderDirectory();
});
district.addEventListener('change', () => {
  savePreference();
  renderDirectory();
});
remember.addEventListener('change', savePreference);
chamber.addEventListener('change', () => renderDirectory());
committee.addEventListener('change', () => renderDirectory());
search.addEventListener('input', () => renderDirectory());
more.addEventListener('click', () => {
  shown += step;
  renderDirectory(false);
});
renderDirectory();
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
for (const topic of topicInputs) topic.addEventListener('change', updateTopicCount);
for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-add-topic]')) {
  link.addEventListener('click', () => {
    const input = topicInputs.find((item) => item.value === link.dataset.addTopic);
    if (input) input.checked = true;
    updateTopicCount();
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
document.querySelector<HTMLElement>('[data-civic-directory]')!.hidden = false;
document.querySelector<HTMLElement>('[data-civic-composer]')!.hidden = false;

const openTopic = () => {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
};
window.addEventListener('hashchange', openTopic);
openTopic();
