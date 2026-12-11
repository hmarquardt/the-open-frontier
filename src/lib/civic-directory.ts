import directoryJson from '../data/civic/directory.json' with { type: 'json' };
import { DirectorySchema } from '../schemas/civic.ts';

const directory = DirectorySchema.parse(directoryJson);
const seats = new Set<string>();
const people = new Set<string>();
const committees = new Map(
  directory.committees.map((committee) => [committee.id, committee.chamber]),
);

if (committees.size !== directory.committees.length) throw new Error('Duplicate committee');
for (const row of [...directory.vacancies, ...directory.offices]) {
  if (!Object.hasOwn(directory.states, row.state))
    throw new Error(`Unknown district jurisdiction ${row.state}`);
  if (row.district !== undefined) {
    const key = `${row.state}-${row.district}`;
    if (seats.has(key)) throw new Error(`Duplicate district ${key}`);
    seats.add(key);
  }
  if ('chamber' in row) {
    if (
      people.has(row.id) ||
      (row.chamber === 'house') !== (row.district !== undefined) ||
      row.committees.some((id) => committees.get(id) !== row.chamber)
    ) {
      throw new Error(`Invalid congressional office ${row.id}`);
    }
    people.add(row.id);
  }
}
export const civicDirectory = directory;
