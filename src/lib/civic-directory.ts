import directoryJson from '../data/civic/directory.json' with { type: 'json' };
import { DirectorySchema } from '../schemas/civic.ts';

export const civicDirectory = DirectorySchema.parse(directoryJson);
