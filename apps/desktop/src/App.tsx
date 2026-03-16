import React, { useEffect } from "react";
import { useAppDispatch } from "./app/hooks";
import { SplitterLayout, ThemeSwitcher } from "@commando/ui";
import "@commando/ui/styles";
import "./App.scss";
import FilePane from "./components/FilePane";
import { fetchDirectory } from "./app/fileManagerSlice";
import { getHomeDir, onMenuAction } from "./api/tauri-bridge";

const App: React.FC = () => {
    const dispatch = useAppDispatch();

    useEffect(() => {
        getHomeDir().then((homeDir) => {
            dispatch(fetchDirectory({ paneIndex: 0, path: homeDir }));
            dispatch(fetchDirectory({ paneIndex: 1, path: homeDir }));
        });

        const unlistenPromise = onMenuAction((action: string) => {
            switch (action) {
                case "new-tab":
                    alert("New Tab (from native menu)");
                    break;
                case "open":
                    alert("Open... (from native menu)");
                    break;
                case "save":
                    alert("Save (from native menu)");
                    break;
                case "reload":
                    window.location.reload();
                    break;
                case "toggle-fullscreen":
                    alert("Toggle Full Screen (from native menu)");
                    break;
                default:
                    break;
            }
        });

        return () => {
            unlistenPromise.then((unlisten) => unlisten());
        };
    }, [dispatch]);

    return (
        <ThemeSwitcher>
            <div className="flex flex-col h-full w-full bg-white dark:bg-gray-900">
                {/* Main Content */}
                <div className="flex-1 flex h-full w-full overflow-hidden">
                    <div className="h-full w-full overflow-hidden">
                        <SplitterLayout primaryIndex={0} percentage>
                            <FilePane paneIndex={0} />
                            <FilePane paneIndex={1} />
                        </SplitterLayout>
                    </div>
                </div>
            </div>
        </ThemeSwitcher>
    );
};

export default App;
