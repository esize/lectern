import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function AboutDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>About Lectern</DialogTitle>
          <DialogDescription>
            A MiniMessage editor and legacy formatting converter. Open source under the MIT license.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 text-sm">
          <p>
            Your documents are stored in this browser only. There are no accounts, no server and no analytics, and the
            app works offline after the first visit.
          </p>
          <p>
            Two tags contact outside services, because the images they show are not part of this site. A &lt;head&gt;
            tag sends the player name or UUID to a skin lookup service, and a &lt;sprite&gt; tag fetches its texture
            from a public mirror of the game's assets. Each result is cached, and nothing else leaves your device.
          </p>
          <p className="text-muted-foreground">
            Preview font: Minecraft Font by Idrees Hassan, SIL Open Font License 1.1. Not affiliated with Mojang or
            Microsoft.
          </p>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
