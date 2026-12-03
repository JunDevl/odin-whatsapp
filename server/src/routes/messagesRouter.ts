import { Router } from "express";

import { JWTProtectedRoute } from "../auth.ts";

import { getAttachedMessageFile, getTargetMessages } from "../controllers/messagesController.ts";

const messagesRouter = Router();
const groupsRouter = Router();
const friendsRouter = Router();

messagesRouter.use("/friends", friendsRouter);
messagesRouter.use("/groups", groupsRouter);

friendsRouter.route("/:friendName")
  .get(JWTProtectedRoute, getTargetMessages);

groupsRouter.route("/:groupId")
  .get(JWTProtectedRoute, getTargetMessages);

messagesRouter.route("/:messageId/file/:fileName")
  .get(JWTProtectedRoute, getAttachedMessageFile);

export default messagesRouter;