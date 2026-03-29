// Helper to split path for breadcrumb
export const splitPath = (path: string) => path.split(/[\\/]/).filter(Boolean);

/** 路径最后一段（含扩展名），不含末尾分隔符 */
export function basenamePath(fullPath: string): string {
    const t = fullPath.replace(/[\\/]+$/, "");
    const win = t.match(/^([A-Za-z]:)(.*)$/);
    if (win) {
        const rest = win[2].replace(/^[\\/]+/, "");
        if (!rest) return "";
        const segs = rest.split(/[\\/]/);
        return segs[segs.length - 1] ?? rest;
    }
    const segs = t.split(/[\\/]/).filter(Boolean);
    return segs[segs.length - 1] ?? "";
}

/** 父目录路径（与 joinPath / basenamePath 约定一致） */
export function dirnamePath(fullPath: string): string {
    const t = fullPath.replace(/[\\/]+$/, "");
    const win = t.match(/^([A-Za-z]:)(.*)$/);
    if (win) {
        const drive = win[1];
        const rest = win[2].replace(/^[\\/]+/, "");
        if (!rest) return `${drive}\\`;
        const norm = rest.replace(/\//g, "\\");
        const idx = Math.max(norm.lastIndexOf("\\"), norm.lastIndexOf("/"));
        if (idx <= 0) return `${drive}\\`;
        return `${drive}\\${norm.slice(0, idx)}`;
    }
    const idx = Math.max(t.lastIndexOf("/"), t.lastIndexOf("\\"));
    if (idx <= 0) return t.startsWith("/") ? "/" : ".";
    return t.slice(0, idx) || "/";
}

// Helper to join paths (cross-platform)
export function joinPath(currentPath: string, name: string) {
    // Remove trailing slashes
    const cleanPath = currentPath.replace(/[\\/]+$/, "");

    if (cleanPath.match(/^([A-Za-z]:)?\\/)) {
        return cleanPath + "\\" + name; // Windows
    }
    return cleanPath + "/" + name; // Unix
}

// Helper to format file size
export const formatSize = (size?: number) => {
    if (size === undefined || size === null) return "";
    if (size === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(size) / Math.log(1024));
    return (size / Math.pow(1024, i)).toFixed(2) + " " + units[i];
};
