import { AgentTaskPage } from "@/features/agent/task-page";
export const metadata = { title: "Project inspection | OmniDesk" };
export default async function AgentTaskRoute({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  const { taskId } = await params;
  return <AgentTaskPage key={taskId} taskId={taskId} />;
}
