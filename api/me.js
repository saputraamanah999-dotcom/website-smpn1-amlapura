// Endpoint langsung (bukan rewrite) agar query string ?q= dan ?stats=1
// selalu sampai ke handler yang benar di Vercel maupun vercel dev.
import { me } from './_lib/handlers.js';

export default me;
