import { io } from "socket.io-client";
import { LocalStorageHandler } from "./utils";
import type { MessageResponse } from "./utils";
import { chatMessagesQueryOptions, chatQueryOptions } from "./query-options";
import { queryClient } from "./main";

export const socket = io(`${import.meta.env["PROD"] ? "wss" : "ws"}://${import.meta.env["VITE_SERVER_PATH"]}`, {
  withCredentials: true,
  transports: ["websocket"]
});

export type WSAckResponse<T> = { data: T } | { data: null, error: any };

type RecieverChat = {id: string} | {name: string};

let userNotified = false;

const addMessageToChat = (newMessage: { message: MessageResponse }, reciever: RecieverChat) => {
  const isRecieverGroup = "id" in reciever;
  const {message} = newMessage;
  const id = !isRecieverGroup ? message.sender.name : reciever.id;
  const kind = !isRecieverGroup ? "user" : "group";
  const pluralKind = `${kind}s` as const;
  const chatLimit = LocalStorageHandler.getItemTyped("chatLimit");

  const notifyUser = () => {
    const chatState = chatLimit && chatLimit[pluralKind] && chatLimit[pluralKind][id]

    if ((Notification.permission === "granted" && chatState ? chatState !== "silenced" : true) && !userNotified) {
      new Notification(
        `${message.sender.profile_name} sent:`, 
        { 
          body: `${message.content}`,
          icon: "/favicon.svg"
        }
      )

      userNotified = true;
      setTimeout(() => {userNotified = false}, 5000);
    }
  }

  // i do this so the last message can get fetched... Too lazy to implement something better.
  // const dms: DmUsers = queryClient.getQueryData(chatQueryOptions("user").queryKey)!;

  // if (!dms.find(({user}) => user.name === message.sender.name)) {
  //   queryClient.fetchQuery(chatQueryOptions("user") as any);
  // }

  queryClient.setQueryData(
    chatQueryOptions(kind).queryKey,
    prevChats => {
      if (!prevChats) return;

      const chatIndex = prevChats.findIndex(chat => chat.lastMessage && chat.lastMessage.message.id === message.id);

      if (chatIndex === -1) return;

      const newChat = {...prevChats[chatIndex]};

      Object.assign(newChat, {lastMessage: {message: message}});

      return prevChats.with(chatIndex, newChat as any);
    }
  )

  queryClient.setQueryData(
    chatMessagesQueryOptions(kind, id).queryKey,
    prevChatMessages => {
      if (!prevChatMessages) return;

      return [...prevChatMessages, newMessage];
    }
  )

  notifyUser();
}

const updateChatMessage = (updatedMessage: { message: MessageResponse }, reciever: RecieverChat) => {
  const isRecieverGroup = "id" in reciever;
  const {message} = updatedMessage;
  const id = !isRecieverGroup ? message.sender.name : reciever.id;
  const kind = !isRecieverGroup ? "user" : "group";

  queryClient.setQueryData(
    chatQueryOptions(kind).queryKey,
    prevChats => {
      if (!prevChats) return;

      const chatIndex = prevChats.findIndex(chat => chat.lastMessage && chat.lastMessage.message.id === message.id);

      if (chatIndex === -1) return;

      const newChat = {...prevChats[chatIndex]};

      Object.assign(newChat, {lastMessage: {message: message}});

      return prevChats.with(chatIndex, newChat as any);
    }
  )

  return queryClient.setQueryData(
    chatMessagesQueryOptions(kind, id).queryKey,
    prevChatMessages => {
      if (!prevChatMessages) return;

      const i = prevChatMessages.findLastIndex(prevMessage => prevMessage.message.id === updatedMessage.message.id);

      return i === -1 ? prevChatMessages : prevChatMessages.with(i, updatedMessage);
    }
  )
}

const removeChatMessages = (messages: { message: MessageResponse }[], reciever: RecieverChat) => {
  const isRecieverGroup = "id" in reciever;
  const id = !isRecieverGroup ? messages[0]!.message.sender.name : reciever.id
  const kind = !isRecieverGroup ? "user" : "group";

  queryClient.setQueryData(
    chatMessagesQueryOptions(kind, id).queryKey,
    prevChatMessages => {
      if (!prevChatMessages) return;

      const newChatMessages = [...prevChatMessages];

      messages.map(({message}) => {
        const i = prevChatMessages.findLastIndex(chatMessage => chatMessage.message.id === message.id);
  
        if (i !== -1) newChatMessages.splice(i, 1);
      })

      return newChatMessages;
    }
  )

  queryClient.setQueryData(
    chatQueryOptions(kind).queryKey,
    prevChats => {
      if (!prevChats) return;

      const chatIndex = prevChats.findIndex(chat => (chat as any)[kind] === id);

      if (chatIndex === -1) return;

      const lastMessageIndex = messages.findIndex(({message}) => prevChats[chatIndex].lastMessage && prevChats[chatIndex].lastMessage.message.id === message.id);

      if (lastMessageIndex === -1) return;

      const newChat = {...prevChats[chatIndex]};

      Object.assign(newChat, {lastMessage: {message: messages[lastMessageIndex].message}});

      return prevChats.with(chatIndex, newChat as any);
    }
  )
}

const MESSAGE_EVENTS = {
  recieve: "recieveMessage",
  edit: "editMessage",
  delete: "deleteMessages"
}

socket.on(
  MESSAGE_EVENTS.recieve, 
  (
    message: { message: MessageResponse }, 
    reciever: RecieverChat
  ) => addMessageToChat(message, reciever)
)

socket.on(
  MESSAGE_EVENTS.edit, 
  (
    message: { message: MessageResponse }, 
    reciever: RecieverChat
  ) => updateChatMessage(message, reciever)
)

socket.on(
  MESSAGE_EVENTS.delete, 
  (
    messages: { message: MessageResponse }[], 
    reciever: RecieverChat
  ) => removeChatMessages(messages, reciever)
)