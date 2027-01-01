import { useState, useEffect, useCallback } from "react";
import { useEditorState } from "@/hooks/useEditorState";
import { Header } from "./Header";
import { ToolsSidebar } from "./ToolsSidebar";
import { Canvas } from "./Canvas";
import { PropertiesPanel } from "./PropertiesPanel";
import { LayersPanel } from "./LayersPanel";
import { ExportModal } from "./ExportModal";
import { toast } from "sonner";
import { getDesignSuggestions } from "@/services/designApi";
import type { DesignSuggestion } from "@/types/design";
import { DesignPreview } from "./DesignPreview";
import { Sparkles, X, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ImageElement, CanvasElement } from "@/types/editor";

export function CardEditor() {
  const {
    elements,
    selectedIds,
    activeTool,
    zoom,
    isDarkMode,
    showGrid,
    gridSize,
    canUndo,
    canRedo,
    setActiveTool,
    setZoom,
    setIsDarkMode,
    addElement,
    updateElement,
    updateElementWithHistory,
    deleteElements,
    moveElement,
    resizeElement,
    rotateElement,
    reorderLayers,
    selectElement,
    clearSelection,
    getSelectedElements,
    undo,
    redo,
    groupElements,
    ungroupElements,
    applyDesignWithHistory,
  } = useEditorState();

  const [exportFormat, setExportFormat] = useState<
    "png" | "jpg" | "pdf" | null
  >(null);
  const [suggestions, setSuggestions] = useState<DesignSuggestion[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Skip if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      // Delete selected elements
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedIds.length > 0) {
          deleteElements(selectedIds);
          toast.success("Elements deleted");
        }
      }

      // Undo/Redo
      if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key === "y") {
        e.preventDefault();
        redo();
      }

      // Group/Ungroup shortcuts
      if ((e.ctrlKey || e.metaKey) && e.key === "g") {
        e.preventDefault();
        if (e.shiftKey) {
          // Ctrl/Cmd + Shift + G = Ungroup
          ungroupElements();
          toast.success("Elements ungrouped");
        } else {
          // Ctrl/Cmd + G = Group
          if (selectedIds.length >= 2) {
            groupElements();
            toast.success("Elements grouped");
          }
        }
      }

      // Tool shortcuts
      if (e.key === "v" || e.key === "V") setActiveTool("select");
      if (e.key === "t" || e.key === "T") setActiveTool("text");
      if (e.key === "r" || e.key === "R") setActiveTool("rectangle");
      if (e.key === "c" || e.key === "C") setActiveTool("circle");
      if (e.key === "l" || e.key === "L") setActiveTool("line");

      // Move elements with arrow keys
      if (
        selectedIds.length > 0 &&
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx =
          e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy =
          e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;

        selectedIds.forEach((id) => {
          const element = elements.find((el) => el.id === id);
          if (element && !element.locked) {
            moveElement(id, element.x + dx, element.y + dy);
          }
        });
      }

      // Escape to clear selection
      if (e.key === "Escape") {
        clearSelection();
        setActiveTool("select");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    selectedIds,
    elements,
    deleteElements,
    undo,
    redo,
    setActiveTool,
    moveElement,
    clearSelection,
    groupElements,
    ungroupElements,
  ]);

  const handleGenerateSuggestions = useCallback(async () => {
    setIsGenerating(true);
    setShowSuggestions(true);
    setSuggestionError(null);
    setSuggestions([]);

    try {
      const response = await getDesignSuggestions({
        canvas: {
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT,
          elements: elements,
        },
      });

      if (!response.suggestions || response.suggestions.length !== 3) {
        throw new Error("The AI did not return exactly three suggestions.");
      }

      setSuggestions(response.suggestions);
      toast.success("Three AI design suggestions generated!");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to generate AI suggestions";

      setSuggestionError(message);
      toast.error(message);
    } finally {
      setIsGenerating(false);
    }
  }, [elements]);

  const handleApplyDesign = useCallback(
    (suggestion: DesignSuggestion) => {
      // Preserve original image sources using their element IDs.
      const originalImages = new Map(
        elements
          .filter(
            (element): element is ImageElement => element.type === "image",
          )
          .map((image) => [image.id, image.src]),
      );

      // Restore image sources and retain the AI-generated layout.
      const updatedElements: CanvasElement[] = suggestion.elements.map(
        (element) => {
          if (element.type === "image" && originalImages.has(element.id)) {
            return {
              ...element,
              src: originalImages.get(element.id)!,
            };
          }

          return element;
        },
      );

      applyDesignWithHistory(updatedElements);

      setShowSuggestions(false);
      toast.success(`${suggestion.title} applied successfully!`);
    },
    [elements, applyDesignWithHistory],
  );

  const handleExport = useCallback((format: "png" | "jpg" | "pdf") => {
    setExportFormat(format);
  }, []);

  const [isExporting, setIsExporting] = useState(false);
  const CANVAS_WIDTH = 600;
  const CANVAS_HEIGHT = 350;

  const handleExportConfirm = useCallback(async () => {
    if (!exportFormat) return;

    const node = document.querySelector(
      ".canvas-surface",
    ) as HTMLElement | null;
    if (!node) {
      toast.error("Canvas not found");
      setExportFormat(null);
      return;
    }

    setIsExporting(true);

    try {
      const htmlToImage = await import("html-to-image");
      const { jsPDF } = await import("jspdf");
      const pixelRatio = Math.max(1, window.devicePixelRatio || 1) * 2;

      if (exportFormat === "png") {
        const dataUrl = await htmlToImage.toPng(node, {
          backgroundColor: null,
          pixelRatio,
        });
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = "card.png";
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else if (exportFormat === "jpg") {
        const dataUrl = await htmlToImage.toJpeg(node, {
          quality: 0.95,
          backgroundColor: "#fff",
          pixelRatio,
        });
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = "card.jpg";
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else if (exportFormat === "pdf") {
        const dataUrl = await htmlToImage.toPng(node, {
          backgroundColor: "#fff",
          pixelRatio,
        });
        const pdf = new jsPDF({
          orientation: CANVAS_WIDTH >= CANVAS_HEIGHT ? "landscape" : "portrait",
          unit: "px",
          format: [CANVAS_WIDTH, CANVAS_HEIGHT],
        });
        pdf.addImage(dataUrl, "PNG", 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        pdf.save("card.pdf");
      }

      toast.success(`Card exported as ${exportFormat.toUpperCase()}`);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Export failed", err);
      toast.error("Export failed");
    } finally {
      setIsExporting(false);
      setExportFormat(null);
    }
  }, [exportFormat]);

  const handleDelete = useCallback(() => {
    if (selectedIds.length > 0) {
      deleteElements(selectedIds);
      toast.success("Elements deleted");
    }
  }, [selectedIds, deleteElements]);

  const handleGroup = useCallback(() => {
    if (selectedIds.length >= 2) {
      groupElements();
      toast.success("Elements grouped");
    }
  }, [selectedIds, groupElements]);

  const handleUngroup = useCallback(() => {
    ungroupElements();
    toast.success("Elements ungrouped");
  }, [ungroupElements]);

  return (
    <div className="relative h-screen flex flex-col overflow-hidden">
      <Header
        canUndo={canUndo}
        canRedo={canRedo}
        isDarkMode={isDarkMode}
        onUndo={undo}
        onRedo={redo}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
        onExport={handleExport}
      />

      <div className="flex-1 flex overflow-hidden">
        <ToolsSidebar
          activeTool={activeTool}
          selectedCount={selectedIds.length}
          onToolChange={setActiveTool}
          onDelete={handleDelete}
          onGroup={handleGroup}
          onUngroup={handleUngroup}
        />

        <Canvas
          elements={elements}
          selectedIds={selectedIds}
          activeTool={activeTool}
          zoom={zoom}
          showGrid={showGrid}
          gridSize={gridSize}
          onZoomChange={setZoom}
          onSelectElement={selectElement}
          onClearSelection={clearSelection}
          onMoveElement={moveElement}
          onResizeElement={resizeElement}
          onRotateElement={rotateElement}
          onAddElement={addElement}
          onUpdateElementWithHistory={updateElementWithHistory}
          onUpdateElement={updateElement}
        />

        <PropertiesPanel
          selectedElements={getSelectedElements()}
          onUpdateElement={updateElement}
        />

        <LayersPanel
          elements={elements}
          selectedIds={selectedIds}
          onSelectElement={selectElement}
          onUpdateElement={updateElement}
          onReorderLayers={reorderLayers}
        />
      </div>

      {/* AI Suggestions Button */}
      <div className="absolute right-6 top-20 z-40">
        <Button
          onClick={handleGenerateSuggestions}
          disabled={isGenerating}
          className="gap-2 shadow-lg"
        >
          {isGenerating ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}

          {isGenerating ? "Generating..." : "AI Suggestions"}
        </Button>
      </div>

      {/* AI Suggestions Preview Panel */}
      {showSuggestions && (
        <div className="absolute right-4 top-32 bottom-4 z-50 flex w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border bg-background shadow-2xl">
          {/* Panel Header */}
          <div className="flex items-center justify-between border-b p-4">
            <div>
              <h2 className="font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                AI Design Suggestions
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Three alternative layouts for your canvas
              </p>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowSuggestions(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Panel Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {isGenerating && (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <LoaderCircle className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm font-medium">
                  Generating your designs...
                </p>
                <p className="text-xs text-muted-foreground text-center">
                  AI is analyzing your canvas and creating alternative layouts.
                </p>
              </div>
            )}

            {!isGenerating && suggestionError && (
              <div className="space-y-3 py-8 text-center">
                <p className="text-sm text-destructive">{suggestionError}</p>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleGenerateSuggestions}
                >
                  Try Again
                </Button>
              </div>
            )}

            {!isGenerating && !suggestionError && suggestions.length > 0 && (
              <>
                {suggestions.map((suggestion) => (
                  <div
                    key={suggestion.id}
                    className="rounded-lg border p-3 space-y-3"
                  >
                    <DesignPreview
                      suggestion={suggestion}
                      onApply={() => handleApplyDesign(suggestion)}
                    />
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      <ExportModal
        open={exportFormat !== null}
        format={exportFormat}
        onClose={() => setExportFormat(null)}
        onConfirm={handleExportConfirm}
        isLoading={isExporting}
      />
    </div>
  );
}