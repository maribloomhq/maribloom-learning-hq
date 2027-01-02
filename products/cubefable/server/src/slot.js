// One shared waiting line for everything that draws, so API jobs and buyers' videos never overload the processor together.
import { config } from './config.js';
let busy = 0; const line = [];
export function slot(signal) {
  return new Promise((ok, no) => {
    const go = () => { signal?.removeEventListener('abort', quit); busy++; let open = true; ok(() => { if (!open) return; open = false; busy--; line.shift()?.(); }); }, quit = () => { const i = line.indexOf(go); if (i >= 0) line.splice(i, 1); no(signal.reason); };
    if (signal?.aborted) return no(signal.reason); if (busy < config.renderJobs) return go(); line.push(go); signal?.addEventListener('abort', quit, { once: true });
  });
}
