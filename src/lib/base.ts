/** Berkas publik relatif terhadap tempat situs dipasang ("/" di Vercel, "./" di pratinjau). */
export const pub = (path: string) => import.meta.env.BASE_URL + path;
