import { cn, type MessageResponse } from "../../../../utils";
import Arrow from "../../../Arrow/Arrow";
import type { ComponentProps, ReactNode } from "react";

type Props = {
  isOwn: boolean
  message: MessageResponse
  loading?: boolean
  children?: ReactNode
} & ComponentProps<"span">

const MessageMeta = ({isOwn, message, loading, children, ...props}: Props) => {
  const {deletedAt} = message;
  const {className, ...rest} = props;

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
    <span {...props} className={cn(className, "message-metadata")}>
      {children}
      <span>{renderMessageStatus()}</span>
    </span>
  )
}

export default MessageMeta