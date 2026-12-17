import { T, useGT } from "gt-react";
import { MinusIcon, PinIcon, SquareTerminalIcon, XIcon } from "lucide-react";

import { useRightPanelDockStore } from "../../rightPanelDockStore";
import {
  AlertDialog,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { Toggle } from "../ui/toggle";
import type { ComposerBannerStackItem } from "./ComposerBannerStack";
import { RightPanelMaximizeControl } from "./PanelLayoutControls";

/** Switches the right panel between a column beside the chat and a panel floating over it. */
export function PinPanelControl() {
  const gt = useGT();
  const docked = useRightPanelDockStore((state) => state.docked);
  const setDocked = useRightPanelDockStore((state) => state.setDocked);
  const label = docked ? gt`Float panel over the chat` : gt`Pin panel beside the chat`;
  return (
    <SharedTooltipTrigger
      label={label}
      side="bottom"
      render={
        <Toggle
          className="shrink-0 [-webkit-app-region:no-drag]"
          pressed={docked}
          onPressedChange={setDocked}
          aria-label={label}
          variant="ghost"
          size="sm"
        >
          <PinIcon className="size-4" />
        </Toggle>
      }
    />
  );
}

export function FloatingPanelControls(props: {
  readonly pinnable: boolean;
  readonly maximized: boolean;
  readonly maximizeShortcutLabel: string | null;
  readonly onToggleMaximized: () => void;
  readonly onMinimize: () => void;
  readonly onClose: () => void;
}) {
  const gt = useGT();
  const actions = [
    { label: gt`Minimize panel`, icon: MinusIcon, run: props.onMinimize },
    { label: gt`Close panel`, icon: XIcon, run: props.onClose },
  ];
  return (
    <div className="flex shrink-0 items-center gap-1">
      <RightPanelMaximizeControl
        maximized={props.maximized}
        onToggle={props.onToggleMaximized}
        shortcutLabel={props.maximizeShortcutLabel}
      />
      {props.pinnable ? <PinPanelControl /> : null}
      {actions.map(({ label, icon: Icon, run }) => (
        <SharedTooltipTrigger
          key={label}
          label={label}
          side="bottom"
          render={<Button variant="ghost" size="icon-sm" aria-label={label} onClick={run} />}
        >
          <Icon className="size-4" />
        </SharedTooltipTrigger>
      ))}
    </div>
  );
}

/** Asks before closing the panel ends its terminals. Minimizing is the answer that keeps them. */
export function StopPanelTerminalsDialog(props: {
  readonly open: boolean;
  readonly labels: string;
  readonly onOpenChange: (open: boolean) => void;
  readonly onMinimize: () => void;
  readonly onStop: () => void;
}) {
  return (
    <AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>
            <T>End the terminals in this panel?</T>
          </AlertDialogTitle>
          <AlertDialogDescription>
            <StopPanelTerminalsText labels={props.labels} />
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" onClick={props.onStop}>
            <T>End and close</T>
          </Button>
          <Button autoFocus onClick={props.onMinimize}>
            <T>Minimize</T>
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}

function StopPanelTerminalsText({ labels }: { readonly labels: string }) {
  const gt = useGT();
  return gt`Open: ${{ labels }}. Closing the panel stops anything still running and clears the history. Minimizing keeps everything as it is.`;
}

export function minimizedPanelBannerItem(input: {
  readonly running: boolean;
  readonly labels: string;
  readonly onShow: () => void;
  readonly onClose: () => void;
  readonly closeLabel: string;
}): ComposerBannerStackItem {
  return {
    id: "minimized-right-panel",
    variant: "default",
    icon: <SquareTerminalIcon className={input.running ? "text-info" : undefined} />,
    title: input.running ? <T>Terminal running</T> : <T>Terminal open</T>,
    description: input.labels,
    actions: (
      <Button size="xs" variant="ghost" onClick={input.onShow}>
        <T>Show</T>
      </Button>
    ),
    dismissLabel: input.closeLabel,
    onDismiss: input.onClose,
  };
}
