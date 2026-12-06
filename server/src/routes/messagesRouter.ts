import { Router } from "express";

import { JWTProtectedRoute } from "../auth.ts";

import { getAttachedMessageFile, getInteractedUsers, getTargetMessages } from "../controllers/messagesController.ts";

const messagesRouter = Router();
const groupsRouter = Router();
const directMessagesRouter = Router();

messagesRouter.use("/direct", directMessagesRouter);
messagesRouter.use("/users", directMessagesRouter);
messagesRouter.use("/groups", groupsRouter);

directMessagesRouter.route("/")
  .get(JWTProtectedRoute, getInteractedUsers);

directMessagesRouter.route("/:userName")
  .get(JWTProtectedRoute, getTargetMessages);

groupsRouter.route("/:groupId")
  .get(JWTProtectedRoute, getTargetMessages);

messagesRouter.route("/:messageId/file/:fileName")
  .get(JWTProtectedRoute, getAttachedMessageFile);

export default messagesRouter;