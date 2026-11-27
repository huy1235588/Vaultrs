/**
 * MainLayout — Application shell with sidebar, header, and main content area.
 */
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";

interface MainLayoutProps {
    children: React.ReactNode;
    onAddItem?: () => void;
    onAddCollection?: () => void;
    onOpenSettings?: () => void;
}

export function MainLayout({
    children,
    onAddItem,
    onAddCollection,
    onOpenSettings,
}: MainLayoutProps) {
    return (
        <div className="flex h-screen overflow-hidden bg-background">
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-1.5 focus:text-sm focus:font-medium focus:text-primary-foreground"
            >
                Skip to content
            </a>

            <Sidebar onOpenSettings={onOpenSettings} />

            <main className="flex flex-1 flex-col overflow-hidden">
                <Header
                    onAddItem={onAddItem}
                    onAddCollection={onAddCollection}
                />

                <div
                    id="main-content"
                    className="flex-1 overflow-y-auto p-6 lg:p-8"
                >
                    {children}
                </div>
            </main>
        </div>
    );
}

export default MainLayout;
