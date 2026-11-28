import { Router } from "express";
import { getAuth, requireAuth } from "../middleware/auth";
import { authenticatedRateLimit } from "../middleware/rate-limit";
import {
  chatSchema,
  conversationParamsSchema,
  conversationQuerySchema,
  feedbackSchema,
  historyQuerySchema,
} from "../schemas";
import {
  addFeedback,
  getConversation,
  getHistory,
  removeConversation,
  sendMessage,
} from "../services/chat-service";

export const chatRouter = Router();

chatRouter.use(requireAuth, authenticatedRateLimit);

chatRouter.post("/", async (req, res) => {
  const auth = getAuth(res);
  const body = chatSchema.parse(req.body);
  const requestId = typeof res.locals.requestId === "string" ? res.locals.requestId : "";
  const result = await sendMessage(auth.userId, body, requestId);

  res.setHeader("X-RateLimit-Remaining", String(result.usage.questions_remaining_today));
  res.status(200).json(result);
});

chatRouter.get("/history", async (req, res) => {
  const auth = getAuth(res);
  const query = historyQuerySchema.parse(req.query);
  const history = await getHistory(auth.userId, query.limit, query.cursor);
  res.status(200).json(history);
});

chatRouter.get("/:id", async (req, res) => {
  const auth = getAuth(res);
  const params = conversationParamsSchema.parse(req.params);
  const query = conversationQuerySchema.parse(req.query);
  const conversation = await getConversation(auth.userId, params.id, query.limit, query.before);
  res.status(200).json(conversation);
});

chatRouter.delete("/:id", async (req, res) => {
  const auth = getAuth(res);
  const params = conversationParamsSchema.parse(req.params);
  await removeConversation(auth.userId, params.id);
  res.status(204).end();
});

chatRouter.post("/:id/feedback", async (req, res) => {
  const auth = getAuth(res);
  const params = conversationParamsSchema.parse(req.params);
  const body = feedbackSchema.parse(req.body);
  await addFeedback(
    auth.userId,
    params.id,
    body.message_id,
    body.rating,
    body.comment ?? null,
  );
  res.status(200).json({ status: "saved" });
});
