// Entry: on the TV (mirror receiver) only the mirror view loads; on the phone/PC the full app.
import { isReceiver } from './mirror.js';
if (isReceiver()) import('./mirror.js').then((m) => m.startReceiver()); else import('./app.js');
