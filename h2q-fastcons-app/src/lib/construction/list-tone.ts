export function rowWash(index: number) {
  return index % 2 === 0 ? "bg-white" : "bg-[#FFEDD5]";
}

const FOLDERS = [
  { head: "bg-orange-100 text-orange-950", line: "border-orange-400", chip: "bg-white text-orange-900" },
  { head: "bg-sky-100 text-sky-950", line: "border-sky-400", chip: "bg-white text-sky-900" },
  { head: "bg-emerald-100 text-emerald-950", line: "border-emerald-400", chip: "bg-white text-emerald-900" },
  { head: "bg-violet-100 text-violet-950", line: "border-violet-400", chip: "bg-white text-violet-900" },
] as const;

export function folderTone(index: number) {
  return FOLDERS[index % FOLDERS.length];
}
