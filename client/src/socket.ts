import { io } from "socket.io-client";
import { LocalStorageHandler, type DmUsers, type MessageResponse, type UserChatMessages } from "./utils";
import { chatMessagesQueryOptions, userDmsQueryOptions } from "./query-options";
import { queryClient } from "./main";

console.log("reached here!");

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

  const dms: DmUsers = queryClient.getQueryData(userDmsQueryOptions.queryKey)!;

  if (!dms.find(({user}) => user.name === message.sender.name)) {
    // queryClient.setQueryData(
    //   ["user", "dms"],
    //   (prevUsers: DmUsers) => {
    //     const newDmUsers = [message.sender, ...prevUsers];
    //   }
    // )

    queryClient.fetchQuery(userDmsQueryOptions)
  }

  queryClient.setQueryData(
    chatMessagesQueryOptions(kind, id).queryKey,
    (prevChatMessages) => {
      if (!prevChatMessages) return;

      const result = {
        [!isRecieverGroup ? "user" : "group"]: "user" in prevChatMessages ? message.sender.name : prevChatMessages.group,
        messages: [...prevChatMessages.messages, newMessage]
      } as UserChatMessages;

      return result;
    }
  )

  notifyUser();
}

const updateChatMessage = (updatedMessage: { message: MessageResponse }, reciever: RecieverChat) => {
  const isRecieverGroup = "id" in reciever;
  const {message} = updatedMessage;
  const kind = !isRecieverGroup ? "user" : "group";

  return queryClient.setQueryData(
    chatMessagesQueryOptions(kind, !isRecieverGroup ? message.sender.name : reciever.id).queryKey,
    (prevChatMessages) => {
      if (!prevChatMessages) return;

      const messageIndex = prevChatMessages.messages.findIndex(prevMessage => prevMessage.message.id === updatedMessage.message.id);

      const newChatMessages: UserChatMessages = {...prevChatMessages};
      const newMessages = [...newChatMessages.messages];

      newChatMessages.messages = newMessages;
      newChatMessages.messages[messageIndex] = updatedMessage;

      return newChatMessages;
    }
  )
}

const removeChatMessage = (messageID: string, reciever: RecieverChat) => {
  const isRecieverGroup = "id" in reciever;
  const kind = !isRecieverGroup ? "user" : "group";

  return queryClient.setQueryData(
    chatMessagesQueryOptions(kind, !isRecieverGroup ? reciever.name : reciever.id).queryKey,
    (prevChatMessages) => {
      if (!prevChatMessages) return;

      const messageIndex = prevChatMessages.messages.findIndex(message => message.message.id === messageID);

      const newChatMessages: UserChatMessages = {...prevChatMessages};
      const newMessages = [...newChatMessages.messages];

      newChatMessages.messages = newMessages;
      newChatMessages.messages.splice(messageIndex, 1);

      return newChatMessages;
    }
  )
}

const MESSAGE_EVENTS = {
  recieve: "recieveMessage",
  edit: "editMessage",
  delete: "deleteMessage"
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
    message: { message: MessageResponse }, 
    reciever: RecieverChat
  ) => removeChatMessage(message.message.id, reciever)
)