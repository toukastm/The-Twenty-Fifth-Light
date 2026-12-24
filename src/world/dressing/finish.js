import './grounds.js'; // evaluation order: the loader awaits that module first
import { stage } from '../../engine/lighting.js';
import { buildField } from './field.js';

/* everything that stands about the town has been put down: make the batches */
await stage(66.5, '摆好集市与雪橇 · Market and yards');
export const DRESSING = buildField();
