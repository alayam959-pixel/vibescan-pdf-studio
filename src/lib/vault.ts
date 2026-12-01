import { get, set, del, keys } from "idb-keyval";

export type VaultDoc = { id: string; name: string; folder: string; fav: boolean; created: number; size: number; pages: number; thumb: string };
export type Folder = { id: string; name: string; color: string };

export const FOLDER_COLORS = ["var(--tool-scan)", "var(--tool-ocr)", "var(--tool-merge)", "var(--tool-sign)", "var(--tool-pro)", "var(--tool-id)"];

export async function listDocs(): Promise<VaultDoc[]> {
  const ks = (await keys()).filter((k) => typeof k === "string" && k.startsWith("meta:"));
  const docs = await Promise.all(ks.map((k) => get<VaultDoc>(k)));
  return docs.filter((d): d is VaultDoc => !!d).sort((a, b) => b.created - a.created);
}
export async function saveDoc(name: string, blob: Blob, pages: number, thumb = "", folder = ""): Promise<VaultDoc> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const doc: VaultDoc = { id, name: name.endsWith(".pdf") ? name : `${name}.pdf`, folder, fav: false, created: Date.now(), size: blob.size, pages, thumb };
  await set(`blob:${id}`, blob);
  await set(`meta:${id}`, doc);
  return doc;
}
export const updateDoc = (d: VaultDoc) => set(`meta:${d.id}`, d);
export const getBlob = (id: string) => get<Blob>(`blob:${id}`);
export async function deleteDoc(id: string) { await del(`blob:${id}`); await del(`meta:${id}`); }
export async function listFolders(): Promise<Folder[]> { return (await get<Folder[]>("folders")) ?? []; }
export const saveFolders = (f: Folder[]) => set("folders", f);

export async function shareBlob(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type || "application/pdf" });
  if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  downloadBlob(blob, name);
}
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
