/**
 * CollectionSettingsView — Domain view for configuring general metadata
 * (name, icon, description), media asset rules, and collection deletion.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    ArrowLeft,
    Check,
    Image,
    Info,
    Loader2,
    Save,
    Settings,
    Trash2,
} from "lucide-react";
import { useCollections } from "@/core/context/CollectionContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { AssetRole } from "@/core/types/common";
import { useCollectionSettings } from "../hooks/useCollectionSettings";
import { CollectionCard } from "./CollectionCard";
import { CollectionCoverPicker } from "./CollectionCoverPicker";
import { CollectionIcon } from "./CollectionIcon";
import { DeleteCollectionDialog } from "./DeleteCollectionDialog";
import { IconPickerPopover } from "./IconPickerPopover";
import { commitMediaValue, releaseStagedMedia } from "../utils/mediaDrop";
import type { MediaSettings } from "../types";

const ROLE_OPTIONS: { value: AssetRole; label: string; desc: string }[] = [
    { value: "COVER", label: "Cover", desc: "Main display cover art" },
    { value: "GALLERY", label: "Gallery", desc: "Image gallery slides" },
    { value: "SCREENSHOT", label: "Screenshot", desc: "UI or gameplay captures" },
    { value: "ATTACHMENT", label: "Attachment", desc: "General file attachments" },
    { value: "BACKGROUND", label: "Background", desc: "Hero or wallpaper images" },
    { value: "LOGO", label: "Logo", desc: "Emblem or brand icon" },
    { value: "BANNER", label: "Banner", desc: "Wide header banners" },
];

export function CollectionSettingsView() {
    const { selectedCollection, editCollection, setActiveSubView } = useCollections();
    const { settings, isLoading: settingsLoading, updateSettings } =
        useCollectionSettings(selectedCollection?.id);

    const [name, setName] = useState(selectedCollection?.name ?? "");
    const [icon, setIcon] = useState(selectedCollection?.icon ?? "");
    const [description, setDescription] = useState(selectedCollection?.description ?? "");
    const [coverPath, setCoverPath] = useState<string | null>(
        selectedCollection?.cover_path ?? null,
    );
    const [coverGradient, setCoverGradient] = useState<string>(
        selectedCollection?.cover_gradient ?? "ember",
    );
    const [coverPositionX, setCoverPositionX] = useState<number>(
        selectedCollection?.cover_position_x ?? 50,
    );
    const [coverPositionY, setCoverPositionY] = useState<number>(
        selectedCollection?.cover_position_y ?? 50,
    );
    const [coverZoom, setCoverZoom] = useState<number>(
        selectedCollection?.cover_zoom ?? 100,
    );
    const [iconPositionX, setIconPositionX] = useState<number>(
        selectedCollection?.icon_position_x ?? 50,
    );
    const [iconPositionY, setIconPositionY] = useState<number>(
        selectedCollection?.icon_position_y ?? 50,
    );
    const [savingGeneral, setSavingGeneral] = useState(false);
    const [generalSaved, setGeneralSaved] = useState(false);
    const [generalError, setGeneralError] = useState<string | null>(null);

    const [mediaSaved, setMediaSaved] = useState(false);
    const mediaSavedTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const stagedCoverRef = useRef<string | null>(null);
    const stagedIconRef = useRef<string>("");

    const [deleteOpen, setDeleteOpen] = useState(false);

    const handleCoverPathChange = useCallback((nextPath: string | null) => {
        setCoverPath((prev) => {
            if (prev && prev !== nextPath) {
                releaseStagedMedia(prev);
            }
            stagedCoverRef.current = nextPath;
            return nextPath;
        });
    }, []);

    const handleIconChange = useCallback((nextIcon: string) => {
        setIcon((prev) => {
            if (prev && prev !== nextIcon) {
                releaseStagedMedia(prev);
            }
            stagedIconRef.current = nextIcon;
            return nextIcon;
        });
    }, []);

    useEffect(() => {
        if (selectedCollection) {
            releaseStagedMedia(stagedCoverRef.current);
            releaseStagedMedia(stagedIconRef.current);
            stagedCoverRef.current = selectedCollection.cover_path ?? null;
            stagedIconRef.current = selectedCollection.icon ?? "";
            setName(selectedCollection.name);
            setIcon(selectedCollection.icon ?? "");
            setDescription(selectedCollection.description ?? "");
            setCoverPath(selectedCollection.cover_path ?? null);
            setCoverGradient(selectedCollection.cover_gradient ?? "ember");
            setCoverPositionX(selectedCollection.cover_position_x ?? 50);
            setCoverPositionY(selectedCollection.cover_position_y ?? 50);
            setCoverZoom(selectedCollection.cover_zoom ?? 100);
            setIconPositionX(selectedCollection.icon_position_x ?? 50);
            setIconPositionY(selectedCollection.icon_position_y ?? 50);
            setGeneralError(null);
            setGeneralSaved(false);
        }
    }, [selectedCollection]);

    useEffect(() => {
        return () => {
            if (mediaSavedTimerRef.current) clearTimeout(mediaSavedTimerRef.current);
            releaseStagedMedia(stagedCoverRef.current);
            releaseStagedMedia(stagedIconRef.current);
        };
    }, []);

    const flashMediaSaved = useCallback(() => {
        setMediaSaved(true);
        if (mediaSavedTimerRef.current) clearTimeout(mediaSavedTimerRef.current);
        mediaSavedTimerRef.current = setTimeout(() => setMediaSaved(false), 2000);
    }, []);

    if (!selectedCollection) return null;

    const isNameValid = name.trim().length > 0;
    const isGeneralDirty =
        name.trim() !== selectedCollection.name ||
        icon.trim() !== (selectedCollection.icon ?? "") ||
        description.trim() !== (selectedCollection.description ?? "") ||
        (coverPath ?? null) !== (selectedCollection.cover_path ?? null) ||
        coverGradient !== (selectedCollection.cover_gradient ?? "ember") ||
        coverPositionX !== (selectedCollection.cover_position_x ?? 50) ||
        coverPositionY !== (selectedCollection.cover_position_y ?? 50) ||
        coverZoom !== (selectedCollection.cover_zoom ?? 100) ||
        iconPositionX !== (selectedCollection.icon_position_x ?? 50) ||
        iconPositionY !== (selectedCollection.icon_position_y ?? 50);

    const handleSaveGeneral = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!isNameValid || !isGeneralDirty || savingGeneral) return;

        setSavingGeneral(true);
        setGeneralError(null);

        try {
            // Persist any staged local/clipboard images to vault-storage only when saving
            const committedCoverPath = await commitMediaValue(coverPath);
            if (committedCoverPath !== coverPath) {
                handleCoverPathChange(committedCoverPath);
            }

            const trimmedIcon = icon.trim();
            const committedIcon = await commitMediaValue(trimmedIcon);
            if ((committedIcon ?? "") !== trimmedIcon) {
                handleIconChange(committedIcon ?? "");
            }

            await editCollection(selectedCollection.id, {
                name: name.trim(),
                icon: committedIcon ?? "",
                description: description.trim(),
                cover_path: committedCoverPath ?? "",
                cover_gradient: coverGradient,
                cover_position_x: coverPositionX,
                cover_position_y: coverPositionY,
                cover_zoom: coverZoom,
                icon_position_x: iconPositionX,
                icon_position_y: iconPositionY,
            });
            setGeneralSaved(true);
            setTimeout(() => setGeneralSaved(false), 2500);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Failed to update collection";
            setGeneralError(msg);
        } finally {
            setSavingGeneral(false);
        }
    };

    const updateMedia = async (partial: Partial<MediaSettings>) => {
        if (!settings) return;
        try {
            await updateSettings({
                media: { ...settings.media, ...partial },
            });
            flashMediaSaved();
        } catch (err) {
            console.error("Failed to update media settings:", err);
        }
    };

    const toggleRole = (role: AssetRole, checked: boolean) => {
        if (!settings) return;
        const current = settings.media.allowed_roles;
        const next = checked ? [...current, role] : current.filter((r) => r !== role);
        updateMedia({ allowed_roles: next });
    };

    return (
        <div className="flex h-full flex-col animate-slide-in-right max-w-4xl mx-auto w-full pb-16">
            {/* ═══ Top Breadcrumbs & Page Header ═══ */}
            <div className="mb-6 flex flex-col gap-4 border-b border-border/50 pb-5">
                <div className="flex items-center gap-3">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="outline"
                                size="icon-sm"
                                onClick={() => setActiveSubView("items")}
                                aria-label="Back to items"
                            >
                                <ArrowLeft className="size-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">Back to items</TooltipContent>
                    </Tooltip>

                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <button
                            type="button"
                            onClick={() => setActiveSubView("items")}
                            className="flex items-center gap-1.5 hover:text-foreground transition-colors cursor-pointer"
                        >
                            <CollectionIcon
                                icon={selectedCollection.icon}
                                coverPath={selectedCollection.cover_path}
                                coverPositionX={selectedCollection.cover_position_x}
                                coverPositionY={selectedCollection.cover_position_y}
                                coverZoom={selectedCollection.cover_zoom}
                                iconPositionX={selectedCollection.icon_position_x}
                                iconPositionY={selectedCollection.icon_position_y}
                                coverGradient={selectedCollection.cover_gradient}
                                fallbackSeed={selectedCollection.name}
                                size="xs"
                            />
                            <span className="font-medium">{selectedCollection.name}</span>
                        </button>
                        <span className="opacity-40">/</span>
                        <span className="font-semibold text-foreground">Collection Settings</span>
                    </div>
                </div>

                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary text-base">
                            <Settings className="size-4" />
                        </span>
                        Collection Settings
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Manage name, icon, description, and media asset rules for{" "}
                        <span className="font-medium text-foreground">&ldquo;{selectedCollection.name}&rdquo;</span>.
                    </p>
                </div>
            </div>

            <div className="space-y-6">
                {/* ═══ SECTION 1: GENERAL INFORMATION ═══ */}
                <Card className="border-border/80 bg-card/60 shadow-xs">
                    <CardHeader className="pb-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="flex size-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                    <Info className="size-3.5" />
                                </div>
                                <div>
                                    <CardTitle className="text-base">General Information</CardTitle>
                                    <CardDescription className="text-xs">
                                        Update the public identity and description of this collection.
                                    </CardDescription>
                                </div>
                            </div>

                            {generalSaved && (
                                <Badge
                                    variant="secondary"
                                    className="gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20 animate-scale-in"
                                >
                                    <Check className="size-3" />
                                    Saved
                                </Badge>
                            )}
                        </div>
                    </CardHeader>

                    <CardContent>
                        <form onSubmit={handleSaveGeneral} className="space-y-5">
                            <div className="space-y-2">
                                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Cover Image &amp; Theme
                                </Label>
                                <CollectionCoverPicker
                                    coverPath={coverPath}
                                    coverGradient={coverGradient}
                                    coverPositionX={coverPositionX}
                                    coverPositionY={coverPositionY}
                                    coverZoom={coverZoom}
                                    fallbackSeed={name.trim() || "Untitled"}
                                    onCoverPathChange={handleCoverPathChange}
                                    onCoverGradientChange={setCoverGradient}
                                    onCoverPositionXChange={setCoverPositionX}
                                    onCoverPositionYChange={setCoverPositionY}
                                    onCoverZoomChange={setCoverZoom}
                                    className="max-w-xl"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="collection-name" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Name &amp; Icon <span className="text-destructive">*</span>
                                </Label>
                                <div className="flex items-center gap-2 max-w-md">
                                    <IconPickerPopover
                                        icon={icon}
                                        onIconChange={handleIconChange}
                                        coverPath={coverPath}
                                        coverPositionX={coverPositionX}
                                        coverPositionY={coverPositionY}
                                        coverZoom={coverZoom}
                                        coverGradient={coverGradient}
                                        iconPositionX={iconPositionX}
                                        iconPositionY={iconPositionY}
                                        onIconPositionChange={(x, y) => {
                                            setIconPositionX(x);
                                            setIconPositionY(y);
                                        }}
                                    />
                                    <Input
                                        id="collection-name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Collection name..."
                                        className="h-11 flex-1"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2 max-w-sm">
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Card Preview
                                </span>
                                <CollectionCard
                                    name={name}
                                    icon={icon}
                                    description={description}
                                    coverPath={coverPath}
                                    coverGradient={coverGradient}
                                    coverPositionX={coverPositionX}
                                    coverPositionY={coverPositionY}
                                    coverZoom={coverZoom}
                                    iconPositionX={iconPositionX}
                                    iconPositionY={iconPositionY}
                                    itemCount={selectedCollection.item_count ?? 0}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="collection-description" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Description
                                </Label>
                                <textarea
                                    id="collection-description"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="Optional description of this collection's purpose or contents..."
                                    rows={3}
                                    className="w-full max-w-xl rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/20"
                                />
                            </div>

                            {generalError && (
                                <p className="text-xs font-medium text-destructive">{generalError}</p>
                            )}

                            <div className="pt-2 flex items-center gap-3">
                                <Button
                                    type="submit"
                                    disabled={!isNameValid || !isGeneralDirty || savingGeneral}
                                    className="gap-2 shadow-xs"
                                >
                                    {savingGeneral ? (
                                        <Loader2 className="size-4 animate-spin" />
                                    ) : (
                                        <Save className="size-4" />
                                    )}
                                    Save Changes
                                </Button>
                                {isGeneralDirty && (
                                    <span className="text-xs text-muted-foreground">
                                        You have unsaved changes
                                    </span>
                                )}
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {/* ═══ SECTION 2: MEDIA SETTINGS ═══ */}
                <Card className="border-border/80 bg-card/60 shadow-xs">
                    <CardHeader className="pb-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="flex size-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                    <Image className="size-3.5" />
                                </div>
                                <div>
                                    <CardTitle className="text-base">Media & Assets</CardTitle>
                                    <CardDescription className="text-xs">
                                        Configure cover images and allowable media asset attachments for this collection.
                                    </CardDescription>
                                </div>
                            </div>

                            {mediaSaved && (
                                <Badge
                                    variant="secondary"
                                    className="gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20 animate-scale-in"
                                >
                                    <Check className="size-3" />
                                    Saved
                                </Badge>
                            )}
                        </div>
                    </CardHeader>

                    <CardContent className="space-y-6">
                        {settingsLoading || !settings ? (
                            <div className="space-y-3 py-2">
                                <div className="h-10 animate-pulse rounded-lg bg-muted/40" />
                                <div className="h-10 animate-pulse rounded-lg bg-muted/40" />
                            </div>
                        ) : (
                            <>
                                <div className="flex items-center justify-between gap-4">
                                    <div className="space-y-0.5">
                                        <Label htmlFor="toggle-media" className="text-sm font-medium text-foreground cursor-pointer">
                                            Enable Media Attachments
                                        </Label>
                                        <p className="text-xs text-muted-foreground">
                                            Allow uploading and associating image and media assets with items.
                                        </p>
                                    </div>
                                    <Switch
                                        id="toggle-media"
                                        checked={settings.media.media_enabled}
                                        onCheckedChange={(checked) => updateMedia({ media_enabled: checked })}
                                    />
                                </div>

                                <Separator className="bg-border/60" />

                                <div className="flex items-center justify-between gap-4">
                                    <div className="space-y-0.5">
                                        <Label htmlFor="toggle-cover" className="text-sm font-medium text-foreground cursor-pointer">
                                            Enable Cover Images
                                        </Label>
                                        <p className="text-xs text-muted-foreground">
                                            Show cover images prominently on item cards and detail headers.
                                        </p>
                                    </div>
                                    <Switch
                                        id="toggle-cover"
                                        checked={settings.media.cover_enabled}
                                        onCheckedChange={(checked) => updateMedia({ cover_enabled: checked })}
                                    />
                                </div>

                                <Separator className="bg-border/60" />

                                <div className="space-y-2">
                                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        Default Cover Mode
                                    </Label>
                                    <Select
                                        value={settings.media.default_cover_mode}
                                        onValueChange={(v) =>
                                            updateMedia({
                                                default_cover_mode:
                                                    v as MediaSettings["default_cover_mode"],
                                            })
                                        }
                                    >
                                        <SelectTrigger className="h-9 w-52 text-xs">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="SYSTEM" className="text-xs">
                                                System (Gradient fallback)
                                            </SelectItem>
                                            <SelectItem value="CUSTOM" className="text-xs">
                                                Custom image only
                                            </SelectItem>
                                            <SelectItem value="NONE" className="text-xs">
                                                None
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <Separator className="bg-border/60" />

                                <div className="space-y-3">
                                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        Allowed Asset Roles
                                    </Label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        {ROLE_OPTIONS.map((role) => {
                                            const isChecked = settings.media.allowed_roles.includes(role.value);
                                            return (
                                                <label
                                                    key={role.value}
                                                    className={cn(
                                                        "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                                                        isChecked
                                                            ? "border-primary/40 bg-primary/5 text-foreground"
                                                            : "border-border/60 bg-muted/10 text-muted-foreground hover:bg-muted/30",
                                                    )}
                                                >
                                                    <Checkbox
                                                        checked={isChecked}
                                                        onCheckedChange={(c) => toggleRole(role.value, !!c)}
                                                        className="mt-0.5"
                                                    />
                                                    <div className="min-w-0">
                                                        <span className="text-xs font-semibold block">
                                                            {role.label}
                                                        </span>
                                                        <span className="text-[11px] text-muted-foreground leading-snug">
                                                            {role.desc}
                                                        </span>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </>
                        )}
                    </CardContent>
                </Card>

                {/* ═══ SECTION 3: DANGER ZONE ═══ */}
                <Card className="border-destructive/30 bg-destructive/5 shadow-xs">
                    <CardHeader className="pb-3">
                        <div className="flex items-center gap-2.5 text-destructive">
                            <AlertTriangle className="size-4" />
                            <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
                        </div>
                        <CardDescription className="text-xs text-muted-foreground">
                            Irreversible and destructive actions for this collection.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <div className="text-sm font-semibold text-foreground">
                                Delete this collection
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Once deleted, all items, fields, and files within &ldquo;{selectedCollection.name}&rdquo; will be permanently removed.
                            </p>
                        </div>

                        <Button
                            variant="destructive"
                            size="sm"
                            className="shrink-0 gap-1.5"
                            onClick={() => setDeleteOpen(true)}
                        >
                            <Trash2 className="size-3.5" />
                            Delete Collection
                        </Button>
                    </CardContent>
                </Card>
            </div>

            <DeleteCollectionDialog
                collection={selectedCollection}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />
        </div>
    );
}
