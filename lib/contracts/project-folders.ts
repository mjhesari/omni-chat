export interface ProjectFolderListing {
  path: string;
  parentPath: string | null;
  rootPath: string;
  homePath: string;
  folders: { name: string; path: string }[];
  truncated: boolean;
}
