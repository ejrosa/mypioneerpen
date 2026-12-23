import { handleStatus } from './_lib/premium-handlers.js';

export default async function handler(req, res) {
  return handleStatus(req, res);
}
