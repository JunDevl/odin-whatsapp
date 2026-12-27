import "./chatitem.css";

import { cn, LocalStorageHandler } from "../../../utils";
import type { ChatKind, ChatLimit } from "../../../utils";
import { useRef, useState, type ComponentProps } from "react";
import { ContextMenu, MenuItem } from "../../ContextMenu/ContextMenu";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { loggedUserQueryOptions, userFriendsQueryOptions } from "../../../query-options";
import { addFriend, removeFriend } from "../../../actions";
import MessageMeta from "../../Chat/Message/MessageStatus/MessageMeta";

type Props = {
  selected: boolean
} & ChatKind
  & ComponentProps<"li">

const ChatItem = ({ kind, selected, chat, className, ...props }: Props) => {
  const pluralKind = `${kind}s` as const;
  const isUser = kind == "user";
  const id = isUser ? chat.user.name : chat.group.id;

  const {data: friends} = useSuspenseQuery(userFriendsQueryOptions);

  const {data: user} = useSuspenseQuery(loggedUserQueryOptions);

  const [menuActive, setMenuActive] = useState(false);
  const [chatLimit, setChatLimit] = useState<ChatLimit>(() => {
    const initial = LocalStorageHandler.getItemTyped("chatLimit");

    return initial && initial[pluralKind] && initial[pluralKind][id] || null
  });

  const selectArrowIcon = useRef<SVGSVGElement>(null);
  const chatContextMenu = useRef<HTMLDialogElement>(null);

  const queryClient = useQueryClient();

  const friendIndex = isUser ? friends.findIndex(friend => friend.friendUser.name === chat.user.name) : null;
  const isUserFriend = friendIndex !== null && friendIndex !== -1;

  const handleAddFriend = async () => {
    if (!isUser) return;

    await addFriend(chat.user.name);

    return queryClient.setQueryData(userFriendsQueryOptions.queryKey, prevFriends => {
      if (!prevFriends) return;

      return [...prevFriends, { friendUser: chat.user }]
    })
  }

  const handleRemoveFriend = async () => {
    if (!isUser) return;

    await removeFriend(chat.user.name);

    return queryClient.setQueryData(userFriendsQueryOptions.queryKey, prevFriends => {
      if (!prevFriends || !isUserFriend) return;

      return prevFriends.toSpliced(friendIndex, 1);
    })
  }

  const handleSilenceChat = () => {
    let result = LocalStorageHandler.getItemTyped("chatLimit");

    if (chatLimit === "silenced") {
      result = {...result, [pluralKind]: { ...result![pluralKind], [id]: null } };

      LocalStorageHandler.setItemTyped("chatLimit", result);
      setChatLimit(null);
      return;
    }

    if (result) result[pluralKind]![id] = "silenced";
    else result = { [pluralKind]: { [id]: "silenced" } };

    LocalStorageHandler.setItemTyped("chatLimit", result);
    setChatLimit("silenced");
  }

  const renderLastMessage = () => {
    if (!chat.lastMessage) return null;

    const {message, loading} = chat.lastMessage;

    const isOwn = !!user && user.name === message.sender.name;

    return (<>
      <span className="sender mr-0.5">
        {user && user.name === message.sender.name ? 
          "You" : message.sender.profile_name
        }
      </span>
      <MessageMeta
        isOwn={isOwn}
        message={message}
        loading={loading}
      />
      <span className="content ml-0.5">
        {message.deletedAt ? "Deleted message" :
          message.attachedFile ? "{File}" :
          message.content
        }
      </span>
    </>)
  }

  return (
    <li 
      {...props}
      className={cn(`chat-item ${kind} relative hover:bg-dark-300 cursor-pointer data-[selected=true]:bg-dark-300 p-2 rounded-md flex items-center gap-2 h-14`, className)} 
      data-selected={selected}
    >
      <div className="chat-id flex items-center gap-6">
        <div 
          className={cn(
            `status block size-9 rounded-full relative`, 
            (chat && isUser) 
            && chat.status === "online" ? 
            "bg-semantic-ok-600" : "bg-dark-200"
          )}
        >
          {isUserFriend &&
            <div
              className={cn(
                "absolute p-0.5 w-4 -right-1 -top-1 rounded-full [.chat-item:hover_&]:bg-dark-300 bg-dark-300 box-border",
                !selected && "bg-dark-400"
              )}
            >
              <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <use href="/icons.svg#user"/>
              </svg>
            </div>
          }
        </div>
        <div className="name flex-1 flex flex-col justify-center">
          <div className="text-md flex-1 flex justify-between items-center">
            <span className="text-left flex-1">{isUser ?
              chat.user.profile_name :
              chat.group.name
            }</span>
          </div>
          {isUser && 
            <span className="text-left text-[0.85rem] text-light-800">
              @{chat.user.name}
            </span>
          }
        </div>
      </div>
      <div className="last-message flex items-center flex-1 text-light-800 ml-2 text-ellipsis">
        {renderLastMessage()}
      </div>
      <div className="unread-messages rounded-full size-4">
        {/* TODO: get sum of unread messages */}
      </div>
      <button
        popoverTarget={`${id}-chat-menu`}
        className={cn("chat-menu-arrow rounded-full select-none size-9.5 flex justify-center items-center hover:bg-dark-200", (!menuActive) && "[.chat-item:not(:hover)>&]:invisible")}
      >
        <svg className="arrow-icon size-full" xmlns="http://www.w3.org/2000/svg" ref={selectArrowIcon}>
          <use href="/icons.svg#select-arrow"/>
        </svg>
      </button>
      <ContextMenu 
        id={`${id}-chat-menu`}
        className="chat-menu [&>ul>li>button]:bg-dark-500 [&>ul>li>button:not(.delete)]:hover:bg-dark-600"
        ref={chatContextMenu}
        onToggle={(e) => setMenuActive(e.newState === "open" ? true : false)}
        onBeforeToggle={() => {
          selectArrowIcon.current!.classList.toggle("open");
        }}
      >
        <MenuItem name={`${chatLimit === "silenced" ? "enable" : "disable"} notifications`} onClick={handleSilenceChat}>
          <svg xmlns="http://www.w3.org/2000/svg">
            {chatLimit === "silenced" ? <use href="/icons.svg#silenced"/> : <use href="/icons.svg#unsilenced"/>}
          </svg>
        </MenuItem>
        {isUser &&
          <MenuItem 
            name={`${isUserFriend ? "remove" : "add"} friend`}
            onClick={!isUserFriend ? handleAddFriend : handleRemoveFriend}
          >
            <svg xmlns="http://www.w3.org/2000/svg">
              <use href={`/icons.svg#${isUserFriend ? "remove-user" : "add-user"}`}/>
            </svg>
          </MenuItem>
        }
      </ContextMenu>
    </li>
  )
}

export default ChatItem