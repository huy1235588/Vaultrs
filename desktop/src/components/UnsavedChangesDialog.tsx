/**
 * UnsavedChangesDialog — Generic confirmation dialog when leaving or cancelling
 * with unsaved modifications.
 */
import { AlertTriangle, Loader2, Save, Undo2 } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface UnsavedChangesDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSaveAndExit: () => void;
    onDiscard: () => void;
    saving?: boolean;
    saveDisabled?: boolean;
    description?: string;
}

export function UnsavedChangesDialog({
    open,
    onOpenChange,
    onSaveAndExit,
    onDiscard,
    saving = false,
    saveDisabled = false,
    description = "You have unsaved changes. What would you like to do before leaving?",
}: UnsavedChangesDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
                            <AlertTriangle className="size-5" />
                        </div>
                        <div>
                            <DialogTitle>Unsaved Changes</DialogTitle>
                            <DialogDescription className="mt-1">
                                {description}
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <DialogFooter className="mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={saving}
                    >
                        Keep editing
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={onDiscard}
                        disabled={saving}
                    >
                        <Undo2 className="size-4 mr-1.5" />
                        Discard changes
                    </Button>
                    <Button
                        type="button"
                        onClick={onSaveAndExit}
                        disabled={saving || saveDisabled}
                        className="gap-1.5 min-w-[110px]"
                    >
                        {saving ? (
                            <Loader2 className="size-4 animate-spin" />
                        ) : (
                            <Save className="size-4" />
                        )}
                        {saving ? "Saving..." : "Save & Exit"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
