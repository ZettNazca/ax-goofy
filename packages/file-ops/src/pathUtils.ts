/** 路径目录名（不依赖 Node path，供浏览器/Jest 使用） */
export const pathDirname = (filePath: string): string => {
  const norm = filePath.replace(/\\/g, "/");
  const idx = norm.lastIndexOf("/");
  if (idx <= 0) return "/";
  return norm.slice(0, idx) || "/";
};

/** 路径文件名 */
export const pathBasename = (filePath: string): string => {
  const norm = filePath.replace(/\\/g, "/");
  const idx = norm.lastIndexOf("/");
  return idx >= 0 ? norm.slice(idx + 1) : norm;
};

/** 拼接目录与文件名 */
export const pathJoin = (dir: string, name: string): string => {
  if (!dir) return name;
  const sep = dir.includes("\\") ? "\\" : "/";
  if (dir.endsWith(sep) || dir.endsWith("/")) return `${dir}${name}`;
  return `${dir}${sep}${name}`;
};
