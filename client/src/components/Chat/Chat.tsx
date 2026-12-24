import "./chat.css"

import Message from "./Message/Message";
import MessageInput from "./MessageInput/MessageInput";
import { cn, SelectedChatContext } from "../../utils";
import { Fragment, Suspense, useCallback, useContext, useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { editMessage } from "../../actions";
import { ErrorBoundary } from "react-error-boundary";
import ChatDetailModal  from "./ChatDetailModal/ChatDetailModal";
import type { ExactEntityKind, MessageResponse, UserChatMessages } from "../../utils";
import { deleteMesssages } from "../../actions";
import { chatMessagesQueryOptions, loggedUserQueryOptions } from "../../query-options";
import Spinner from "../Spinner/Spinner";

type DateHeaderProps = {
  date: Date
}

const DateHeader = ({date}: DateHeaderProps) => {
  return (<li className="message-date-header flex-1 flex items-center justify-center sticky top-3 z-10 my-2">
    <header className="message-header bg-dark-600 p-1 rounded-full text-xs px-2 text-center flex items-center">
      {date.toLocaleDateString()}
    </header>
  </li>)
}

export type ChatIDByKind = ExactEntityKind<{
  user: { name: string };
  group: { id: string };
}>;

type MessageListProps = {
  messagesList: RefObject<HTMLDivElement | null>
  selectedMessagesIdState: [Set<string>, Dispatch<SetStateAction<Set<string>>>]
}

const MessageList = ({messagesList, selectedMessagesIdState}: MessageListProps) => {
  const {selectedChat} = useContext(SelectedChatContext);

  const {kind, chat} = selectedChat!;
  
  const isUserChat = kind === "user";

  const chatID = isUserChat ? chat.user.name : chat.group.id;

  const queryClient = useQueryClient();

  const {data: {messages}} = useSuspenseQuery(chatMessagesQueryOptions(kind, chatID));
  const {data: user} = useSuspenseQuery(loggedUserQueryOptions);

  const [selectedMessagesId, setSelectedMessagesId] = selectedMessagesIdState;

  // const selectedMessages = new Map<number, MessageResponse>((() => {
  //   const map: [[number, MessageResponse]] = ([] as unknown) as [[number, MessageResponse]];

  //   for (const index of Array.from(selectedMessagesIndex)) {
  //     const messageObj = messages[index];

  //     if (!messageObj) break;

  //     const {message} = messageObj;

  //     map.push([index, message]);
  //     if (!(message.sender.name === user?.name)) selectedMessagesHasThirdParty = true;
  //   }
  
  //   return map;
  // })());

  const handleSingleMessageDelete = useCallback(async (
        message: MessageResponse, 
        messageIndex: number,
      ) => {
      const isUserSelected = isUserChat;

      const deletedMessages = await deleteMesssages([message.id], isUserChat ? {name: chatID} : {id: chatID});

      const deletedSingleMessage = deletedMessages[0]!;

      queryClient.setQueryData(
        chatMessagesQueryOptions(kind, isUserSelected ? chatID : chatID).queryKey,
        (prevChatMessages) => {
          if (!prevChatMessages) return;

          const newChatMessages: UserChatMessages = {...prevChatMessages};
          const newMessages = [...prevChatMessages.messages];

          newMessages[messageIndex] = { message: deletedSingleMessage };

          newChatMessages.messages = newMessages;

          return newChatMessages;
        }
      )
    },
    [kind, selectedChat, queryClient]
  )

  const handleMessageEdit = useCallback(async (
      message: MessageResponse, 
      messageIndex: number,
      newContent: string
    ) => {
      const isUserSelected = isUserChat;

      const editedMessage = await editMessage(message.id, newContent, isUserChat ? {name: chatID} : {id: chatID})

      queryClient.setQueryData(
        chatMessagesQueryOptions(kind, isUserSelected ? chatID : chatID).queryKey,
        (prevChatMessages) => {
          if (!prevChatMessages) return;

          const newChatMessages: UserChatMessages = {...prevChatMessages};
          const newMessages = [...prevChatMessages.messages];

          newMessages[messageIndex] = editedMessage;

          newChatMessages.messages = newMessages;

          return newChatMessages;
        }
      )
    }, 
    [kind, selectedChat, queryClient]
  );

  const handleMessageSelect = useCallback((id: string, selected: boolean) => {
    setSelectedMessagesId(prev => {
      if (prev.has(id) === selected) return prev;

      const newSelected = new Set(prev);

      if (selected) {newSelected.add(id)} else {newSelected.delete(id)};

      return newSelected;
    });
  }, []);

  useEffect(() => {
    const list = messagesList.current!;

    list.scrollTop = list.scrollHeight;

    const eventListeners = ["keyup","keydown"].map(eventType => {
      const listener = (e: any) => {
        document.onselectstart = () => !(e.key == "Shift" && e.shiftKey);
      };
      
      window.addEventListener(eventType, listener);

      return {type: eventType, listener};
    });

    return () => {
      for (const {type, listener} of eventListeners) window.removeEventListener(type, listener);
    }
  }, [selectedChat]);

  useEffect(() => {
    const list = messagesList.current!;

    const messageBlockCountThreshold = 2; // how many messages up high should trigger scrolling on new messages

    const messageBlockHeight = 35.1; // estimate in pixels of the height of message blocks

    const scrollThreshold = 
      messageBlockHeight + // height of the new incoming message
      (messageBlockHeight * messageBlockCountThreshold)

    if (
      list.scrollHeight - (list.clientHeight + list.scrollTop) <=
      scrollThreshold
    ) {
      list.scrollTo({
        behavior: "smooth",
        top: list.scrollHeight + scrollThreshold,
      });
    }
  }, [messages])
  
  return (<>{
    messages.length !== 0 ?
    messages.map(({message}, i) => {
      const previousMessage = messages[i-1];
      const hasHeader = !previousMessage || (new Date(previousMessage.message.sentAt).getDay() !== new Date(message.sentAt).getDay());

      return (<Fragment key={message.id}>
        {
          hasHeader && 
          <DateHeader date={new Date(message.sentAt)}/>
        }
        <Message 
          key={message.id}
          user={user!} 
          message={message} 
          index={i}
          selected={selectedMessagesId.has(message.id)}
          head={previousMessage ? hasHeader || previousMessage.message.sender.name !== message.sender.name : true}
          onMessageDelete={handleSingleMessageDelete}
          onMessageEdit={handleMessageEdit}
          onSelect={handleMessageSelect}
        />
      </Fragment>)
    }) :
    <li className="flex-1 flex items-center justify-center">
      No messages sent yet.
    </li>
  }</>)
}

const Chat = () => {
  const {selectedChat} = useContext(SelectedChatContext);

  const {kind, chat} = selectedChat!;

  const isUserChat = kind === "user";

  const queryClient = useQueryClient();

  const chatID = isUserChat ? chat.user.name : chat.group.id;

  const details = useRef<HTMLDialogElement>(null);
  const messagesList = useRef<HTMLDivElement>(null);
  const [messagesTools, setMessagesTools] = useState<HTMLDialogElement | null>(null);

  const [selectedMessagesId, setSelectedMessagesId] = useState<Set<string>>(new Set());
  const selectedMessagesHasThirdParty = false;

  const handleMessageDeleteBulk = async () => {
    const deletedMessages = await deleteMesssages(Array.from(selectedMessagesId), isUserChat ? {name: chatID} : {id: chatID});

    queryClient.setQueryData(
      chatMessagesQueryOptions(kind, isUserChat ? chatID : chatID).queryKey,
      (prevChatMessages) => {
        if (!prevChatMessages) return;

        const newChatMessages: UserChatMessages = {...prevChatMessages};
        const newMessages = [...newChatMessages.messages];

        for (const [i, deletedMessage] of deletedMessages.entries()) newMessages[i] = { message: deletedMessage }

        newChatMessages.messages = newMessages;

        return newChatMessages;
      }
    )
  }

  return (
    <div id="chat" className="flex flex-col flex-1 z-10">
      <ChatDetailModal ref={details}/>
      <header id={`current-${kind}-details`} className="chat-header flex to-dark-500 shadow-2xl">
        <div className="details flex flex-1 cursor-pointer p-3 justify-center items-center gap-4" onClick={() => details.current!.showModal()}>
          <div className={cn("chat-image rounded-full size-10", isUserChat && chat.status === "online" ? "bg-semantic-ok-600" : "bg-dark-200")}></div>
          <h2 className="chat-name">
            {isUserChat ? chat.user.profile_name : chat.group.name}
          </h2>
        </div>
        <div className="search search-message h-8 bg-dark-500 self-center mr-2">
          <input type="text" name="searchMessage" id="search-message" placeholder="Search Messages"/>
          <button>
            <svg xmlns="http://www.w3.org/2000/svg">
              <use href="/icons.svg#search-magnifying-glass"/>
            </svg>
          </button>
        </div>
      </header>
      <main className="overflow-clip overflow-y-auto flex-1 relative" ref={messagesList}>
        <ul
          id={`current-${kind}-messages`} 
          className="flex flex-col justify-start gap-[2px] p-1" 
        >
          <ErrorBoundary fallback={<p>An error ocurred.</p>}>
            <Suspense fallback={<Spinner className="size-5 self-center justify-center mt-4"/>}>
              <MessageList
                messagesList={messagesList}
                selectedMessagesIdState={[selectedMessagesId, setSelectedMessagesId]}
              />
            </Suspense>
          </ErrorBoundary>
        </ul>
      </main>
      <dialog 
        id="messages-tool" 
        open={!!selectedMessagesId.size}
        className="bottom-4 rounded-4xl p-1 bg-dark-600"
        ref={setMessagesTools}
      >
        <div className="relative z-1 flex justify-between gap-1 [&>button]:rounded-full [&>button]:aspect-square [&>button:not(.close-tools):not(.delete)]:hover:bg-dark-400 [&>button>svg]:size-6">
          {!selectedMessagesHasThirdParty && 
            <>
              <button title="Delete message(s)" className="delete hover:bg-semantic-error-200" onClick={handleMessageDeleteBulk}>
                <svg xmlns="http://www.w3.org/2000/svg">
                  <use href="/icons.svg#delete-trash-can"/>
                </svg>
              </button>
              {(selectedMessagesId.size === 1 || (selectedMessagesId.size === 0 && (messagesTools && messagesTools.hasAttribute("open")))) && 
                <>
                  <button title="Edit message" onClick={() => {
                    const modal = document.querySelector(`dialog#edit-message-${Array.from(selectedMessagesId)[0]}`) as HTMLDialogElement;

                    modal.showModal();
                  }}>
                    <svg xmlns="http://www.w3.org/2000/svg">
                      <use href="/icons.svg#edit-pencil"/>
                    </svg>
                  </button>
                  <button title="Message info" onClick={() => {
                    const modal = document.querySelector(`dialog#detail-message-${Array.from(selectedMessagesId)[0]}`) as HTMLDialogElement;

                    modal.showModal();
                  }}>
                    <svg xmlns="http://www.w3.org/2000/svg">
                      <use href="/icons.svg#info"/>
                    </svg>
                  </button>
                </>
              }
            </>
          }
          <button title="Share message(s)">
            <svg xmlns="http://www.w3.org/2000/svg">
              <use href="/icons.svg#share"/>
            </svg>
          </button>
          <button 
            className="close-tools absolute -right-8 hidden [dialog:hover>div>button]:block h-full aspect-square z-0"
            style={{padding: 0}}
            onClick={() => setSelectedMessagesId(new Set())}
          >
            <svg className="size-5" xmlns="http://www.w3.org/2000/svg">
              <use href="/icons.svg#close2"/>
            </svg>
          </button>
        </div>
      </dialog>
      <MessageInput/>
    </div>
  )
}

export default Chat