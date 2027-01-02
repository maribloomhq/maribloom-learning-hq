// npm run admin -- you@example.com "Your name"   (reads the password from ADMIN_PASSWORD, or makes one)
import { createAccount } from '../src/accounts.js';
import { secret } from '../src/db.js';
const [email, name = 'Owner'] = process.argv.slice(2), given = process.env.ADMIN_PASSWORD, password = given || secret(12);
try { await createAccount({ email, name, password, role: 'admin' }); console.log(`Admin ${email} created.${given ? '' : ` Password: ${password}  (shown once; store it in a password manager)`}`); } catch (e) { console.error(e.message); process.exit(1); }
