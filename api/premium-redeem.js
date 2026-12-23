import { handleRedeem } from './_lib/premium-handlers.js';

export default async function handler(req, res) {
  return handleRedeem(req, res);
}
