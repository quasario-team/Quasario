import { api } from "./client";

// Phase 10: the ADMIN manages the lists people choose from (cities, job fields, job titles).
// Laravel wraps each answer in { data: ... }, so we return response.data.data.
// Phase 28: every add / rename sends the Arabic name and the English one (nameEn, may be empty).
// Each row also has name_ar and name_en (name is the one shown in the language of the page).

// { cities: [{ id, name, profiles_count, events_count, areas: [{ id, city_id, name, profiles_count }] }],
//   job_categories: [{ id, name, job_titles: [{ id, job_category_id, name, profiles_count }] }] }
export async function getAdminLookups() {
  const response = await api.get("/admin/lookups");
  return response.data.data;
}

// ---------- cities ----------
export async function addCity(name, nameEn) {
  await api.post("/admin/cities", { name, name_en: nameEn || null });
}
export async function renameCity(id, name, nameEn) {
  await api.patch(`/admin/cities/${id}`, { name, name_en: nameEn || null });
}
export async function deleteCity(id) {
  await api.delete(`/admin/cities/${id}`);
}

// ---------- areas (inside a city) ----------
export async function addArea(cityId, name, nameEn) {
  await api.post(`/admin/cities/${cityId}/areas`, { name, name_en: nameEn || null });
}
export async function renameArea(id, name, nameEn) {
  await api.patch(`/admin/areas/${id}`, { name, name_en: nameEn || null });
}
export async function deleteArea(id) {
  await api.delete(`/admin/areas/${id}`);
}

// ---------- job fields ----------
export async function addJobCategory(name, nameEn) {
  await api.post("/admin/job-categories", { name, name_en: nameEn || null });
}
export async function renameJobCategory(id, name, nameEn) {
  await api.patch(`/admin/job-categories/${id}`, { name, name_en: nameEn || null });
}
export async function deleteJobCategory(id) {
  await api.delete(`/admin/job-categories/${id}`);
}

// ---------- job titles (a new title goes INSIDE its field) ----------
export async function addJobTitle(categoryId, name, nameEn) {
  await api.post(`/admin/job-categories/${categoryId}/job-titles`, { name, name_en: nameEn || null });
}
export async function renameJobTitle(id, name, nameEn) {
  await api.patch(`/admin/job-titles/${id}`, { name, name_en: nameEn || null });
}
export async function deleteJobTitle(id) {
  await api.delete(`/admin/job-titles/${id}`);
}

// ---------- phase 17: the default card picture of a job field ----------
export async function uploadJobCategoryImage(id, file) {
  // A file cannot go as JSON: FormData sends it as multipart/form-data.
  const form = new FormData();
  form.append("image", file);
  await api.post(`/admin/job-categories/${id}/image`, form);
}
export async function resetJobCategoryImage(id) {
  await api.delete(`/admin/job-categories/${id}/image`);
}
