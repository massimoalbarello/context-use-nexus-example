import lake from '../examples/1470770841072-f978cf4d019e.jpg';
import wave from '../examples/1502680390469-be75c86b636f.jpg';
import sunset from '../examples/1511895426328-dc8714191300.jpg';
import portrait from '../examples/1517841905240-472988babdf9.jpg';
import type { Photo } from '../queries/photos';

const currentYear = new Date().getFullYear();
const portraitYearsAgo = 4;
const portraitYear = currentYear - portraitYearsAgo;
export const examples: Photo[] = [
  { id: 'lake', date: `${currentYear}-02-21`, example: lake },
  { id: 'friends', date: `${currentYear - 1}-10-27`, example: sunset },
  { id: 'wave', date: `${currentYear - 2}-08-11`, example: wave },
  { id: 'portrait', date: `${portraitYear}-05-02`, example: portrait },
];
