import { SystemView } from "@/components/system/system-view";

export const metadata = { title: "How it works · Frontpage" };

export default function SystemPage() {
  return (
    <div className="flex-1 overflow-y-auto">
      <SystemView />
    </div>
  );
}
