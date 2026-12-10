import { AppSidebar, MobileTopBar } from "@/components/shell/app-sidebar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden">
      <AppSidebar />
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <MobileTopBar />
        {children}
      </main>
    </div>
  );
}
