import { handleIssue } from './_lib/premium-handlers.js';

export default async function handler(req, res) {
  return handleIssue(req, res);
}
