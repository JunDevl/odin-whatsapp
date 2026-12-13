import type { ComponentProps } from "react";
import "./spinner.css";
import { cn } from "../../utils";

type Props = Omit<ComponentProps<"svg">, "fill" | "xmlns" | "viewBox" | "preserveAspectRatio">;

const Spinner = ({className, ...props}: Props) => {
  return (
    <svg {...props} className={cn(className, "loading-spinner")} fill="currentColor" xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" preserveAspectRatio="xMidYMid">
      <circle fill="none" stroke="currentColor"></circle>
    </svg>
  )
}

export default Spinner