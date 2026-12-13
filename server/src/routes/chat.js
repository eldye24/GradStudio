import { Router } from 'express';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { startConversation, conversations, conversationDetail, sendMessage, sendProposal, respond } from '../services/chat.js';

export function chatRouter(dependencies) {
  const router = Router();
  router.use(authenticate(dependencies),requireRoles(['Customer','Admin']));
  router.post('/',requireRoles(['Customer'],'Only Customer accounts can initiate booking inquiries.'),async (req,res) => {
    const result = await startConversation(dependencies,req.auth.user,req.body);
    res.status(result.status).json(result.body);
  });
  router.get('/',async (req,res) => {
    const params = new URLSearchParams(req.originalUrl.split('?').slice(1).join('?'));
    const values = params.getAll('status');
    const malformed = values.length>1 || [...params.keys()].some(key=>key.startsWith('status['));
    res.json(await conversations(dependencies,req.auth.user,values.length ? values[0] : undefined,malformed));
  });
  router.get('/:conversationId',async (req,res) => res.json(await conversationDetail(dependencies,req.auth.user,req.params.conversationId)));
  router.post('/:conversationId/messages',async (req,res) => res.status(201).json(await sendMessage(dependencies,req.auth.user,req.params.conversationId,req.body)));
  router.post('/:conversationId/proposals',requireRoles(['Admin']),async (req,res) => res.status(201).json(await sendProposal(dependencies,req.auth.user,req.params.conversationId,req.body)));
  router.post('/:conversationId/proposals/:proposalId/respond',requireRoles(['Customer']),async (req,res) => res.json(await respond(dependencies,req.auth.user,req.params.conversationId,req.params.proposalId,req.body)));
  return router;
}
