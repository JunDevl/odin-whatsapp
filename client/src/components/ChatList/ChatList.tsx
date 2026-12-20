import "./chatlist.css";
import { Suspense, useContext, useRef, useState, type InputEvent } from "react";
import { SelectedChatContext } from "../../utils";
import type { ChatByKind, ChatKind, DmUsers, ExactEntityKind, UserChatMessages, UserFriends, UserGroups } from "../../utils"
import NewChatModal from "../NewChatModal/NewChatModal";
import type { EntityKind } from "@packages/utils";
import ChatItem from "./ChatItem/ChatItem";
import { useQueryClient } from "@tanstack/react-query";

type ChatsByKind = ExactEntityKind<{
  user: DmUsers;
  group: UserGroups;
}>;

type ChatsKind = {
  [K in EntityKind]: { 
    kind: K; 
    chats: ChatsByKind[K]; 
    selectedChat: ChatByKind[K] | null | undefined;
    friends: UserFriends
  };
}[EntityKind];

const getChatId = (item: ChatKind) => 
  item.kind === "user" ? 
    item.chat.user.name : 
    item.chat.group.id;

type Props = ChatsKind;

const ChatList = ({ kind, chats, selectedChat }: Props) => {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const {setSelectedChatID} = useContext(SelectedChatContext);

  const newChatModal = useRef<HTMLDialogElement>(null);

  const isUser = kind === "user";

  const selectedId = selectedChat && (isUser ? selectedChat.user.name : selectedChat.group.id);

  const items: ChatKind[] = isUser ? 
    chats.map(chat => ({ kind, chat })) : 
    chats.map(chat => ({ kind, chat }));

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

  const capitalKind = `${kind[0].toUpperCase()}${kind.slice(1)}`;

  const handleSearch = (e: InputEvent<HTMLInputElement>) => {
    const target = e.target as HTMLInputElement;

    setSearch(target.value);
  }

  return (
    <nav 
      id={`${kind}s-sidebar`} 
      className="flex flex-col z-20"
    >
      <NewChatModal kind={kind} ref={newChatModal}/>
      <button 
        id={`add_${kind}`} 
        onClick={() => newChatModal.current!.showModal()} 
        className="new-chat flex h-10 gap-2 justify-center items-center hover:bg-primary-500 active:bg-primary-400 bg-dark-400 m-0.5 rounded-full"
      >
        {isUser && 
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-8">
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
          <Suspense>
            {
              chats.length > 0 && (search !== "" ? filteredChats : sortedChats).map(chat => 
                  <ChatItem 
                    {...chat}
                    id={`${kind}-chats`}
                    key={getChatId(chat)}
                    selected={selectedId === getChatId(chat)}
                    onClick={e => {
                      const target = e.target as HTMLElement;

                      if (target.classList.contains("chat-menu-arrow") || target.matches(".chat-menu-arrow *, .context-menu, .context-menu *")) return;

                      setSelectedChatID(() => {
                        if (chat.kind === "user") return { name: chat.chat.user.name };

                        return { id: chat.chat.group.id };
                      })
                    }}
                  />
                )
            }
            {(search !== "" && filteredChats.length === 0) && 
              <li 
                className={`chat-item ${kind} relative py-2`}
              >
                Search didn't match anything.
              </li>
            }
          </Suspense>
        </ul>
      </div>
    </nav>
  )
}

export default ChatList