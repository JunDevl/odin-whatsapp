import "./message.css";

import type { MessageResponse, LoggedUserResponse } from "../../../utils";
import { cn } from "../../../utils";
import { format } from "date-fns";
import { memo, useRef, useState,  } from "react";
import { getMessageFileAttachment } from "../../../actions";
import { ContextMenu, MenuItem } from "../../ContextMenu/ContextMenu";
import Arrow from "../../Arrow/Arrow";
import Markdown from "react-markdown";
import type { Root, Element } from "hast";
import remarkGfm from 'remark-gfm';

type Props = {
  message: MessageResponse
  user: LoggedUserResponse
  index: number
  selected: boolean
  head?: boolean
  loading?: boolean
  onMessageDelete: (message: MessageResponse, index: number) => void
  onMessageEdit: (message: MessageResponse, index: number, newContent: string) => Promise<unknown>
  onSelect?: (id: string, selected: boolean) => void
}

const Message = ({ message, user, index, selected, head, loading, onMessageDelete, onMessageEdit, onSelect }: Props) => {
  const selectArrowIcon = useRef<SVGSVGElement>(null);
  const messageContextMenu = useRef<HTMLDialogElement>(null);

  const messageElement = useRef<HTMLLIElement>(null);

  const editMessageModal = useRef<HTMLDialogElement>(null);
  const messageInfoModal = useRef<HTMLDialogElement>(null);

  const [hovering, setHovering] = useState<"row" | "message" | null>(null);
  const [menuActive, setMenuActive] = useState(false);

  const {id, content, sentAt, editedAt, sender, deletedAt, attachedFile} = message;

  const isOwn = user.name === sender.name;

  const selectCheckbox = 
    <input 
      type="checkbox" 
      name="select" 
      className="select-message" 
      id={`select-button${index}`}
      checked={selected}
      onChange={e => onSelect?.(message.id, e.target.checked)}
      hidden={hovering !== "row" && !selected}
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

  const renderMessageStatus = () => {
    if (!isOwn) return <></>;

    if (deletedAt) return <svg className="w-3 h-3" xmlns="http://www.w3.org/2000/svg">
      <use href="/icons.svg#close2"/>
    </svg>

    if (loading) return <svg className="w-3 h-3" xmlns="http://www.w3.org/2000/svg">
      <use href="/icons.svg#sine-load"/>
    </svg>

    return <Arrow className="w-3 h-3"/>;
  }

  return (
    <li 
      id={id}
      className={cn(
        "message px-10 flex-1 flex gap-2 relative items-center", 
        deletedAt && "deleted", 
        isOwn ? "justify-end" : "justify-start"
      )}
      onMouseEnter={() => setHovering("row")}
      onMouseLeave={() => setHovering(null)}
      onClick={e => {
        if (!isOwn && !selectCheckbox) return;
        if ((e.target as HTMLElement).closest("input, button, [popover], dialog")) return;

        if (e.shiftKey && hovering === "row") onSelect?.(message.id, !selected);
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
        <form onSubmit={async e => {
          e.preventDefault();

          const newContent = String(new FormData(e.target as HTMLFormElement).get("content"));

          await onMessageEdit(message, index, newContent);

          editMessageModal.current!.close();
        }}>
          <input type="text" name="content" id="content" defaultValue={content} />
          <button type="submit" className="highlight">Edit</button>
          <button type="reset" onClick={() => {editMessageModal.current!.close()}}>Cancel</button>
        </form>
      </dialog>
      {isOwn && selectCheckbox}
      <article 
        className={cn(
          "message-info py-1 px-2 text-start wrap-anywhere relative box-border inline-block text-gray-100 rounded-xl max-w-[60%] whitespace-pre-wrap", 
          isOwn ? "bg-primary-400" : "bg-dark-200",
          head && `${isOwn ? "rounded-tr-none" : "rounded-tl-none"}`,
          deletedAt && "text-semantic-error-600"
        )} 
        title={`${sender.name}, ${format(sentAt, "P HH:mm:ss")}`}
        onMouseEnter={() => setHovering("message")}
        onMouseLeave={(e) => (e.relatedTarget as HTMLElement).matches("li.message") ? setHovering("row") : setHovering(null)}
      >
        <button 
          popoverTarget={`${id}-message-menu`}
          className={cn(
            "message-menu-arrow absolute right-0 top-0 rounded-full select-none size-8 bg-radial from-35% flex justify-center items-center", 
            isOwn ? "from-primary-400" : "from-dark-200",
            (!menuActive && !hovering) && "invisible"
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
              className="hover:bg-semantic-error-200"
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

        {attachedFile && 
          <div 
            className={cn(
              "p-4 rounded-md cursor-pointer",
              isOwn ? "bg-primary-300" : "bg-dark-300"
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
                    <span className="message-metadata text-xs float-right ml-3 mt-2 inline-flex justify-between items-center gap-1">
                      <span>{format(sentAt, "HH:mm")}</span>
                      <span>{renderMessageStatus()}</span>
                    </span>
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