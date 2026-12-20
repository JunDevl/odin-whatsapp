import { Outlet } from "react-router";
import Menu from "./components/Menu/Menu";
import { LocalStorageHandler, SelectedChatContext } from "./utils";
import type { DmUsers, MessageResponse, UserChatMessages, SelectedChatID } from "./utils"
import { useEffect, useState } from "react";
import { socket } from "./actions";
import { ErrorBoundary } from "react-error-boundary";
import { queryClient } from "./main";
import { chatMessagesQueryOptions, userDmsQueryOptions } from "./query-options";

type RecieverChat = {id: string} | {name: string};

const addMessageToChat = (newMessage: { message: MessageResponse }, reciever: RecieverChat) => {
  const isRecieverGroup = "id" in reciever;
  const {message} = newMessage;
  const id = !isRecieverGroup ? message.sender.name : reciever.id;
  const kind = !isRecieverGroup ? "user" : "group";
  const pluralKind = `${kind}s` as const;
  const chatLimit = LocalStorageHandler.getItemTyped("chatLimit");

  const notifyUser = () => {
    const chatState = chatLimit && chatLimit[pluralKind] && chatLimit[pluralKind][id]

    if (Notification.permission === "granted" && chatState ? chatState !== "silenced" : true) 
      new Notification(
        `${message.sender.profile_name} sent:`, 
        { 
          body: `${message.content}`,
          icon: "/favicon.svg"
        }
      )
    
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

const messageEvents = {
  recieveMessage: "recieveMessage",
  editMessage: "editMessage",
  deleteMessage: "deleteMessage"
}

socket.on(
  messageEvents.recieveMessage, 
  (
    message: { message: MessageResponse }, 
    reciever: RecieverChat
  ) => addMessageToChat(message, reciever)
)

socket.on(
  messageEvents.editMessage, 
  (
    message: { message: MessageResponse }, 
    reciever: RecieverChat
  ) => updateChatMessage(message, reciever)
)

socket.on(
  messageEvents.deleteMessage, 
  (
    message: { message: MessageResponse }, 
    reciever: RecieverChat
  ) => removeChatMessage(message.message.id, reciever)
)

const App = () => {
  const [selectedChatID, setSelectedChatID] = useState<SelectedChatID | null>(null);
  const selectedChatState = {selectedChatID, setSelectedChatID};

  useEffect(() => {
    if (!("Notification" in window) || Notification.permission !== "default") return;
    
    if (Notification.permission === "default") Notification.requestPermission();
  }, [])

  return (
    <SelectedChatContext value={selectedChatState}>
      <Menu/>
      <div className="flex flex-1 gap-2 bg-dark-500 *:rounded-2xl py-1 [&>*:not(dialog)]:bg-dark-400" id="page">
        <ErrorBoundary fallback={<p>An error ocurred.</p>}>
          <Outlet/>
        </ErrorBoundary>
      </div>
    </SelectedChatContext>
  )
}

export default App
