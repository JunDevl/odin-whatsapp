import { Suspense, type ComponentProps, type RefObject } from "react";
import { cn } from "../../utils";
import { useNavigate, useParams } from "react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { joinGroup } from "../../actions";
import { ErrorBoundary } from "react-error-boundary";
import { chatQueryOptions, invitingGroupQueryOptions } from "../../query-options";
import { handleError, PromiseError } from "@packages/utils";

type Props = {
  ref: RefObject<HTMLDialogElement | null>
} & Omit<ComponentProps<"dialog">, "ref">

const GroupInvitationModal = ({className, ...props}: Props) => {
  const params = useParams();

  const joinGroupID = params.groupID!;

  const {data: group, error} = useSuspenseQuery(invitingGroupQueryOptions(joinGroupID))

  const navigate = useNavigate();
  const modal = props.ref;
  const queryClient = useQueryClient();

  return (
    <dialog {...props} className={cn("modal", className)}>
      <ErrorBoundary fallback={
        <p>
          Something went wrong.

          {error && error.stack}
        </p>
      }>
        <Suspense fallback={<p>Loading group...</p>}>
          <h3>
            You've been invited to <span>{group.name}!</span>
            <br />
            Want to join in?
          </h3>

          <div className="buttons flex justify-center">
            <button 
              onClick={async () => {
                const joined = await handleError(joinGroup(group.id));

                if (joined instanceof PromiseError) throw new Error(joined.error);

                queryClient.fetchQuery(chatQueryOptions("group") as any);

                return await navigate("/chat/groups");
              }}
              className="button bg-primary-500 hover:bg-primary-600 active:bg-primary-400"
            >
              Join
            </button>
            <button 
              onClick={async () => {
                modal.current!.close();
                return await navigate("/chat/groups");
              }}
              className="button"
            >
              Cancel
            </button>
          </div>
        </Suspense>
      </ErrorBoundary>
    </dialog>
  )
}

export default GroupInvitationModal