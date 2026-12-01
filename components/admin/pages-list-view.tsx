"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import {
  Braces,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Upload,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { apiDelete, apiPatch, apiPost, fetcher } from "@/lib/api"
import { parseDestinationDocumentJsonText } from "@/lib/destination-json-schema"
import { slugifyDestinationId } from "@/lib/destinations"
import { slugifyBlogId } from "@/lib/blog/cms"
import { PageHeader } from "@/components/admin/page-header"
import {
  BlogCatalogManagerDialog,
  useBlogCatalog,
} from "@/components/admin/blog-catalog-manager"

type AdminPageRow = {
  slug: string
  label: string
  path: string
  title: string
  updatedAt: string | null
  fromDatabase: boolean
  canDelete: boolean
  canReset: boolean
  isCustomDestination: boolean
  isCustomBlog?: boolean
  isDestination: boolean
  isBlog?: boolean
  featured: boolean
}

function PageRowActions({
  page,
  layout,
  onDelete,
  onReset,
  onToggleFeatured,
  featuring,
}: {
  page: AdminPageRow
  layout: "mobile" | "desktop"
  onDelete: () => void
  onReset: () => void
  onToggleFeatured: () => void
  featuring: boolean
}) {
  const isMobile = layout === "mobile"
  return (
    <div
      className={
        isMobile
          ? "grid grid-cols-2 gap-2"
          : "flex flex-wrap items-center justify-end gap-1"
      }
    >
      {page.isDestination || page.isBlog ? (
        <Button
          variant="outline"
          size="sm"
          className={
            isMobile
              ? "h-10 touch-manipulation justify-center"
              : page.featured
                ? "border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400 dark:hover:bg-amber-950/40"
                : undefined
          }
          disabled={featuring}
          title={
            page.featured
              ? page.isBlog
                ? "Remove featured guide"
                : "Remove from homepage"
              : page.isBlog
                ? "Feature on blog archive"
                : "Show on homepage"
          }
          aria-label={
            page.featured
              ? page.isBlog
                ? "Remove featured guide"
                : "Remove from homepage"
              : page.isBlog
                ? "Feature on blog archive"
                : "Show on homepage"
          }
          aria-pressed={page.featured}
          onClick={onToggleFeatured}
        >
          <Star
            className={
              page.featured
                ? "size-3.5 fill-amber-400 text-amber-500"
                : "size-3.5"
            }
          />
          {page.featured ? "Featured" : "Feature"}
        </Button>
      ) : null}
      <Button
        variant="outline"
        size="sm"
        className={
          isMobile ? "h-10 touch-manipulation justify-center" : undefined
        }
        nativeButton={false}
        render={<Link href={`/admin/pages/${page.slug}`} />}
      >
        <Pencil className="size-3.5" />
        Edit
      </Button>
      <Button
        variant="outline"
        size="sm"
        className={
          isMobile ? "h-10 touch-manipulation justify-center" : undefined
        }
        nativeButton={false}
        render={<Link href={page.path} target="_blank" rel="noreferrer" />}
      >
        <ExternalLink className="size-3.5" />
        View
      </Button>
      {page.canReset ? (
        <Button
          variant="outline"
          size="sm"
          className={
            isMobile ? "h-10 touch-manipulation justify-center" : undefined
          }
          onClick={onReset}
        >
          <RotateCcw className="size-3.5" />
          Reset
        </Button>
      ) : null}
      {page.canDelete ? (
        <Button
          variant="outline"
          size="sm"
          className={
            isMobile
              ? "h-10 touch-manipulation justify-center text-destructive hover:bg-destructive/10 hover:text-destructive"
              : "text-destructive hover:bg-destructive/10 hover:text-destructive"
          }
          onClick={onDelete}
        >
          <Trash2 className="size-3.5" />
          Delete
        </Button>
      ) : null}
    </div>
  )
}

export function PagesListView() {
  const router = useRouter()
  const { data, isLoading, mutate } = useSWR<{ pages: AdminPageRow[] }>(
    "/api/admin/pages",
    fetcher,
  )
  const pages = data?.pages ?? []
  const corePages = pages.filter((p) => !p.isDestination && !p.isBlog)
  const destinationPages = pages.filter((p) => p.isDestination)
  const blogPages = pages.filter((p) => p.isBlog)

  const [createOpen, setCreateOpen] = React.useState(false)
  const [createMode, setCreateMode] = React.useState<"form" | "json">("form")
  const [jsonDraft, setJsonDraft] = React.useState("")
  const [jsonSlugOverride, setJsonSlugOverride] = React.useState("")
  const [jsonSlugTouched, setJsonSlugTouched] = React.useState(false)
  const jsonFileInputRef = React.useRef<HTMLInputElement>(null)
  const [blogCreateOpen, setBlogCreateOpen] = React.useState(false)
  const [creating, setCreating] = React.useState(false)
  const [creatingBlog, setCreatingBlog] = React.useState(false)
  const [name, setName] = React.useState("")
  const [id, setId] = React.useState("")
  const [idTouched, setIdTouched] = React.useState(false)
  const [region, setRegion] = React.useState("")
  const [description, setDescription] = React.useState("")
  const [badge, setBadge] = React.useState("New")
  const [priceFrom, setPriceFrom] = React.useState("€—")
  const [travelTime, setTravelTime] = React.useState("")
  const [primaryKeyword, setPrimaryKeyword] = React.useState("")
  const [blogTitle, setBlogTitle] = React.useState("")
  const [blogSlug, setBlogSlug] = React.useState("")
  const [blogSlugTouched, setBlogSlugTouched] = React.useState(false)

  const [pendingAction, setPendingAction] = React.useState<{
    page: AdminPageRow
    mode: "delete" | "reset"
  } | null>(null)
  const [acting, setActing] = React.useState(false)
  const [featuringSlug, setFeaturingSlug] = React.useState<string | null>(null)
  const [exporting, setExporting] = React.useState(false)
  const [importing, setImporting] = React.useState(false)
  const [catalogOpen, setCatalogOpen] = React.useState(false)
  const importInputRef = React.useRef<HTMLInputElement>(null)
  const { catalog, setCatalog } = useBlogCatalog()

  function resetCreateForm() {
    setCreateMode("form")
    setName("")
    setId("")
    setIdTouched(false)
    setRegion("")
    setDescription("")
    setBadge("New")
    setPriceFrom("€—")
    setTravelTime("")
    setPrimaryKeyword("")
    setJsonDraft("")
    setJsonSlugOverride("")
    setJsonSlugTouched(false)
    if (jsonFileInputRef.current) jsonFileInputRef.current.value = ""
  }

  const parsedJsonPreview = React.useMemo(() => {
    const text = jsonDraft.trim()
    if (!text) return null
    try {
      const doc = parseDestinationDocumentJsonText(text)
      return { ok: true as const, doc }
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Invalid destination JSON",
      }
    }
  }, [jsonDraft])

  React.useEffect(() => {
    if (parsedJsonPreview?.ok && !jsonSlugTouched) {
      const nextSlug = slugifyDestinationId(
        parsedJsonPreview.doc.meta.slug || parsedJsonPreview.doc.meta.title,
      )
      setJsonSlugOverride(nextSlug)
    }
  }, [parsedJsonPreview, jsonSlugTouched])

  async function onDestinationJsonFile(file: File | null) {
    if (!file) return
    if (file.size > 500_000) {
      toast.error("JSON file is too large (max 500 KB).")
      if (jsonFileInputRef.current) jsonFileInputRef.current.value = ""
      return
    }
    try {
      const text = await file.text()
      setJsonDraft(text)
      setJsonSlugTouched(false)
    } catch {
      toast.error("Could not read JSON file.")
    } finally {
      if (jsonFileInputRef.current) jsonFileInputRef.current.value = ""
    }
  }

  function resetBlogCreateForm() {
    setBlogTitle("")
    setBlogSlug("")
    setBlogSlugTouched(false)
  }

  async function toggleFeatured(page: AdminPageRow) {
    if ((!page.isDestination && !page.isBlog) || featuringSlug) return
    setFeaturingSlug(page.slug)
    try {
      const res = await apiPatch<{ featured: boolean }>(
        `/api/admin/pages/${page.slug}`,
        { featured: !page.featured },
      )
      toast.success(
        res.featured
          ? page.isBlog
            ? "Featured on blog archive."
            : "Shown on homepage."
          : page.isBlog
            ? "Removed from featured guides."
            : "Removed from homepage.",
      )
      await mutate()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setFeaturingSlug(null)
    }
  }

  async function exportI18nPack() {
    setExporting(true)
    try {
      const res = await fetch("/api/admin/pages/i18n-pack", {
        headers: { "ngrok-skip-browser-warning": "true" },
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || `Export failed (${res.status})`)
      }
      const blob = await res.blob()
      const disposition = res.headers.get("Content-Disposition") || ""
      const match = disposition.match(/filename="([^"]+)"/)
      const filename = match?.[1] || "landed-pages-i18n.json"
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
      toast.success("Translation pack downloaded.")
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setExporting(false)
    }
  }

  async function onImportFile(file: File | null) {
    if (!file) return
    setImporting(true)
    try {
      const text = await file.text()
      const pack = JSON.parse(text) as unknown
      const res = await apiPost<{
        ok: boolean
        created: number
        updated: number
        skipped: number
        pages: number
        locales: number
        errors?: string[]
        warning?: string
      }>("/api/admin/pages/i18n-pack", { pack })
      const extra =
        res.errors && res.errors.length > 0
          ? ` (${res.errors.slice(0, 2).join("; ")})`
          : ""
      toast.success(
        `Imported ${res.pages} pages — ${res.updated} updated, ${res.created} created, ${res.skipped} skipped.${extra}`,
      )
      if (res.warning) toast.message(res.warning)
      await mutate()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setImporting(false)
      if (importInputRef.current) importInputRef.current.value = ""
    }
  }

  async function createDestination() {
    setCreating(true)
    try {
      const res =
        createMode === "json"
          ? await apiPost<{ page: { slug: string } }>("/api/admin/pages", {
              type: "destination_json",
              json: jsonDraft,
              id: jsonSlugOverride.trim() || undefined,
            })
          : await apiPost<{ page: { slug: string } }>("/api/admin/pages", {
              name,
              id: id.trim() || undefined,
              region: region.trim() || undefined,
              description: description.trim() || undefined,
              badge: badge.trim() || undefined,
              priceFrom: priceFrom.trim() || undefined,
              travelTime: travelTime.trim() || undefined,
              primaryKeyword: primaryKeyword.trim() || undefined,
            })
      toast.success(
        createMode === "json"
          ? "Destination created from JSON."
          : "Destination page created.",
      )
      setCreateOpen(false)
      resetCreateForm()
      await mutate()
      router.push(`/admin/pages/${res.page.slug}`)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setCreating(false)
    }
  }

  async function createBlog() {
    setCreatingBlog(true)
    try {
      const res = await apiPost<{ page: { slug: string } }>("/api/admin/pages", {
        type: "blog",
        title: blogTitle,
        slug: blogSlug.trim() || undefined,
      })
      toast.success("Blog post created.")
      setBlogCreateOpen(false)
      resetBlogCreateForm()
      await mutate()
      router.push(`/admin/pages/${res.page.slug}`)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setCreatingBlog(false)
    }
  }

  async function confirmAction() {
    if (!pendingAction) return
    setActing(true)
    try {
      const res = await apiDelete<{ mode: "deleted" | "reset" }>(
        `/api/admin/pages/${pendingAction.page.slug}`,
      )
      toast.success(
        res.mode === "deleted"
          ? pendingAction.page.isBlog
            ? "Blog post deleted."
            : "Destination deleted."
          : "Page reset to defaults.",
      )
      setPendingAction(null)
      await mutate()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setActing(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Pages"
        description="Edit marketing copy, images, FAQs, blog guides, and SEO. Export/import translations include core pages, the blog archive, blog posts, and destinations."
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void onImportFile(e.target.files?.[0] ?? null)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 flex-1 touch-manipulation sm:h-8 sm:flex-none sm:w-auto"
              disabled={exporting || importing}
              onClick={() => void exportI18nPack()}
            >
              <Download className="size-3.5" />
              {exporting ? "Exporting…" : "Export translations"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 flex-1 touch-manipulation sm:h-8 sm:flex-none sm:w-auto"
              disabled={exporting || importing}
              onClick={() => importInputRef.current?.click()}
            >
              <Upload className="size-3.5" />
              {importing ? "Importing…" : "Import translations"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-10 flex-1 touch-manipulation sm:h-8 sm:flex-none sm:w-auto"
              onClick={() => setCatalogOpen(true)}
            >
              Categories & authors
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-10 flex-1 touch-manipulation sm:h-8 sm:flex-none sm:w-auto"
              onClick={() => setBlogCreateOpen(true)}
            >
              <Plus className="size-3.5" />
              Add blog post
            </Button>
            <Button
              size="sm"
              className="h-10 flex-1 touch-manipulation sm:h-8 sm:flex-none sm:w-auto"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" />
              Add destination
            </Button>
          </div>
        }
      />
      <div className="flex flex-col gap-5 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:gap-6 sm:p-4 md:p-6">
        {/* Mobile cards */}
        <div className="flex flex-col gap-2.5 md:hidden">
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-36 w-full rounded-xl" />
              ))
            : null}
          {!isLoading && pages.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-card px-4 py-10 text-center text-sm text-muted-foreground">
              No pages found.
            </div>
          ) : null}
          {!isLoading
            ? (
              <>
                {([
                  ["Core pages", corePages],
                  ["Destinations", destinationPages],
                  ["Blog", blogPages],
                ] as const).map(([title, group]) =>
                  group.length === 0 ? null : (
                    <div key={title} className="flex flex-col gap-2.5">
                      <h2 className="pt-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">
                        {title}
                      </h2>
                      {group.map((page) => (
                <div
                  key={page.slug}
                  className="flex flex-col gap-3 rounded-xl border bg-card p-3.5 shadow-sm"
                >
                  <div className="flex items-start gap-2.5">
                    <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-[15px] font-semibold">
                          {page.label}
                        </p>
                        <div className="flex shrink-0 items-center gap-2">
                          {(page.isDestination || page.isBlog) && page.featured ? (
                            <Star
                              className="size-3.5 fill-amber-400 text-amber-500"
                              aria-label="Featured"
                            />
                          ) : null}
                          <span
                            className={
                              page.fromDatabase
                                ? "text-[11px] font-medium text-emerald-700 dark:text-emerald-400"
                                : "text-[11px] text-muted-foreground"
                            }
                          >
                            {page.fromDatabase ? "Customized" : "Defaults"}
                          </span>
                        </div>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {page.path}
                        {page.isCustomDestination || page.isCustomBlog
                          ? " · custom"
                          : null}
                      </p>
                      {page.title ? (
                        <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                          {page.title}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <PageRowActions
                    page={page}
                    layout="mobile"
                    featuring={featuringSlug === page.slug}
                    onToggleFeatured={() => void toggleFeatured(page)}
                    onDelete={() =>
                      setPendingAction({ page, mode: "delete" })
                    }
                    onReset={() => setPendingAction({ page, mode: "reset" })}
                  />
                </div>
                      ))}
                    </div>
                  ),
                )}
              </>
              )
            : null}
        </div>

        {/* Desktop table */}
        <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Page</th>
                <th className="px-4 py-3 font-medium">SEO title</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading &&
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="px-4 py-3" colSpan={4}>
                      <Skeleton className="h-5 w-full max-w-md" />
                    </td>
                  </tr>
                ))}
              {!isLoading &&
                (
                  [
                    ["Core pages", corePages],
                    ["Destinations", destinationPages],
                    ["Blog", blogPages],
                  ] as const
                ).flatMap(([title, group]) => {
                  if (group.length === 0) return []
                  return [
                    <tr key={`h-${title}`} className="border-b bg-muted/20">
                      <td
                        colSpan={4}
                        className="px-4 py-2 text-xs font-bold tracking-wide text-muted-foreground uppercase"
                      >
                        {title}
                      </td>
                    </tr>,
                    ...group.map((page) => (
                  <tr
                    key={page.slug}
                    className="border-b last:border-0 hover:bg-muted/30"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2">
                        <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        <div>
                          <p className="font-medium">
                            {page.label}
                            {(page.isDestination || page.isBlog) &&
                            page.featured ? (
                              <Star
                                className="ml-1.5 inline size-3.5 fill-amber-400 text-amber-500 align-[-2px]"
                                aria-label="Featured"
                              />
                            ) : null}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {page.path}
                            {page.isCustomDestination || page.isCustomBlog
                              ? " · custom"
                              : null}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {page.title}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          page.fromDatabase
                            ? "text-xs font-medium text-emerald-700 dark:text-emerald-400"
                            : "text-xs text-muted-foreground"
                        }
                      >
                        {page.fromDatabase ? "Customized" : "Defaults"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <PageRowActions
                        page={page}
                        layout="desktop"
                        featuring={featuringSlug === page.slug}
                        onToggleFeatured={() => void toggleFeatured(page)}
                        onDelete={() =>
                          setPendingAction({ page, mode: "delete" })
                        }
                        onReset={() =>
                          setPendingAction({ page, mode: "reset" })
                        }
                      />
                    </td>
                  </tr>
                    )),
                  ]
                })}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open)
          if (!open) resetCreateForm()
        }}
      >
        <DialogContent
          className={
            createMode === "json"
              ? "flex max-h-[90vh] flex-col overflow-hidden sm:max-w-2xl"
              : "sm:max-w-md"
          }
        >
          <DialogHeader>
            <DialogTitle>Add destination</DialogTitle>
            <DialogDescription>
              Creates a new destination page for the site carousel and
              /destinations/[slug].
            </DialogDescription>
          </DialogHeader>

          <div className="inline-flex w-full rounded-lg border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setCreateMode("form")}
              className={
                createMode === "form"
                  ? "flex-1 rounded-md bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-xs"
                  : "flex-1 rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              }
            >
              Form
            </button>
            <button
              type="button"
              onClick={() => setCreateMode("json")}
              className={
                createMode === "json"
                  ? "inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-xs"
                  : "inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              }
            >
              <Braces className="size-3.5" />
              Import JSON
            </button>
          </div>

          {createMode === "json" ? (
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto py-1">
              <input
                ref={jsonFileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) =>
                  void onDestinationJsonFile(e.target.files?.[0] ?? null)
                }
              />
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="dest-json-input">
                    Destination JSON (destination_v2)
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 gap-1.5 text-xs"
                    onClick={() => jsonFileInputRef.current?.click()}
                  >
                    <Upload className="size-3" />
                    Load .json file
                  </Button>
                </div>
                <Textarea
                  id="dest-json-input"
                  value={jsonDraft}
                  onChange={(e) => setJsonDraft(e.target.value)}
                  spellCheck={false}
                  rows={12}
                  className="min-h-[15rem] resize-y font-mono text-xs leading-relaxed"
                  placeholder='{ "format": "destination_v2", "meta": { "title": "...", "slug": "himare", ... }, "sections": [ ... ] }'
                />
              </div>

              {parsedJsonPreview?.ok ? (
                <div className="flex flex-col gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {parsedJsonPreview.doc.meta.title}
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Valid JSON · {parsedJsonPreview.doc.sections.length}{" "}
                      sections
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="dest-json-slug"
                      className="text-[11px] text-muted-foreground"
                    >
                      URL slug (editable if reusing a template)
                    </Label>
                    <Input
                      id="dest-json-slug"
                      value={jsonSlugOverride}
                      placeholder="himare"
                      className="h-8 bg-background font-mono text-xs"
                      onChange={(e) => {
                        setJsonSlugTouched(true)
                        setJsonSlugOverride(
                          slugifyDestinationId(e.target.value),
                        )
                      }}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Public URL: /destinations/{jsonSlugOverride || "…"}
                    </p>
                  </div>
                </div>
              ) : parsedJsonPreview && !parsedJsonPreview.ok ? (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                >
                  {parsedJsonPreview.error}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dest-name">Name</Label>
                <Input
                  id="dest-name"
                  value={name}
                  placeholder="Gjirokastër Old Town"
                  onChange={(e) => {
                    const next = e.target.value
                    setName(next)
                    if (!idTouched) setId(slugifyDestinationId(next))
                  }}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dest-id">URL slug</Label>
                <Input
                  id="dest-id"
                  value={id}
                  placeholder="gjirokaster"
                  className="font-mono text-sm"
                  onChange={(e) => {
                    setIdTouched(true)
                    setId(slugifyDestinationId(e.target.value))
                  }}
                />
                <p className="text-[11px] text-muted-foreground">
                  Public URL: /destinations/{id || "…"}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="dest-region">Region</Label>
                  <Input
                    id="dest-region"
                    value={region}
                    placeholder="Southern Albania"
                    onChange={(e) => setRegion(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="dest-badge">Badge</Label>
                  <Input
                    id="dest-badge"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="dest-price">Price from</Label>
                  <Input
                    id="dest-price"
                    value={priceFrom}
                    placeholder="€40"
                    onChange={(e) => setPriceFrom(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="dest-travel">Travel time</Label>
                  <Input
                    id="dest-travel"
                    value={travelTime}
                    placeholder="20–25 min"
                    onChange={(e) => setTravelTime(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dest-keyword">Primary keyword</Label>
                <Input
                  id="dest-keyword"
                  value={primaryKeyword}
                  placeholder="Tirana Airport Transfer"
                  onChange={(e) => setPrimaryKeyword(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dest-desc">Short description</Label>
                <Textarea
                  id="dest-desc"
                  rows={3}
                  value={description}
                  placeholder="Optional intro for the card and page."
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                creating ||
                (createMode === "json"
                  ? !parsedJsonPreview?.ok || !jsonSlugOverride.trim()
                  : !name.trim())
              }
              onClick={() => void createDestination()}
            >
              {creating
                ? "Creating…"
                : createMode === "json"
                  ? "Create from JSON"
                  : "Create destination"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={blogCreateOpen}
        onOpenChange={(open) => {
          setBlogCreateOpen(open)
          if (!open) resetBlogCreateForm()
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add blog post</DialogTitle>
            <DialogDescription>
              Creates a new guide at /blog/[slug] editable from this pages list.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="blog-title">Title</Label>
              <Input
                id="blog-title"
                value={blogTitle}
                placeholder="Is There Uber in Albania?"
                onChange={(e) => {
                  const next = e.target.value
                  setBlogTitle(next)
                  if (!blogSlugTouched) setBlogSlug(slugifyBlogId(next))
                }}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="blog-slug">URL slug</Label>
              <Input
                id="blog-slug"
                value={blogSlug}
                placeholder="is-there-uber-in-albania"
                className="font-mono text-sm"
                onChange={(e) => {
                  setBlogSlugTouched(true)
                  setBlogSlug(slugifyBlogId(e.target.value))
                }}
              />
              <p className="text-[11px] text-muted-foreground">
                Public URL: /blog/{blogSlug || "…"}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlogCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={creatingBlog || !blogTitle.trim()}
              onClick={() => void createBlog()}
            >
              {creatingBlog ? "Creating…" : "Create blog post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingAction?.mode === "delete"
                ? pendingAction.page.isBlog
                  ? "Delete blog post?"
                  : "Delete destination?"
                : "Reset page to defaults?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction?.mode === "delete"
                ? `“${pendingAction.page.label}” will be removed from the site and this list. You can add it again later if needed.`
                : `Custom edits for “${pendingAction?.page.label}” will be cleared and the built-in defaults restored.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={acting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={acting}
              variant={
                pendingAction?.mode === "delete" ? "destructive" : "default"
              }
              onClick={(e) => {
                e.preventDefault()
                void confirmAction()
              }}
            >
              {acting
                ? "Working…"
                : pendingAction?.mode === "delete"
                  ? "Delete"
                  : "Reset"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {catalog ? (
        <BlogCatalogManagerDialog
          open={catalogOpen}
          onOpenChange={setCatalogOpen}
          initial={catalog}
          mode="all"
          onSaved={(next) => setCatalog(next)}
        />
      ) : null}
    </>
  )
}
