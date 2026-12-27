import "./arrow.css";

import type { ComponentProps } from "react";
import { cn } from "../../utils";

type Props = Omit<ComponentProps<"svg">, "viewBox" | "fill" | "xlmns">;

const Arrow = ({className, ...props}: Props) => {
  return (
    <svg {...props} className={cn(className, "arrow")} viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path className="shaft" d="M7 12H25" pathLength="1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1" strokeDashoffset="1"/>
      <path className="head" d="M25 12L18 6" pathLength="1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1" strokeDashoffset="1"/>
      <path className="head" d="M25 12L18 18" pathLength="1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1" strokeDashoffset="1"/>
    </svg>
  )
}

export default Arrow