export type CsvQuery = {
  id: number;
	model: string;
	vbs: string;  
	vbsAvgPeriod: string;  // Changed from AvgPeriod to match frontend naming
	leakSize: string;
	leakLeg: string;
	leakDistance?: string; 
  StartTime: Date; 
	EndTime: Date 
};

export type SeriesMeta = { key: string; file: string; tag?: string | null; count: number };

export type BackendReportResponse = {
  LDSystemServers?: string;
  ldSystemServers?: string;
  LDSystemInstallationDrive?: string;
  ldSystemInstallationDrive?: string;
  model: string;
  startStamp?: string | null;
  folder: string;
  seriesCount?: number;
  seriesMeta?: SeriesMeta[];
  points?: Array<Record<string, any>>;
  groupedSeries?: Record<string, Array<{ Key?: string; key?: string }>>;
  filesByEndWord?: Record<string, Array<{ Key?: string; key?: string }>>;
};

export type TreeChild2 = {
  id: string;
  label: string;
  kind: 'Value' | 'Quality' | string;
  key?: string;
  file?: string;
  tag?: string | null;
};

export type TreeNode2 = {
  id: string;
  label: string;
  group?: string | null;
  updatedAtUtc?: string | null;
  children: TreeChild2[];
};

export type TreeNode3 = {
  id: string;
  label: string;
  kind: string;
  updatedAtUtc?: string | null;
  children: TreeNode3[];
  key?: string;
  file?: string;
  tag?: string | null;
  value?: string | null;
};

// New TreeNode type from backend
export type TreeNodeIndex<T = any> = {
  key: string;
  label: string;
  type: string; // "group" | "instrument" | etc.
  data?: T | null;
  children?: TreeNodeIndex<T>[] | null;
};

export type TrendsResponse = {
  LDSystemServers?: string;
  LDSystemInstallationDrive?: string;
  model: string;
  startStamp?: string | null;
  folder: string;
  success?: boolean;
  tree?: TreeNode[]; // New tree structure
  treeByKind?: {
    groupedByBase: TreeNode2[];
    threeLevel: TreeNode3[];
  };
};
