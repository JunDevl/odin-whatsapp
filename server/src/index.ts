import express, { Router, type CookieOptions } from "express";
import cookieParser from "cookie-parser";

import cors from "cors";

import passport from "passport";
import { localStrategy } from "./auth.ts";
import { JWTStrategy } from "./auth.ts";

import usersRouter from "./routes/usersRouter.ts";
import messagesRouter from "./routes/messagesRouter.ts";
import groupsRouter from "./routes/groupsRouter.ts";

import jwt from "jsonwebtoken";
import { Server, Socket } from "socket.io";
import cookie from "cookie";
import { createServer } from "node:http";

import type { User } from "../generated/prisma/client.ts";
import { handleError, PromiseError, type EntityKind } from "../lib/utils.ts";
import prisma from "../lib/prisma.ts";
import { createMessage, deleteMessages, updateMessage } from "./controllers/messagesController.ts";

import supabase from "../lib/supabase.ts";

const PORT = 8080;
export const CLIENT_ORIGIN_REGEXP = /^https?:\/\/(odin-whatsapp-client.*\.vercel\.app|localhost:\d{4})$/;

const app = express();

app.use(cors({ origin: CLIENT_ORIGIN_REGEXP, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const apiRouter = Router();

passport.use(localStrategy);
passport.use(JWTStrategy);

app.use("/api", apiRouter);

apiRouter.use("/users", usersRouter);

apiRouter.use("/messages", messagesRouter);

apiRouter.use("/groups", groupsRouter);

app.use((err: any, _: any, res: any, __: any) => {
  console.error(err.stack);
  res.send(`Message: ${err.message}\n\nStack: ${err.stack}`);
})

export const connectedUsers = new Map<string, Socket>();

const JWT_REGEN_TIME = 60/*seconds*/ *60/*minutes*/ *24/*hours*/ *2/*days*/; // At 2 days before expiring JWT

export const USER_TOKEN_COOKIE_HEADERS: CookieOptions = 
  Object.assign<CookieOptions, CookieOptions | null>(
    { httpOnly: true }, 
    process.env["NODE_ENV"] === "production" ? { sameSite: "none", partitioned: true, secure: true } : null
  );

const server = createServer(app);
const io = new Server(server, {
  cors: { origin: CLIENT_ORIGIN_REGEXP, credentials: true },
  cookie: true,
  maxHttpBufferSize: 3e7 // 30mb maximum buffer files uploaded via websocket,
});

io.use((socket, next) => {
  try {
    const rawCookies = socket.handshake.headers.cookie;
    if (!rawCookies) return next();

    const parsed = cookie.parse(rawCookies);
    const token = parsed["session_token"];
    if (!token) return next();

    const payload = jwt.verify(token, process.env["SECRET_KEY"]!);
    socket.data.user = payload; // attach identity to the socket
    next();
  } catch (err) {
    next(new Error('Invalid or expired token'));
  }
});

io.engine.on("initial_headers", (headers, request) => {
  const rawCookies = request.headers.cookie;

  if (!rawCookies) return;

  const parsed = cookie.parse(rawCookies);
  const token = parsed["session_token"];

  if (!token) return;

  try {
    const {exp, iat, ...verified} = jwt.verify(token, process.env["SECRET_KEY"]!) as Record<string, any>;

    if (exp - iat > JWT_REGEN_TIME) return;

    const newToken = jwt.sign(verified, process.env["SECRET_KEY"]!, {expiresIn: "7d"});

    const serialized = cookie.serialize("session_token", newToken, USER_TOKEN_COOKIE_HEADERS);
  
    headers["set-cookie"] = serialized;
  } catch (e) {return}
})

type Reciever = { kind: "user", name: string } | { kind: "group", id: string };
type AckFunction = (arg: {data: any} | {data: null, error: any}) => void;

io.on("connection", socket => {
  socket.on("login", async (username: string, ack: AckFunction) => {
    const user = await handleError(prisma.user.findUnique({ where: { name: username }, select: { id: true } }));

    if (user instanceof PromiseError) return ack({data: null, error: user.error});

    if (!user) return ack({data: null, error: null});

    connectedUsers.set(user.id, socket);

    io.emit(`status:${username}`, "online");

    ack({data: true});
  })

  const user: User | null = socket.data.user;

  if (user) {
    connectedUsers.set(user.id, socket);

    prisma.user.findUnique({ 
      where: { id: user.id },
      select: { groups: true }
    }).then(userGroups => {
      if (!userGroups || userGroups.groups.length === 0) return;

      userGroups.groups.forEach(({groupId}) => {
        socket.join(groupId);
      })
    })

    const handleMessageSocketPropagation = async (eventName: string, messageData: Record<string, any> | Record<string, any>[], recieverIdentification: string, recieverKind: EntityKind, ack: AckFunction) => {
      const eventEmitPayload = [
        messageData, 
        { [recieverKind === "user" ? "name" : "id"]: recieverIdentification }
      ]

      if (recieverKind === "group") {
        if (!socket.rooms.has(recieverIdentification)) socket.join(recieverIdentification);

        socket.broadcast.to(recieverIdentification).emit(eventName, ...eventEmitPayload)
      } else {
        const recieverUserId = await handleError(prisma.user.findUnique({
          where: { name: recieverIdentification },
          select: { id: true }
        }))

        if (recieverUserId instanceof PromiseError) return ack({
          data: null,
          error: recieverUserId.error
        })

        if (!recieverUserId) return ack({
          data: null,
          error: `Unable to find ${recieverIdentification} user ID.`
        })

        const connectedReciever = connectedUsers.get(recieverUserId.id);

        if (connectedReciever) io.to(connectedReciever.id).emit(eventName, ...eventEmitPayload);
      }

      ack({ data: messageData });
    }

    socket.on("createMessage", async (content: string, reciever: Reciever, file: {fileName: string, sizeBytes: number} | null, attachment: Buffer | null, ack: AckFunction) => {
      const { kind: recieverKind } = reciever;
      const recieverIdentification = recieverKind === "user" ? reciever.name : reciever.id;

      const recieverExists = await handleError(
        recieverKind === "user" ?
        
        prisma.user.findUnique({
          where: { name: recieverIdentification },
          select: { id: true }
        }) :

        prisma.group.findUnique({
          where: { id: recieverIdentification },
          select: { id: true }
        })
      )

      if (recieverExists instanceof PromiseError) return ack({
        data: null,
        error: recieverExists.error
      });

      if (!recieverExists) return ack({
        data: null,
        error: `Reciever (${recieverKind}) ${recieverIdentification} doesn't exist.`
      });

      const createdMessage = await handleError(
        createMessage(user.id, content, { kind: recieverKind, id: recieverExists.id }, file)
      );

      if (createdMessage instanceof PromiseError) return ack({
        data: null,
        error: createdMessage.error
      })

      if (attachment) {
        const { error } = await supabase.storage
          .from("messages-files")
          .upload(`/${createdMessage.id}/${file!.fileName}`, attachment);

        if (error) return ack({
          data: null,
          error
        })
      }

      const message = { message: createdMessage };

      handleMessageSocketPropagation("recieveMessage", message, recieverIdentification, recieverKind, ack);
    })

    socket.on("editMessage", async (id: string, content: string, reciever: Reciever, ack: AckFunction) => {
      const {kind: recieverKind} = reciever;
      const recieverIdentification = recieverKind === "user" ? reciever.name : reciever.id;

      const targetMessage = await handleError(prisma.message.findUnique({
        where: { id },
        include: { messageToGroups: true }
      }))

      if (targetMessage instanceof PromiseError) return ack({
        data: null,
        error: targetMessage.error
      });

      if (!targetMessage) return ack({
        data: null,
        error: `Message of id ${id} is non-existent`
      })

      const editedMessage = await handleError(updateMessage(id, content));

      if (editedMessage instanceof PromiseError) return ack({
        data: null,
        error: editedMessage.error
      })

      const message = { message: editedMessage };

      handleMessageSocketPropagation("editMessage", message, recieverIdentification, recieverKind, ack);
    })

    socket.on("deleteMessages", async (ids: string[], reciever: Reciever, ack: AckFunction) => {
      const {kind: recieverKind} = reciever;
      const recieverIdentification = recieverKind === "user" ? reciever.name : reciever.id;

      const targetMessages = await handleError(prisma.message.findMany({
        where: { id: { in: ids } }
      }))

      if (targetMessages instanceof PromiseError) return ack({
        data: null,
        error: targetMessages.error
      });

      if (targetMessages.length === 0) return ack({
        data: null,
        error: `Messages of ids: ${ids} are non-existent`
      })

      const deletedMessages = await handleError(deleteMessages(ids));

      if (deletedMessages instanceof PromiseError) return ack({
        data: null,
        error: deletedMessages.error
      })

      handleMessageSocketPropagation("deleteMessages", deletedMessages, recieverIdentification, recieverKind, ack);
    })

    socket.on("disconnect", () => {
      console.log(`Disconnected user: ${user.name} of ID: ${user.id}`);

      connectedUsers.delete(user.id);

      io.emit(`status:${user.name}`, "offline");
    })

    socket.on("logout", async (ack: AckFunction) => {
      connectedUsers.delete(user.id);

      io.emit(`status:${user.name}`, "offline");

      ack({data: true});
    })

    console.log(`Connected user: ${user.name} of ID: ${user.id}`);

    io.emit(`status:${user.name}`, "online");
  }
})

if (!process.env.VERCEL) {
  server.listen(PORT, () => console.log(`Listening on port ${PORT}`));
}

export default server;