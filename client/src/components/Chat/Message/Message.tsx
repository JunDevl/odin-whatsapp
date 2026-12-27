import "./message.css";

import type { MessageResponse, LoggedUserResponse } from "../../../utils";
import { cn } from "../../../utils";
import { format } from "date-fns";
import { memo, useRef, useState,  } from "react";
import { getMessageFileAttachment } from "../../../actions";
import { ContextMenu, MenuItem } from "../../ContextMenu/ContextMenu";
import Markdown from "react-markdown";
import type { Root, Element } from "hast";
import remarkGfm from 'remark-gfm';
import MessageMeta from "./MessageStatus/MessageMeta";
import type { EntityKind } from "@packages/utils";

type Props = {
  message: MessageResponse
  user: LoggedUserResponse
  index: number
  selected: boolean
  kind: EntityKind
  head?: boolean
  loading?: boolean
  onMessageDelete: (message: MessageResponse, index: number) => void
  onMessageEdit: (message: MessageResponse, index: number, newContent: string) => Promise<unknown>
  onSelect?: (id: string, selected: boolean) => void
}

const Message = ({ message, user, index, selected, kind, head, loading, onMessageDelete, onMessageEdit, onSelect }: Props) => {
  const selectArrowIcon = useRef<SVGSVGElement>(null);
  const messageContextMenu = useRef<HTMLDialogElement>(null);

  const messageElement = useRef<HTMLLIElement>(null);

  const editMessageModal = useRef<HTMLDialogElement>(null);
  const messageInfoModal = useRef<HTMLDialogElement>(null);

  const [hovering, setHovering] = useState(false);
  const [menuActive, setMenuActive] = useState(false);

  const {id, content, sentAt, editedAt, sender, deletedAt, attachedFile} = message;

  const isOwn = user.name === sender.name;

  const selectCheckbox = 
    <input 
      type="checkbox" 
      name="select" 
      className={cn("select-message", !selected && "[.message:not(:hover)>&]:invisible")}
      id={`select-button${index}`}
      checked={selected}
      onChange={e => onSelect?.(message.id, e.target.checked)}
    />;

  const handleFileDownload = async () => {
    if (!attachedFile) return;

    const downloadedFile = await getMessageFileAttachment(message.id, attachedFile.fileName);

    const fileURL = URL.createObjectURL(downloadedFile);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = fileURL;
    a.download = attachedFile.fileName;

    document.body.appendChild(a);
    a.click();

    document.body.removeChild(a);
    URL.revokeObjectURL(fileURL);
  }

  return (
    <li 
      id={id}
      className={cn(
        "message px-10 flex-1 flex gap-2 relative items-center", 
        deletedAt && "deleted", 
        isOwn ? "justify-end" : "justify-start"
      )}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onClick={e => {
        if (!isOwn && !selectCheckbox) return;
        if ((e.target as HTMLElement).closest("input, button, [popover], dialog")) return;

        if (e.shiftKey && hovering) onSelect?.(message.id, !selected);
      }}
      ref={messageElement}
    >
      <dialog className="modal message-info" ref={messageInfoModal} id={`detail-message-${index}`}>
        <p>{sentAt}</p>
        <p>{editedAt ?? ""}</p>
        <p>{deletedAt ?? ""}</p>
        <button type="reset" onClick={() => {messageInfoModal.current!.close()}}>Quit</button>
      </dialog>
      <dialog className="modal edit-message" ref={editMessageModal} id={`edit-message-${index}`}>
        <form 
          onSubmit={async e => {
            e.preventDefault();

            const newContent = String(new FormData(e.target as HTMLFormElement).get("content"));

            await onMessageEdit(message, index, newContent);

            editMessageModal.current!.close();
          }}
          className="flex flex-col"
        >
          <textarea 
            className="text-input-content field-sizing-content wrap-anywhere pl-2"
            name="content" 
            id="content" 
            defaultValue={content}
            placeholder="Edit your message"
            required
          />
          <div className="buttons">
            <button 
              type="submit" 
              className="highlight"
            >
              Edit
            </button>
            <button 
              type="reset" 
              onClick={() => {editMessageModal.current!.close()}}
            >
              Cancel
            </button>
          </div>
        </form>
      </dialog>
      {isOwn && selectCheckbox}
      <article 
        className={cn(
          "message-info py-1 px-2 text-start wrap-anywhere relative box-border inline-block text-gray-100 rounded-xl max-w-[90%] border-t shadow-md/30", 
          isOwn ? "border-t-primary-500 bg-primary-300" : "border-t-dark-200 bg-dark-300",
          head && `${isOwn ? "rounded-tr-none" : "rounded-tl-none"}`,
          deletedAt && (isOwn ? "text-semantic-error-700" : "text-semantic-error-400")
        )} 
        title={`${sender.name}, ${format(sentAt, "P HH:mm:ss")}`}
      >
        <button 
          popoverTarget={`${id}-message-menu`}
          className={cn(
            "message-menu-arrow absolute right-0 top-0 rounded-full select-none size-8 bg-radial from-35% flex justify-center items-center ", 
            isOwn ? "from-primary-300" : "from-dark-300",
            (!menuActive) && "invisible [.message:hover>article>&]:visible"
          )}
        >
          <svg className="arrow-icon size-full" xmlns="http://www.w3.org/2000/svg" ref={selectArrowIcon}>
            <use href="/icons.svg#select-arrow"/>
          </svg>
        </button>
        <ContextMenu 
          id={`${id}-message-menu`}
          className="message-menu [&>ul>li>button]:bg-dark-500 [&>ul>li>button:not(.delete)]:hover:bg-dark-600"
          ref={messageContextMenu}
          onToggle={(e) => setMenuActive(e.newState === "open" ? true : false)}
          onBeforeToggle={() => {
            selectArrowIcon.current!.classList.toggle("open");
          }}
        >
          {isOwn && <>
            <MenuItem name="edit" onClick={() => editMessageModal.current!.showModal()}>
              <svg xmlns="http://www.w3.org/2000/svg">
                <use href="/icons.svg#edit-pencil"/>
              </svg>
            </MenuItem>
            <MenuItem 
              name="delete" 
              className="hover:bg-semantic-error-600"
              onClick={() => onMessageDelete(message, index)}
            >
              <svg xmlns="http://www.w3.org/2000/svg">
                <use href="/icons.svg#delete-trash-can"/>
              </svg>
            </MenuItem>
            <MenuItem name="info" onClick={() => messageInfoModal.current!.showModal()}>
              <svg xmlns="http://www.w3.org/2000/svg">
                <use href="/icons.svg#info"/>
              </svg>
            </MenuItem>
          </>}
          <MenuItem name="share">
            <svg xmlns="http://www.w3.org/2000/svg">
              <use href="/icons.svg#share"/>
            </svg>
          </MenuItem>
        </ContextMenu>
        {kind === "group" && head && !isOwn &&
          <div className="sender text-xs text-light-600">
            {message.sender.profile_name}
          </div>
        }
        {attachedFile && 
          <div 
            className={cn(
              "p-4 rounded-md cursor-pointer",
              isOwn ? "bg-primary-200" : "bg-dark-400"
            )}
            onClick={handleFileDownload}
          >
            {`${attachedFile.fileName} (${(attachedFile.sizeBytes / 1000000).toFixed(2)}mb)`}
          </div>
        }
        <div className="text-content flow-root">
          <Markdown
            rehypePlugins={[
              () => (tree: Root) => {
                const last = tree.children[tree.children.length - 1];

                let paragraph: Element;

                if (last.type === "element" && last.tagName === "p") {
                  paragraph = last;
                } else {
                  paragraph = { type: "element", tagName: "p", properties: {}, children: [] };
                  tree.children.push(paragraph);
                }

                paragraph.children.push({
                  type: "element",
                  tagName: "span",
                  properties: { className: ["message-metadata"] },
                  children: [],
                });
              }
            ]}
            remarkPlugins={[remarkGfm]}
            components={{
              span({ node, className, children, ...props }) {
                if (className?.split(" ").includes("message-metadata")) {
                  return (
                    <MessageMeta
                      isOwn={isOwn}
                      message={message}
                      loading={loading}
                      className="text-xs float-right ml-3 mt-2 inline-flex justify-between items-center gap-1"
                    >
                      <span>{format(sentAt, "HH:mm")}</span>
                    </MessageMeta>
                  );
                }

                return <span className={className} {...props}>{children}</span>;
              },
            }}
          >
            {deletedAt ? "Message has been deleted." : content}
          </Markdown>
        </div>
      </article>
      {!isOwn && selectCheckbox}
    </li>
  )
}

export default memo(Message);