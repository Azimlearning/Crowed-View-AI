// One interface, two implementations: the real FastAPI backend, or an in-browser demo.
import { IS_DEMO } from './env';
import * as live from './liveBackend';
import { demoBackend } from './demo/demoBackend';

export const backend = IS_DEMO ? demoBackend : live;
