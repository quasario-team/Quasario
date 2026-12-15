import { api } from "./client";

// Phase 27: the Pages of a profile (text, pictures, video, file box).

// ---- what a visitor sees
export async function getProfilePages(profileId) {
  const response = await api.get(`/profiles/${profileId}/pages`);
  return response.data.data;
}

export async function getPage(pageId) {
  const response = await api.get(`/pages/${pageId}`);
  return response.data.data;
}

// ---- the owner
export async function getMyPages(profileId) {
  const response = await api.get(`/me/profiles/${profileId}/pages`);
  return { pages: response.data.data, limit: response.data.meta.limit };
}

export async function createPage(profileId, title) {
  const response = await api.post(`/me/profiles/${profileId}/pages`, { title });
  return response.data.data;
}

export async function getMyPage(pageId) {
  const response = await api.get(`/me/pages/${pageId}`);
  return response.data.data;
}

export async function updatePage(pageId, changes) {
  const response = await api.patch(`/me/pages/${pageId}`, changes);
  return response.data.data;
}

// The cover picture and the background of a page (a picture or a moving file, 5 MB at most).
export async function setPageCover(pageId, image) {
  const form = new FormData();
  form.append("image", image);
  const response = await api.post(`/me/pages/${pageId}/cover`, form);
  return response.data.data;
}

export async function clearPageCover(pageId) {
  const response = await api.delete(`/me/pages/${pageId}/cover`);
  return response.data.data;
}

export async function setPageThumb(pageId, image) {
  const form = new FormData();
  form.append("image", image);
  const response = await api.post(`/me/pages/${pageId}/thumb`, form);
  return response.data.data;
}

export async function clearPageThumb(pageId) {
  const response = await api.delete(`/me/pages/${pageId}/thumb`);
  return response.data.data;
}

export async function setPageBackground(pageId, file, dim) {
  const form = new FormData();
  form.append("file", file);
  form.append("dim", String(dim));
  const response = await api.post(`/me/pages/${pageId}/background`, form);
  return response.data.data;
}

export async function deletePage(pageId) {
  await api.delete(`/me/pages/${pageId}`);
}

// A new block at the end. A video or sound file goes in a FormData envelope
// (under "video" or "audio", the same word as the type).
export async function addBlock(pageId, data, file = null) {
  let body = data;
  if (file) {
    body = new FormData();
    Object.entries(data).forEach(([key, value]) => body.append(key, value));
    body.append(data.type === "audio" ? "audio" : "video", file);
  }
  const response = await api.post(`/me/pages/${pageId}/blocks`, body);
  return response.data.data;
}

export async function updateBlock(pageId, blockId, changes) {
  const response = await api.patch(`/me/pages/${pageId}/blocks/${blockId}`, changes);
  return response.data.data;
}

export async function deleteBlock(pageId, blockId) {
  await api.delete(`/me/pages/${pageId}/blocks/${blockId}`);
}

export async function addBlockItem(pageId, blockId, image, words = {}) {
  const form = new FormData();
  form.append("image", image);
  Object.entries(words).forEach(([key, value]) => {
    if (value) form.append(key, value);
  });
  const response = await api.post(`/me/pages/${pageId}/blocks/${blockId}/items`, form);
  return response.data.data;
}

export async function updateBlockItem(pageId, blockId, itemId, words) {
  const response = await api.patch(
    `/me/pages/${pageId}/blocks/${blockId}/items/${itemId}`,
    words,
  );
  return response.data.data;
}

export async function deleteBlockItem(pageId, blockId, itemId) {
  await api.delete(`/me/pages/${pageId}/blocks/${blockId}/items/${itemId}`);
}

// ---- the file box
export async function addFolder(pageId, name) {
  const response = await api.post(`/me/pages/${pageId}/folders`, { name });
  return response.data.data;
}

export async function renameFolder(pageId, folderId, name) {
  const response = await api.patch(`/me/pages/${pageId}/folders/${folderId}`, { name });
  return response.data.data;
}

export async function deleteFolder(pageId, folderId) {
  await api.delete(`/me/pages/${pageId}/folders/${folderId}`);
}

export async function addFile(pageId, folderId, file) {
  const form = new FormData();
  form.append("file", file);
  const response = await api.post(`/me/pages/${pageId}/folders/${folderId}/files`, form);
  return response.data.data;
}

export async function deleteFile(pageId, folderId, fileId) {
  await api.delete(`/me/pages/${pageId}/folders/${folderId}/files/${fileId}`);
}

// One visit of a page (the owner's own visits are not counted by Laravel).
export async function recordPageView(pageId) {
  await api.post(`/pages/${pageId}/view`);
}

// The new order of ALL the blocks (drag and drop in the builder). Returns the whole page.
export async function reorderBlocks(pageId, ids) {
  const response = await api.put(`/me/pages/${pageId}/blocks/order`, { ids });
  return response.data.data;
}

// A copy of a block (with its pictures) right after it. Returns the whole page.
export async function copyBlock(pageId, blockId) {
  const response = await api.post(`/me/pages/${pageId}/blocks/${blockId}/copy`);
  return response.data.data;
}

// A picture from the device behind one section (5 MB at most). Returns the block.
export async function setBlockBackground(pageId, blockId, image) {
  const form = new FormData();
  form.append("image", image);
  const response = await api.post(`/me/pages/${pageId}/blocks/${blockId}/background`, form);
  return response.data.data;
}

export async function clearBlockBackground(pageId, blockId) {
  const response = await api.delete(`/me/pages/${pageId}/blocks/${blockId}/background`);
  return response.data.data;
}
