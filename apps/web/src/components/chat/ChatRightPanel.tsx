import { createPortal } from "react-dom";

import { usePreviewPanelInlineSize } from "../../hooks/usePreviewPanelInlineSize";
import { RightPanelSheet } from "../RightPanelSheet";
import { RightPanelTabs, type RightPanelTabsProps } from "../RightPanelTabs";

type ChatRightPanelProps = Omit<RightPanelTabsProps, "mode" | "inlineSize" | "maximized"> & {
  readonly sheet: boolean;
  readonly floating: boolean;
  /** Height of the message box and its notices, which a floating panel leaves uncovered. */
  readonly composerHeight: number;
  /** Where a floating panel draws when its chat shares the window, so it can cover both. */
  readonly panelHost: HTMLElement | null;
  readonly maximized: boolean;
  readonly workspaceLayoutElement: HTMLElement | null;
  readonly widthStorageKey: string;
  readonly sheetAnimationDurationMs: number;
  readonly onCloseSheet: () => void;
};

const FLOATING_PANEL_DEFAULT_WIDTH = 680;
/** The gap beside the panel on both sides. */
const FLOATING_PANEL_MARGIN = 24;

/**
 * The right panel: a card floating over the chat, a column beside it, or a sheet on narrow
 * layouts. Its width follows a resize drag every frame, so the width state
 * lives here rather than in ChatView.
 */
export function ChatRightPanel(props: ChatRightPanelProps) {
  const {
    sheet,
    floating,
    composerHeight,
    panelHost,
    workspaceLayoutElement,
    widthStorageKey,
    sheetAnimationDurationMs,
    onCloseSheet,
    maximized,
    layoutControls,
    ...tabs
  } = props;
  const inlineSize = usePreviewPanelInlineSize({
    container: workspaceLayoutElement,
    widthStorageKey: floating ? `${widthStorageKey}:floating` : widthStorageKey,
    siblingMinWidth: floating ? FLOATING_PANEL_MARGIN : undefined,
    defaultWidth: floating ? FLOATING_PANEL_DEFAULT_WIDTH : undefined,
  });
  if (floating) {
    const panel = (
      <div
        data-right-panel-floating="true"
        className="pointer-events-none absolute inset-x-3 top-[calc(var(--workspace-topbar-height)+0.25rem)] z-(--z-sheet) flex justify-end"
        style={{ bottom: `calc(${composerHeight}px + 0.5rem)` }}
      >
        <RightPanelTabs
          {...tabs}
          mode="inline"
          floating
          maximized={maximized}
          inlineSize={inlineSize}
          layoutControls={layoutControls}
        />
      </div>
    );
    return panelHost ? createPortal(panel, panelHost) : panel;
  }
  if (!sheet) {
    return <RightPanelTabs {...tabs} mode="inline" maximized={maximized} inlineSize={inlineSize} />;
  }
  return (
    <RightPanelSheet
      animationDurationMs={sheetAnimationDurationMs}
      open={tabs.open === true}
      onClose={onCloseSheet}
    >
      <RightPanelTabs
        {...tabs}
        mode="sheet"
        inlineSize={inlineSize}
        layoutControls={layoutControls}
      />
    </RightPanelSheet>
  );
}
