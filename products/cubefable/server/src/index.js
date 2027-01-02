import { config } from './config.js';
import { createApp } from './app.js';
import { recover, stopQueue } from './queue.js';
import { recoverStudio, stopStudio } from './studio-api.js';
import { closePreview } from './render/pipeline.js';
import { paymentsOn, testMode } from './payments.js';
const srv = createApp().listen(config.port, () => { console.log(`${config.brand} on ${config.publicUrl} (port ${config.port}); payments ${paymentsOn() ? (testMode ? 'in TEST mode' : 'LIVE') : 'off'}`); recover(); recoverStudio(); });
for (const s of ['SIGTERM', 'SIGINT']) process.once(s, async () => { stopQueue(); stopStudio(); srv.close(); await closePreview().catch(() => {}); setTimeout(() => process.exit(0), 1500); });
