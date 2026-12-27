import "./messageinput.css"

import { useContext, useRef, useState } from "react";
import type { InputEvent, KeyboardEvent, SubmitEvent } from "react";
import { cn, SelectedChatContext } from "../../../utils";
import { createMessage } from "../../../actions";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ContextMenu, MenuItem } from "../../ContextMenu/ContextMenu";
import { chatMessagesQueryOptions, chatQueryOptions, loggedUserQueryOptions } from "../../../query-options";

const MessageInput = () => {
  const {selectedChat} = useContext(SelectedChatContext);

  const {kind, chat} = selectedChat!;

  const {data: user} = useSuspenseQuery(loggedUserQueryOptions);

  const queryClient = useQueryClient();

  const [text, setText] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);

  // const [loadingIndexes, setLoadingIndexes] = useState<number[]>([]);

  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const attachMenu = useRef<HTMLDialogElement>(null);

  const isUser = kind === "user";
  const chatId = isUser ? chat.user.name : chat!.group.id;
  const chatQueryKey = chatMessagesQueryOptions(kind, chatId).queryKey;

  const { mutateAsync: sendMessage } = useMutation({
    mutationFn: ({content, chat, attachment}: {content: string, chat: {name: string} | {id: string}, attachment: File | null}) => createMessage(content, chat, attachment),
    onMutate: ({content, attachment}) => {
      const tempId = `temp-${crypto.randomUUID()}`;

      setText("");
      setAttachment(null);

      if (!user) return;

      const temporaryNewMessage = { 
        message: {
          id: tempId,
          sender: {
            name: user.name,
            profile_name: user.profile_name
          },
          sentAt: new Date().toISOString(),
          editedAt: null,
          deletedAt: null,
          content,
          attachedFile: attachment ? {
            fileName: attachment.name,
            sizeBytes: attachment.size
          } : null,
          seenBy: []
        },
        loading: true
      }

      queryClient.setQueryData(
        chatQueryKey,
        prevChatMessages => {
          if (!prevChatMessages) return;

          return [...prevChatMessages, temporaryNewMessage];
        }
      )

      queryClient.setQueryData(
        chatQueryOptions(kind).queryKey,
        prevChats => {
          if (!prevChats) return;
    
          const chatIndex = prevChats.findIndex(chat => "user" in chat ? chat.user.name === chatId : chat.group.id === chatId);
    
          if (chatIndex === -1) return;
    
          const newChat = {...prevChats[chatIndex]};
    
          Object.assign(newChat, {lastMessage: temporaryNewMessage});
    
          return prevChats.with(chatIndex, newChat as any);
        }
      )

      return tempId;
    },
    onError: (e, v, tempId) => {
      if (!tempId) return;

      queryClient.setQueryData(
        chatQueryKey,
        prevChatMessages => {
          if (!prevChatMessages) return;

          const i = prevChatMessages.findLastIndex(({message}) => message.id === tempId);

          return i === -1 ? prevChatMessages : prevChatMessages.toSpliced(i, 1);
        }
      )

      queryClient.setQueryData(
        chatQueryOptions(kind).queryKey,
        prevChats => {
          if (!prevChats) return;
    
          const chatIndex = prevChats.findIndex(chat => "user" in chat ? chat.user.name === chatId : chat.group.id === chatId);
    
          if (chatIndex === -1) return;
    
          const newChat = {...prevChats[chatIndex]};
    
          newChat.lastMessage = null;
    
          return prevChats.with(chatIndex, newChat as any);
        }
      )
    },
    onSuccess: (data, v, tempId) => {
      if (!tempId) return;

      queryClient.setQueryData(
        chatQueryKey,
        prevChatMessages => {
          if (!prevChatMessages) return;

          const i = prevChatMessages.findLastIndex(({message}) => message.id === tempId);

          return i === -1 ? prevChatMessages : prevChatMessages.with(i, data);
        }
      )

      queryClient.setQueryData(
        chatQueryOptions(kind).queryKey,
        prevChats => {
          if (!prevChats) return;
    
          const chatIndex = prevChats.findIndex(chat => "user" in chat ? chat.user.name === chatId : chat.group.id === chatId);
    
          if (chatIndex === -1) return;
    
          const newChat = {...prevChats[chatIndex]};
    
          Object.assign(newChat, {lastMessage: data});
    
          return prevChats.with(chatIndex, newChat as any);
        }
      )
    }
  });

  const onSubmitMessage = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    const messageContent = text.trim();

    if (!messageContent) {
      form.current!.reportValidity()
      return;
    }

    const messageFile = attachment;

    await sendMessage({content: messageContent, chat: isUser ? {name: chat.user.name} : {id: chat.group.id}, attachment: messageFile});
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.key === "Enter" && !e.shiftKey)) return
    
    e.preventDefault();

    form.current!.requestSubmit();
  }

  const handleInput = (e: InputEvent<HTMLTextAreaElement>) => {
    const target = e.target as HTMLTextAreaElement;

    setText(target.value);
  }

  return (
    <footer className="z-20 px-1 pb-1" id="input-area">
      <form id="message-form" method="POST" onSubmit={onSubmitMessage} ref={form} className="overflow-hidden bg-dark-300 rounded-3xl [&>button]:flex [&>button]:items-center has-[textarea:focus]:outline-1 has-[textarea:focus]:outline-light-900 items-end">
        <label className="flex flex-col" htmlFor="content">
          {attachment && 
            <div className="attachments flex flex-col items-start self-stretch bg-dark-400 border border-dark-200 m-0.5 p-1 rounded-3xl">
              <p className="ml-2 mb-1 mt-1 title">File Attachments:</p>
              <ul className="attachments-list flex justify-start items-center gap-0.5">
                <li className="file bg-dark-300 rounded-full flex items-center justify-center px-3 py-1">
                  <p className="filename">{attachment.name}</p>
                  {/* <p className="size">{file.size}</p> */}
                </li>
                <div 
                  className="justify-self-end ml-0.5 p-1 cursor-pointer hover:bg-dark-600 rounded-full"
                  onClick={() => setAttachment(null)}
                >
                  <svg className="size-5" xmlns="http://www.w3.org/2000/svg">
                    <use href="/icons.svg#close1"/>
                  </svg>
                </div>
              </ul>
            </div>
          }
          <div className="flex items-end p-0.5" onClick={e => e.target === e.currentTarget && input.current!.focus()}>
            <div className="flex gap-0.5 items-center [&>button]:justify-center [&>button]:aspect-square [&>button]:rounded-4xl [&>button]:flex [&>button]:items-center" onClick={e => e.target === e.currentTarget && input.current!.focus()}>
              <button 
                id="send" 
                type="submit"
                className={cn("size-11", !!text || attachment ? "bg-primary-400" : "")}
              >
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M11.5003 12H5.41872M5.24634 12.7972L4.24158 15.7986C3.69128 17.4424 3.41613 18.2643 3.61359 18.7704C3.78506 19.21 4.15335 19.5432 4.6078 19.6701C5.13111 19.8161 5.92151 19.4604 7.50231 18.7491L17.6367 14.1886C19.1797 13.4942 19.9512 13.1471 20.1896 12.6648C20.3968 12.2458 20.3968 11.7541 20.1896 11.3351C19.9512 10.8529 19.1797 10.5057 17.6367 9.81135L7.48483 5.24303C5.90879 4.53382 5.12078 4.17921 4.59799 4.32468C4.14397 4.45101 3.77572 4.78336 3.60365 5.22209C3.40551 5.72728 3.67772 6.54741 4.22215 8.18767L5.24829 11.2793C5.34179 11.561 5.38855 11.7019 5.407 11.8459C5.42338 11.9738 5.42321 12.1032 5.40651 12.231C5.38768 12.375 5.34057 12.5157 5.24634 12.7972Z" stroke="currentColor" fill="transparent" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
              <button 
                id="attach" 
                className="hover:bg-dark-200 size-10" 
                popoverTarget="file-attach-menu"
                type="button"
              >
                <svg className="clips" xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 1024 1024">
                  <path fill="currentColor" d="M779.3 196.6c-94.2-94.2-247.6-94.2-341.7 0l-261 260.8c-1.7 1.7-2.6 4-2.6 6.4s.9 4.7 2.6 6.4l36.9 36.9a9 9 0 0 0 12.7 0l261-260.8c32.4-32.4 75.5-50.2 121.3-50.2s88.9 17.8 121.2 50.2c32.4 32.4 50.2 75.5 50.2 121.2c0 45.8-17.8 88.8-50.2 121.2l-266 265.9l-43.1 43.1c-40.3 40.3-105.8 40.3-146.1 0c-19.5-19.5-30.2-45.4-30.2-73s10.7-53.5 30.2-73l263.9-263.8c6.7-6.6 15.5-10.3 24.9-10.3h.1c9.4 0 18.1 3.7 24.7 10.3c6.7 6.7 10.3 15.5 10.3 24.9c0 9.3-3.7 18.1-10.3 24.7L372.4 653c-1.7 1.7-2.6 4-2.6 6.4s.9 4.7 2.6 6.4l36.9 36.9a9 9 0 0 0 12.7 0l215.6-215.6c19.9-19.9 30.8-46.3 30.8-74.4s-11-54.6-30.8-74.4c-41.1-41.1-107.9-41-149 0L463 364L224.8 602.1A172.22 172.22 0 0 0 174 724.8c0 46.3 18.1 89.8 50.8 122.5c33.9 33.8 78.3 50.7 122.7 50.7s88.8-16.9 122.6-50.7l309.2-309C824.8 492.7 850 432 850 367.5c.1-64.6-25.1-125.3-70.7-170.9"/>
                </svg>
              </button>
              <ContextMenu id="file-attach-menu" ref={attachMenu} className="[&>ul>li>button]:bg-dark-500 [&>ul>li>button:not(.delete)]:hover:bg-dark-600">
                <MenuItem className="m-2 border border-dark-300" type="button">
                  <label 
                    htmlFor="file"
                    className="flex flex-col items-center cursor-pointer gap-1 p-2"
                  >
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="size-9">
                      <path d="M12 18V12M12 12L14 14M12 12L10 14M13 3H8.2C7.0799 3 6.51984 3 6.09202 3.21799C5.71569 3.40973 5.40973 3.71569 5.21799 4.09202C5 4.51984 5 5.0799 5 6.2V17.8C5 18.9201 5 19.4802 5.21799 19.908C5.40973 20.2843 5.71569 20.5903 6.09202 20.782C6.51984 21 7.0799 21 8.2 21H15.8C16.9201 21 17.4802 21 17.908 20.782C18.2843 20.5903 18.5903 20.2843 18.782 19.908C19 19.4802 19 18.9201 19 17.8V9M13 3L19 9M13 3V7.4C13 7.96005 13 8.24008 13.109 8.45399C13.2049 8.64215 13.3578 8.79513 13.546 8.89101C13.7599 9 14.0399 9 14.6 9H19" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                    </svg>
                    <p>Choose a file</p>
                  </label>
                  <input 
                    type="file" 
                    name="file" 
                    id="file"
                    onInput={e => {
                      const target = e.target as HTMLInputElement;

                      setAttachment(target.files![0]);
                    }}
                    hidden
                  />
                </MenuItem>
              </ContextMenu>
            </div>
            <textarea 
              className="text-input-content pl-2 min-w-0 flex-1 field-sizing-content focus:outline-0 self-center wrap-anywhere"
              name="content" 
              id="input-content"
              ref={input}
              value={text}
              required={!attachment}
              placeholder="Write a message"
              // wrap="hard"
              onInput={handleInput}
              onKeyDown={handleKeyDown}
            />
          </div>
        </label>
      </form>
    </footer>
  )
}

export default MessageInput