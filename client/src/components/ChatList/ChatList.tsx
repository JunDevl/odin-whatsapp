import "./chatlist.css";
import { Suspense, useContext, useEffect, useRef, useState, type InputEvent } from "react";
import { SelectedChatContext } from "../../utils";
import type { ChatKind, DmUsers, UserChatMessages, UserGroups } from "../../utils"
import NewChatModal from "../NewChatModal/NewChatModal";
import type { EntityKind } from "@packages/utils";
import ChatItem from "./ChatItem/ChatItem";
import { useQueryClient, useSuspenseQuery, type UseSuspenseQueryResult } from "@tanstack/react-query";
import { chatQueryOptions, userFriendsQueryOptions } from "../../query-options";
import Spinner from "../Spinner/Spinner";

const getChatId = (item: ChatKind) => 
  item.kind === "user" ? 
    item.chat.user.name : 
    item.chat.group.id;

type ChatsKind = {
  [K in EntityKind]: {
    kind: K;
    search: string;
  }
}[EntityKind]

type ChatListProps = ChatsKind;

const ChatList = ({kind, search}: ChatListProps) => {
  const {selectedChat, setSelectedChat} = useContext(SelectedChatContext);

  const isUserChats = kind === "user";

  const queryClient = useQueryClient();

  const {data: friends} = useSuspenseQuery(userFriendsQueryOptions);

  const {data: chats}: UseSuspenseQueryResult<DmUsers | UserGroups, Error> = useSuspenseQuery(chatQueryOptions(kind) as any);

  const selectedId = selectedChat && (selectedChat.kind === "user" ? selectedChat.chat.user.name : selectedChat.chat.group.id);

  const items: ChatKind[] = isUserChats ? 
    (chats as DmUsers).map(chat => ({ kind, chat })) : 
    (chats as UserGroups).map(chat => ({ kind, chat }));

  const sortedChats = [...items].sort((chat1, chat2) => {
    const chat1Messages: UserChatMessages | undefined = queryClient.getQueryData(
      [`${kind}_chats`, getChatId(chat1)]
    )!;

    const chat2Messages: UserChatMessages | undefined = queryClient.getQueryData(
      [`${kind}_chats`, getChatId(chat2)]
    );

    if (!chat1Messages || !chat2Messages) return 0;

    if (chat1Messages.messages.length === 0) return 1;
    if (chat2Messages.messages.length === 0) return -1;

    const lastChat1MessageDate = new Date(chat1Messages.messages[chat1Messages.messages.length-1].message.sentAt);
    const lastChat2MessageDate = new Date(chat2Messages.messages[chat2Messages.messages.length-1].message.sentAt);

    if (lastChat1MessageDate >= lastChat2MessageDate) return 1;

    return -1;
  })

  const filteredChats = search !== "" ? sortedChats.filter(({kind: localKind, chat: localChat}) => {
    const lowerCaseSearch = search.toLowerCase();

    if (localKind === "user") {
      if (
        localChat.user.name.toLowerCase().includes(lowerCaseSearch) || 
        localChat.user.profile_name.toLowerCase().includes(lowerCaseSearch)
      ) return true;

      return localChat.status === search;
    }

    if (
      localChat.group.name.toLowerCase().includes(lowerCaseSearch) || 
      (localChat.group.description && localChat.group.description.toLowerCase().includes(lowerCaseSearch))
    ) return true;
  }) : []

  useEffect(() => {}, [friends])

  return (<>
    {chats.length > 0 && (search !== "" ? filteredChats : sortedChats).map(chat => 
      <ChatItem 
        {...chat}
        id={`${kind}-chats`}
        key={getChatId(chat)}
        selected={selectedId === getChatId(chat)}
        onClick={e => {
          const target = e.target as HTMLElement;

          if (target.classList.contains("chat-menu-arrow") || target.matches(".chat-menu-arrow *, .context-menu, .context-menu *")) return;

          setSelectedChat(chat);
        }}
      />
    )}
    {(search !== "" && filteredChats.length === 0) && 
      <li 
        className={`chat-item ${kind} relative py-2`}
      >
        Search didn't match anything.
      </li>
    }
  </>)
}

type ChatsContainerKind = {
  kind: EntityKind; 
};

type ChatListContainerProps = ChatsContainerKind;

const ChatListContainer = ({ kind }: ChatListContainerProps) => {
  const [search, setSearch] = useState("");

  const newChatModal = useRef<HTMLDialogElement>(null);

  const isUser = kind === "user";

  const capitalKind = `${kind[0].toUpperCase()}${kind.slice(1)}`;

  const handleSearch = (e: InputEvent<HTMLInputElement>) => {
    const target = e.target as HTMLInputElement;

    setSearch(target.value);
  }

  return (
    <nav 
      id={`${kind}s-sidebar`} 
      className="flex flex-col z-20 w-120"
    >
      <NewChatModal kind={kind} ref={newChatModal}/>
      <button 
        id={`add_${kind}`} 
        onClick={() => newChatModal.current!.showModal()} 
        className="new-chat flex h-10 gap-2 justify-center items-center hover:bg-primary-500 active:bg-primary-400 bg-dark-400 m-0.5 rounded-full"
      >
        {isUser && 
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-6">
            <use href="/icons.svg#add-user"/>
          </svg>
        }
        <p>{`${isUser ? "Add" : "Create"} ${capitalKind}`}</p>
      </button>
      <div className="list">
        <div id="search-chat" className="search m-2 bg-dark-500 h-8">
          <input type="text" placeholder={`Search ${capitalKind}`} onInput={handleSearch} value={search}/>
          <button className="search-icon">
            <svg xmlns="http://www.w3.org/2000/svg">
              <use href="/icons.svg#search-magnifying-glass"/>
            </svg>
          </button>
        </div>
        <ul id={`${kind}s`} className="flex flex-col gap-1 px-1.5">
          <Suspense fallback={<Spinner className="size-8 self-center mt-4"/>}>
            <ChatList
              kind={kind}
              search={search}
            />
          </Suspense>
        </ul>
      </div>
    </nav>
  )
}

export default ChatListContainer