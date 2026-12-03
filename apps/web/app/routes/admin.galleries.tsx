import { requireValidAdminSession } from "~/lib/admin-auth.server";
import { getGalleryDb } from "~/lib/gallery-db.server";
import type { Route } from "./+types/admin.galleries";
import { useState } from "react";
import { AdminIcon, AdminNavigation } from "../components/admin/AdminWorkspace";
import listStyles from "./admin.galleries.module.css";
import { Link } from "react-router";
import styles from "./admin.module.css";
import { formatEuropeanDate } from "~/lib/date";

export function meta() {
  return [{ title: "Sempra Admin | Galeries" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  await requireValidAdminSession(request);
  const db = getGalleryDb();
  const galleries = db.prepare(`
    SELECT g.id, g.public_id, g.bride_names, g.wedding_date, g.status, g.created_at,
           COUNT(m.id) as media_count
    FROM galleries g
    LEFT JOIN gallery_media m ON m.gallery_id = g.id
    GROUP BY g.id
    ORDER BY g.created_at DESC
  `).all() as Array<{
    id: string;
    public_id: string;
    bride_names: string;
    wedding_date: string;
    status: string;
    created_at: number;
    media_count: number;
  }>;

  return { galleries };
}

const statuses = [
  { value: "all", label: "Toutes" },
  { value: "published", label: "Publiées" },
  { value: "draft", label: "Brouillons" },
  { value: "archived", label: "Archivées" },
] as const;
type Filter = (typeof statuses)[number]["value"];

function searchable(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr");
}

export default function AdminGalleries({ loaderData }: Route.ComponentProps) {
  const { galleries } = loaderData;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const terms = searchable(query).trim().split(/\s+/).filter(Boolean);
  const matching = galleries.filter(gallery => {
    const haystack = searchable(`${gallery.bride_names} ${gallery.public_id} ${gallery.wedding_date} ${formatEuropeanDate(gallery.wedding_date, "fr")}`);
    return (filter === "all" || gallery.status === filter) && terms.every(term => haystack.includes(term));
  });

  return (
    <div className={styles.adminPage}>
      <AdminNavigation />
      <main className={listStyles.page}>
        <header className={listStyles.header}>
          <div>
            <p className={listStyles.eyebrow}>Espace clients</p>
            <h1>Galeries clients</h1>
            <p>Créez les galeries privées et gérez leurs médias et accès.</p>
          </div>
          <Link to="/admin/galleries/new" className={listStyles.primary}><AdminIcon name="plus" /> Nouvelle galerie</Link>
        </header>

        {galleries.length > 0 && (
          <section aria-label="Rechercher et filtrer les galeries" className={listStyles.filters}>
            <label htmlFor="admin-gallery-search" className={listStyles.search}>
              <span>Rechercher une galerie</span>
              <span className={listStyles.searchField}>
                <AdminIcon name="search" />
                <input id="admin-gallery-search" type="search" placeholder="Nom, date ou identifiant" value={query} onChange={(event) => setQuery(event.target.value)} />
              </span>
            </label>
            <div className={listStyles.chips} role="group" aria-label="Filtrer par statut">
              {statuses.map(status => (
                <button key={status.value} type="button" aria-pressed={filter === status.value} onClick={() => setFilter(status.value)}>
                  {status.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {matching.length > 0 ? (
          <>
            <p className={listStyles.resultCount} role="status">{matching.length} {matching.length === 1 ? "galerie" : "galeries"}</p>
            <ul className={listStyles.grid} aria-label="Galeries clients">
              {matching.map(gallery => (
                <li key={gallery.id} className={listStyles.card}>
                  <div className={listStyles.cardTop}>
                    <h2>{gallery.bride_names}</h2>
                    <span className={`${styles.statusPill} ${gallery.status === "published" ? styles.statusPillPublished : gallery.status === "draft" ? styles.statusPillDraft : styles.statusPillArchived}`}>
                      {gallery.status === "published" ? "Publiée" : gallery.status === "draft" ? "Brouillon" : "Archivée"}
                    </span>
                  </div>
                  <dl className={listStyles.metadata}>
                    <div><dt>Mariage</dt><dd>{formatEuropeanDate(gallery.wedding_date, "fr")}</dd></div>
                    <div><dt>Médias</dt><dd>{gallery.media_count}</dd></div>
                    <div className={listStyles.identifier}><dt>Identifiant public</dt><dd><code>{gallery.public_id}</code></dd></div>
                  </dl>
                  <div className={listStyles.actions}>
                    <Link to={`/admin/galleries/${gallery.id}`} className={listStyles.primary}>Modifier</Link>
                    <a href={`/fr/galerie/${gallery.public_id}`} target="_blank" rel="noopener noreferrer" className={listStyles.secondary}>Voir côté client ↗</a>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className={listStyles.empty} role="status">
            <AdminIcon name="gallery" />
            <strong>{galleries.length ? "Aucune galerie ne correspond." : "Aucune galerie pour le moment."}</strong>
            <p>{galleries.length ? "Essayez une autre recherche ou retirez les filtres." : "Créez votre première galerie pour ajouter les médias d’un mariage."}</p>
            {galleries.length > 0 && <button className={listStyles.secondary} type="button" onClick={() => { setQuery(""); setFilter("all"); }}>Réinitialiser les filtres</button>}
          </div>
        )}
      </main>
    </div>
  );
}
